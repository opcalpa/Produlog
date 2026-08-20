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
  if (typeof path !== 'string' || !path.startsWith('/')) {
    return json({ error: 'path must start with "/"' }, 400);
  }

  // Build absolute URL on this origin and ensure ?bare=1.
  const origin = new URL(request.url).origin;
  const target = new URL(path, origin);
  target.searchParams.set('bare', '1');

  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    const page = await browser.newPage();

    // Forward auth cookies so the worker can render a user's private catalog.
    if (Array.isArray(cookies) && cookies.length > 0) {
      await page.setCookie(...cookies.map((c) => ({
        name: String(c.name),
        value: String(c.value),
        domain: c.domain || new URL(target).hostname,
        path: c.path || '/',
        httpOnly: !!c.httpOnly,
        secure: c.secure !== false,
      })));
    }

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
      },
    });
  } catch (err) {
    try { await browser?.close(); } catch { /* ignore */ }
    return json({ error: 'Render failed', detail: String(err?.message || err) }, 500);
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
