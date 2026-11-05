// CF Pages Function — render a Produlog catalog page to PDF via Browser Rendering.
//
// Binding required (configure in Pages → Settings → Functions → Bindings, or wrangler.toml):
//   [[browser]]  binding = "BROWSER"
//
// Request shape:
//   POST /api/render-pdf
//   { path: "/demo/catalog",            // relative path on this same origin; ?bare=1 is added automatically
//     landscape?: boolean,
//     format?: "A4" | "Letter",         // default A4; preferCSSPageSize honors the in-page @page rule
//     auth?: { storageKey, value },     // Supabase session lifted from client localStorage; seeded into the headless browser before navigation so AuthGuard passes
//     cookies?: [{ name, value, domain, path }] }
//
// Response: application/pdf, Content-Disposition: attachment; filename="catalog.pdf"

import puppeteer from '@cloudflare/puppeteer';

// PUBLIC Supabase coordinates — deliberately not secrets: both values ship in
// the client bundle. They are pinned HERE (rather than derived from the token's
// `iss`) precisely because the token is attacker-controlled: a forged JWT can
// claim any issuer, and validating it against the issuer it names would let an
// attacker point verification at their own always-say-yes server.
// Override per-environment with SUPABASE_URL / SUPABASE_ANON_KEY Pages vars.
const SUPABASE_URL_FALLBACK = 'https://ouobcxtqrpwilwoscqsq.supabase.co';
const SUPABASE_KEY_FALLBACK = 'sb_publishable_TpSTv5pcE04Hy1DPybXwkQ_2dKVA8xD';

// Paths that may be rendered WITHOUT a session. /demo/* is public marketing
// data — a visitor exporting the demo catalog is a funnel step, not an abuse
// case — so gating it behind auth would break the guest flow by design.
function isPublicPath(pathname) {
  return pathname === '/demo' || pathname.startsWith('/demo/');
}

// Best-effort burst brake. NOT a global rate limiter: Workers isolates are
// per-colo and short-lived, so an attacker spreading requests across colos (or
// simply waiting out an eviction) is not stopped by this. It exists to blunt
// the cheap case — one client in a tight loop hitting one isolate — and must
// not be mistaken for the real thing. Durable limiter = backlog card
// `pdf-endpoint-durable-ratelimit` (needs a KV/DO binding Calle must add).
// Cloudflares egen gräns på Browser Rendering — se den utförliga noteringen i
// capture-site.js, där den mättes 2026-08-26 (fem anrop → ett svar, fyra 429).
// 🔁 IDENTISK KOPIA. CF Pages routar varje fil under functions/, så det finns
// ingen delad modulplats här än. Ändrar du den ena, ändra den andra.
const BROWSER_BUSY = /unable to create new browser|rate limit exceeded|429/i;

async function launchBrowser(puppeteerLib, binding) {
  try {
    return await puppeteerLib.launch(binding);
  } catch (err) {
    if (!BROWSER_BUSY.test(String(err?.message || err))) throw err;
    await new Promise((r) => setTimeout(r, 2500));
    return puppeteerLib.launch(binding);
  }
}

const RATE = { windowMs: 60_000, maxPerWindow: 5 };
const hits = new Map();
function overRateLimit(key) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < RATE.windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 500) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < RATE.windowMs)) hits.delete(k);
  }
  return list.length > RATE.maxPerWindow;
}

// Verify a Supabase access token against the PINNED project. Returns the user
// id on success, null on any failure — no partial trust.
async function verifyUser(token, env) {
  if (!token || typeof token !== 'string') return null;
  const base = env.SUPABASE_URL || env.VITE_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || SUPABASE_KEY_FALLBACK;
  try {
    const res = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const user = await res.json();
    return user && typeof user.id === 'string' ? user.id : null;
  } catch {
    return null;
  }
}

// The client ships the whole Supabase session blob (localStorage value). Dig the
// access token out of it, and also accept a plain Authorization header.
function tokenFrom(request, auth) {
  const header = request.headers.get('Authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (auth && typeof auth.value === 'string') {
    // supabase-js 2.99 stores the session as plain JSON, but some versions
    // wrap it as "base64-<payload>". Handle both so a dependency bump can
    // never silently turn every PDF export into a 401.
    let raw = auth.value;
    if (raw.startsWith('base64-')) {
      try { raw = atob(raw.slice(7)); } catch { return null; }
    }
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.access_token === 'string') return parsed.access_token;
    } catch { /* not JSON → no token */ }
  }
  return null;
}

