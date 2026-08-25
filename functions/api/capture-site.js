// CF Pages Function — capture a website's DESIGN for brand ingest.
//
// Given { url }, it opens the page in a headless browser and returns BOTH:
//   • screenshotBase64 — a JPEG data URL of the first fold (for the VLM's
//     aesthetic read via analyze-design)
//   • domStyles — the page's REAL computed fonts/colors read off the live DOM
//     (ground-truth: we read that headings are literally "Canela", not guess it)
//
// The client (src/lib/brandIngest.js → captureSiteDesign) overlays the DOM
// ground-truth onto the VLM spec (hybrid), then applies it via setDocumentStyle.
//
// Binding required: [[browser]] binding = "BROWSER"  (same as render-pdf.js).

import puppeteer from '@cloudflare/puppeteer';

// Block obvious SSRF targets (localhost / link-local / private ranges) by host.
// Not a full resolver-level guard — see the readiness backlog SSRF item — but
// stops the easy internal-address cases.
function isBlockedHost(hostname) {
  const h = (hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local')) return true;
  if (h === '0.0.0.0' || h === '::1' || h === '[::1]') return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;                 // link-local + cloud metadata
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;  // 172.16.0.0/12
  return false;
}

export async function onRequestPost({ request, env }) {
  if (!env.BROWSER) {
    return json({ error: 'Browser Rendering binding "BROWSER" is not configured for this Pages project.' }, 500);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Body must be JSON.' }, 400); }

  let target;
  try {
    target = new URL(String(body?.url || '').trim());
  } catch { return json({ error: 'A valid http(s) url is required.' }, 400); }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return json({ error: 'Only http(s) urls are supported.' }, 400);
  }
  if (isBlockedHost(target.hostname)) {
    return json({ error: 'That address is not allowed.' }, 400);
  }

  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });

    // Best-effort load; a slow/blocked site shouldn't hang the function.
    await page.goto(target.toString(), { waitUntil: 'networkidle0', timeout: 30000 })
      .catch(() => page.goto(target.toString(), { waitUntil: 'domcontentloaded', timeout: 20000 }));
    // Let webfonts settle so computed font-family reflects the real face.
    await page.evaluate(() => (document.fonts && document.fonts.ready) ? document.fonts.ready : null).catch(() => {});

    // IMPORTANT: this body runs INSIDE the page and is passed as a STRING, not a
    // function literal, on purpose. Cloudflare's Pages build (esbuild with
    // keepNames) wraps named function/arrow expressions with an `__name(...)`
    // helper. That helper is a module-scope binding in the Worker — it does NOT
    // exist in the browser page context. So a function-literal body with inner
    // named const-arrow helpers (firstFamily/toHex/cs/pick) threw
    // `ReferenceError: __name` on every site, and the old silent `.catch(()=>({}))`
    // swallowed it → domStyles was always `{}` in prod. A string body is opaque
    // to the bundler, so nothing gets rewritten and it runs clean.
    // (Note: no backticks / ${} inside the string — the hex value is built with
    // concatenation so the outer template literal doesn't try to interpolate it.)
    const pageProbe = `(() => {
      const firstFamily = (ff) => String(ff || '').split(',')[0].replace(/["']/g, '').trim();
      const toHex = (c) => {
        const m = String(c || '').match(/rgba?\\(([^)]+)\\)/);
        if (!m) return null;
        const parts = m[1].split(',').map((n) => parseFloat(n));
        const r = parts[0], g = parts[1], b = parts[2], a = parts[3];
        if (a === 0) return null;
        const hx = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return '#' + hx(r) + hx(g) + hx(b);
      };
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const pick = (sel) => document.querySelector(sel);

      let bgEl = document.body, bgColor = null;
      for (let i = 0; i < 4 && bgEl; i++) { const c = toHex(cs(bgEl) && cs(bgEl).backgroundColor); if (c) { bgColor = c; break; } bgEl = bgEl.parentElement; }

      const h1 = pick('h1') || pick('h2') || pick('header h2, header h1');
      const para = pick('p') || pick('article p') || document.body;
      const btn = Array.prototype.slice.call(document.querySelectorAll('button, a[class*="btn"], [role="button"], .button, a.cta'))
        .find((b) => { const c = toHex(cs(b) && cs(b).backgroundColor); return c && c !== bgColor; });
      const link = pick('a');

      // LOGOTYPEN. Den mest igenkännbara delen av ett varumärke, och den enda
      // vi inte hämtade. Sökordningen går från MEST till MINST säker på att det
      // verkligen är en logga — en favicon är alltid en sista utväg, aldrig ett
      // förstahandsval, för den är oftast 32 px och beskuren.
      //   1. <img> vars klass/id/alt säger "logo" (och som inte är gömd)
      //   2. <img> inuti hemlänken i sidhuvudet — konventionen på nästan varje
      //      e-handel: loggan är klickbar och leder hem
      //   3. inline <svg> i sidhuvudets hemlänk → serialiseras till en data-URL
      //   4. apple-touch-icon (180 px, oftast kvadratisk varumärkesmärke)
      // Vi tar ALDRIG og:image: den är nästan alltid en kampanj- eller
      // produktbild, och en produktbild som "logga" på omslaget är värre än
      // ingen logga alls.
      const visible = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const st = cs(el);
        return r.width > 8 && r.height > 8 && st && st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) !== 0;
      };
      const abs = (u) => { try { return new URL(u, location.href).href; } catch (e) { return null; } };
      const imgSrc = (el) => {
        if (!el) return null;
        const raw = el.currentSrc || el.getAttribute('src') || (el.getAttribute('srcset') || '').split(',')[0].trim().split(' ')[0];
        return raw ? abs(raw) : null;
      };

      // 🔑 "logo" I NAMNET RÄCKER INTE. Mätt på sandqvist.com 2026-08-25: första
      // träffen var visa.svg — en BETALKORTSLOGGA i sidfoten. Ett Visa-märke
      // som varumärke på ett premium-omslag är värre än ingen logga alls.
      // Två spärrar: sidhuvudet söks först (partnermärken bor i sidfoten), och
      // en nekandelista fångar dem som ändå ligger högt upp.
      // 🔑 LISTAN FÅR INTE VARA GIRIG. Första utkastet innehöll shopify och
      // woocommerce — men cdn.shopify.com står i adressen till VARJE bild i
      // varje Shopify-butik, inklusive den riktiga loggan. Den hade alltså
      // nekat exakt de butiker vi är bäst på. Samma fälla med ups (groups,
      // startups), zip, bring (bringing) och cert (concert). Kvar är bara
      // betal-, social- och fraktmärken, matchade med ordgräns.
      const NOT_BRAND = /(^|[^a-z0-9])(visa|mastercard|maestro|amex|american-?express|paypal|klarna|swish|vipps|mobilepay|apple-?pay|google-?pay|stripe|diners|unionpay|afterpay|clearpay|sezzle|facebook|instagram|tiktok|youtube|pinterest|linkedin|snapchat|whatsapp|trustpilot|payments?|badge|dhl|fedex|postnord|budbee|instabox|schenker)([^a-z0-9]|$)/i;
      const brandish = (el) => {
        if (!visible(el)) return false;
        const hay = [el.getAttribute('src') || '', el.getAttribute('alt') || '', el.className || '', el.id || '',
                     (el.closest('[class]') && el.closest('[class]').className) || ''].join(' ');
        return !NOT_BRAND.test(hay);
      };
      const NAMED_SEL = 'img[class*="logo" i], img[id*="logo" i], img[alt*="logo" i], [class*="logo" i] img, [id*="logo" i] img';

      let logo = null, logoFrom = null;
      // Sidhuvudet först — där bor varumärket, i sidfoten bor partnerna.
      const headers = Array.prototype.slice.call(document.querySelectorAll('header, [role="banner"], nav'));
      for (let i = 0; i < headers.length && !logo; i++) {
        const hit = Array.prototype.slice.call(headers[i].querySelectorAll(NAMED_SEL)).filter(brandish)[0];
        if (hit) { logo = imgSrc(hit); logoFrom = 'header-named'; }
      }

      if (!logo) {
        // ALLA hemlänkar, inte den första. Mätt på allbirds.com 2026-08-25:
        // deras logga är en inline-svg i en hemlänk med ABSOLUT adress, och
        // FÖRE den ligger en DOLD mobilvariant i en annan hemlänk. En
        // querySelector med kommalista returnerar första träffen i
        // DOKUMENTORDNING — alltså den dolda — och hela detekteringen föll
        // tyst. Vi går igenom alla och tar den första som faktiskt SYNS.
        const isHome = (a) => {
          const h = a.getAttribute('href');
          if (!h) return false;
          return h === '/' || h === location.origin || h === location.origin + '/' || h === location.href;
        };
        const homeLinks = Array.prototype.slice.call(document.querySelectorAll('a')).filter(isHome);
        for (let i = 0; i < homeLinks.length && !logo; i++) {
          const img = homeLinks[i].querySelector('img');
          if (visible(img)) { logo = imgSrc(img); logoFrom = 'homelink'; }
        }
        for (let i = 0; i < homeLinks.length && !logo; i++) {
          const svg = homeLinks[i].querySelector('svg');
          if (!visible(svg)) continue;
          try {
            const clone = svg.cloneNode(true);
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            const src = new XMLSerializer().serializeToString(clone);
            if (src.length < 60000) { logo = 'data:image/svg+xml;utf8,' + encodeURIComponent(src); logoFrom = 'inline-svg'; }
          } catch (e) { /* ingen serialisering -> prova nasta */ }
        }
      }

      if (!logo) {
        const anywhere = Array.prototype.slice.call(document.querySelectorAll(NAMED_SEL)).filter(brandish)[0];
        if (anywhere) { logo = imgSrc(anywhere); logoFrom = 'named'; }
      }

      if (!logo) {
        const touch = pick('link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"]');
        if (touch && touch.getAttribute('href')) { logo = abs(touch.getAttribute('href')); logoFrom = 'apple-touch-icon'; }
      }

      const h1cs = cs(h1), paraCs = cs(para), bodyCs = cs(document.body), linkCs = cs(link);
      return {
        headingFont: firstFamily(h1cs && h1cs.fontFamily) || firstFamily(bodyCs && bodyCs.fontFamily) || null,
        bodyFont: firstFamily(paraCs && paraCs.fontFamily) || firstFamily(bodyCs && bodyCs.fontFamily) || null,
        headingColor: (h1cs && toHex(h1cs.color)) || null,
        textColor: (paraCs && toHex(paraCs.color)) || (bodyCs && toHex(bodyCs.color)) || null,
        bgColor: bgColor || '#ffffff',
        accentColor: (btn && cs(btn) && toHex(cs(btn).backgroundColor)) || (linkCs && toHex(linkCs.color)) || null,
        logo: logo,
        logoFrom: logoFrom,
      };
    })()`;

    let domStyles;
    try {
      domStyles = await page.evaluate(pageProbe);
    } catch (err) {
      // Non-silent: surface the reason so a smoke-test can see WHY it failed
      // instead of an indistinguishable empty object.
      domStyles = { __error: String((err && err.message) || err) };
    }

    const shot = await page.screenshot({ type: 'jpeg', quality: 68, encoding: 'base64' }).catch(() => null);

    await browser.close();

    // Loggan bäddas in som data-URL i stället för att lämnas som en adress hos
    // butiken. Tre skäl: (1) katalogen ska inte gå sönder för att handlaren
    // byter fil eller blockerar hotlinking, (2) PDF-renderingen hämtar från en
    // annan miljö där deras CDN kan neka, (3) en kvarlämnad extern adress är en
    // tyst utgående begäran varje gång katalogen öppnas.
    const embeddedLogo = await embedLogo(domStyles && domStyles.logo);
    if (domStyles && domStyles.logo) domStyles.logo = embeddedLogo;

    return json({
      screenshotBase64: shot ? `data:image/jpeg;base64,${shot}` : null,
      domStyles: domStyles || {},
    });
  } catch (err) {
    try { await browser?.close(); } catch { /* ignore */ }
    return json({ error: 'Capture failed', detail: String(err?.message || err) }, 500);
  }
}

// Max-storlek på en inbäddad logga. En riktig logga är nästan alltid en SVG
// eller en PNG under 100 kB; går den över är det troligen en hero-bild som
// råkat matcha, och den vill vi inte ha på omslaget — eller i localStorage.
const LOGO_MAX_BYTES = 250 * 1024;

/** Hämta loggan och koda den som data-URL. Misslyckas den → null, aldrig ett fel. */
async function embedLogo(url) {
  if (!url) return null;
  if (url.startsWith('data:')) return url.length <= LOGO_MAX_BYTES ? url : null;
  let u;
  try { u = new URL(url); } catch { return null; }
  // Samma grind som resten av tjänsten: bara publika https-adresser.
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;

  try {
    const res = await fetch(u.toString(), { redirect: 'follow', headers: { Accept: 'image/*' } });
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!type.startsWith('image/')) return null;
    const buf = await res.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > LOGO_MAX_BYTES) return null;
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return `data:${type};base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}