export async function onRequestPost({ request, env }) {
  if (!env.BROWSER) {
    return json({ error: 'Browser Rendering binding "BROWSER" is not configured for this Pages project.' }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Body must be JSON.' }, 400);
  }

  const { path = '/demo/catalog', landscape = false, format = 'A4', cookies = [], filename = 'catalog.pdf', auth, seed = [] } = body || {};

  // — SSRF gate —
  // `startsWith('/')` alone was NOT enough: new URL('//attacker.com/x', origin)
  // resolves to https://attacker.com/x (protocol-relative), which the headless
  // browser would then navigate — with the caller's seeded credentials in
  // localStorage. Backslashes are normalised to slashes by the URL parser, so
  // '/\\attacker.com' is the same attack wearing a hat.
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    return json({ error: 'path must be a relative path on this origin' }, 400);
  }

  // Build absolute URL on this origin and ensure ?bare=1.
  const origin = new URL(request.url).origin;
  let target;
  try {
    target = new URL(path, origin);
  } catch {
    return json({ error: 'path is not a valid URL path' }, 400);
  }
  // Belt and braces: whatever the parser made of it, refuse to leave this origin.
  if (target.origin !== origin) {
    return json({ error: 'path must resolve to this origin' }, 400);
  }
  target.searchParams.set('bare', '1');

  // — Auth gate —
  // Browser Rendering is a PAID capability on Calle's account. Unauthenticated
  // callers could previously spend it freely (cost + DoS). Public demo paths
  // stay open on purpose; everything else needs a real session.
  const userId = await verifyUser(tokenFrom(request, auth), env);
  if (!isPublicPath(target.pathname) && !userId) {
    return json({ error: 'Authentication required to render this path.' }, 401);
  }

  const rateKey = userId || `ip:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
  if (overRateLimit(rateKey)) {
    return json({ error: 'Too many render requests — try again in a minute.' }, 429);
  }

  let browser;
  try {
    browser = await launchBrowser(puppeteer, env.BROWSER);
    const page = await browser.newPage();

    // Forward auth cookies so the worker can render a user's private catalog.
    if (Array.isArray(cookies) && cookies.length > 0) {
      await page.setCookie(...cookies.map((c) => ({
        name: String(c.name),
        value: String(c.value),
        // Domain is PINNED to the target host — never taken from the request
        // body. A client-supplied domain would let a caller plant cookies for
        // an unrelated host inside the headless browser.
        domain: target.hostname,
        path: c.path || '/',
        httpOnly: !!c.httpOnly,
        secure: c.secure !== false,
      })));
    }

    // 🔑 BE OM JPEG FÖR BILDER (Calle 2026-11-03: vanbruun-PDF:en vägde 4,8 MB
    // för fem sidor). Chrome annonserar `image/avif,image/webp` och moderna
    // bildservrar (vanbruun, Shopify CDN, imgix `auto=format`) svarar då med
    // WebP. En PDF kan inte bära WebP, så Chrome avkodade varje bild och
    // bäddade in den FÖRLUSTFRITT: 300–700 kB per produktbild i stället för
    // ~80 kB. Mätt: samma vanbruun-adress ger image/webp 39 kB med Chromes
    // Accept och image/jpeg 80 kB med `image/jpeg`. En JPEG bäddas in som den är.
    // Bara bildbegäranden rörs; dokument, skript och typsnitt går orörda.
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.isInterceptResolutionHandled?.()) return;
      if (req.resourceType() === 'image') {
        req.continue({ headers: { ...req.headers(), accept: 'image/jpeg,image/png;q=0.9,image/*;q=0.5,*/*;q=0.1' } }).catch(() => {});
      } else {
        req.continue().catch(() => {});
      }
    });

    // Viewport at A4 96dpi — keeps measured layout consistent with the on-screen preview.
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });

    // Seed localStorage BEFORE navigating to the catalog. Two things go in:
    //   1. the Supabase session (auth) so AuthGuard sees a logged-in user, and
    //   2. the active-workspace + active-catalog POINTERS (seed[]) so the app
    //      boots into the SAME catalog the user is viewing. Without the pointers
    //      the fresh headless browser fell back to teams[0] and rendered a
    //      completely different workspace's catalog.
    // Pattern: visit the origin first to attach to its localStorage, set the
    // entries, then navigate to the bare catalog. evaluateOnNewDocument has been
    // flaky for storage timing in past tests; this two-step is reliable.
    const seedEntries = [];
    if (auth && typeof auth.storageKey === 'string' && typeof auth.value === 'string') {
      seedEntries.push({ key: auth.storageKey, value: auth.value });
    }
    if (Array.isArray(seed)) {
      for (const s of seed) {
        if (s && typeof s.key === 'string' && typeof s.value === 'string') {
          seedEntries.push({ key: s.key, value: s.value });
        }
      }
    }
    if (seedEntries.length) {
      await page.goto(`${origin}/favicon-32.png`, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
      await page.evaluate((entries) => {
        for (const e of entries) {
          try { localStorage.setItem(e.key, e.value); } catch { /* ignore */ }
        }
      }, seedEntries);
    }

    await page.goto(target.toString(), { waitUntil: 'networkidle0', timeout: 60000 });

    // Wait until DocumentPreview signals ready (cloud-sync hydrated + fonts loaded + images decoded + pagination settled).
    await page.waitForFunction(() => window.__produlog_ready === true, { timeout: 45000 });

    // 🔑 SHOPIFY-BILDER I TRYCKSTORLEK (kort `pdf-export-size-regressed`, mätt
    // 2026-11-05 på Björk & Berries: 4,4 MB för 11 sidor). Produktkortens bilder
    // visas 171 px breda men hämtas i 768–2 250 px, och PNG:er bäddas in
    // förlustfritt (1,8 MB av 4,2). Shopifys CDN skalar efter `width=`, så varje
    // Shopify-bild hämtas om i tre gånger sin visade bredd (~290 ppi i tryck).
    // Misslyckas en omhämtning står originalet kvar.
    // Utfallet följer med i svaret (`X-Produlog-Shrunk`): antal omhämtade
    // bilder eller felet. Ett tyst try/catch gjorde första versionen omätbar.
    let shrunk = 'skipped';
    try {
      // 🔑 `__name`-shimmen: wranglers bundler (keepNames) lägger in
      // `__name(fn, "x")` i funktioner som tilldelas variabler, och den
      // hjälparen finns inte i sidan. Mätt 2026-11-05: första deployen gav
      // byte-identisk PDF för att evaluate kastade ReferenceError.
      shrunk = String(await page.evaluate(`(() => { var __name = (f) => f; return (${shrinkShopifyImages.toString()})(${shopifySizedUrl.toString()}).then((n) => n + ' ' + JSON.stringify(globalThis.__produlogShrink || {})); })()`));
    } catch (e) { shrunk = `error:${String(e?.message || e).slice(0, 120)}`; }

    const pdf = await page.pdf({
      format,
      landscape,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });

    await browser.close();

    return new Response(pdf, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${sanitizeFilename(filename)}"`,
        'Cache-Control': 'no-store',
        'X-Produlog-Shrunk': shrunk.replace(/[^\x20-\x7e]/g, '?'),
      },
    });
  } catch (err) {
    try { await browser?.close(); } catch { /* ignore */ }
    const msg = String(err?.message || err);
    if (BROWSER_BUSY.test(msg)) {
      return json({ error: 'We are busy right now — try the PDF again in a moment.', busy: true, detail: msg }, 503);
    }
    return json({ error: 'Render failed', detail: msg }, 500);
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function sanitizeFilename(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'catalog.pdf';
}

/**
 * Shopify-bildens adress i en given bredd, eller '' om adressen inte är en
 * Shopify-bild. Både cdn.shopify.com och butikens egen /cdn/shop/ tar `width=`
 * (mätt 2026-11-05: 2 250 px JPEG → 600 px, 221 kB → 35 kB; PNG 768 → 600 px).
 * Måste vara fristående: den skickas som källtext in i sidan.
 */
export function shopifySizedUrl(src, width) {
  let u;
  try { u = new URL(src); } catch { return ''; }
  if (u.protocol !== 'https:') return '';
  const isShopify = u.hostname === 'cdn.shopify.com' || u.pathname.startsWith('/cdn/shop/');
  if (!isShopify || !/\.(jpe?g|png|webp|gif)$/i.test(u.pathname)) return '';
  const w = Math.round(Number(width));
  if (!Number.isFinite(w) || w < 1) return '';
  u.searchParams.set('width', String(w));
  return u.toString();
}

/**
 * Körs I SIDAN före utskrift. Varje Shopify-bild som är mer än 25 % större än
 * tre gånger sin visade bredd hämtas om i den bredden. offsetWidth, inte
 * getBoundingClientRect: förhandsvisningen kan vara zoomad.
 */
export async function shrinkShopifyImages(sizedUrl) {
  const jobs = [];
  // Varför varje bild hoppades över, för `X-Produlog-Shrunk`.
  const why = { small: 0, host: 0, hidden: 0, hosts: {} };
  globalThis.__produlogShrink = why;
  for (const img of Array.from(document.querySelectorAll('img'))) {
    const src = img.currentSrc || img.src;
    const shown = img.offsetWidth;
    if (!src || !shown) { why.hidden += 1; continue; }
    const target = Math.max(400, Math.ceil((shown * 3) / 100) * 100);
    // naturalWidth 0 = inte laddad än (lata bilder utanför skärmen, mätt
    // 2026-11-05: bara 5 av 16 skalades). Shopify förstorar aldrig, så ett tak
    // på en bild vi inte vet storleken på är ofarligt.
    if (img.naturalWidth && img.naturalWidth <= target * 1.25) { why.small += 1; continue; }
    const next = sizedUrl(src, target);
    if (!next || next === src) {
      why.host += 1;
      const h = String(src).slice(0, String(src).indexOf(':') + 1) + (String(src).split('/')[2] || '');
      why.hosts[h] = (why.hosts[h] || 0) + 1;
      continue;
    }
    jobs.push(new Promise((resolve) => {
      const timer = setTimeout(resolve, 15000);
      img.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
      img.addEventListener('error', () => { clearTimeout(timer); img.removeAttribute('srcset'); img.src = src; resolve(); }, { once: true });
      img.removeAttribute('srcset');
      img.loading = 'eager';
      img.src = next;
    }));
  }
  await Promise.all(jobs);
  return jobs.length;
}
