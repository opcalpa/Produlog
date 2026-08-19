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

    const domStyles = await page.evaluate(() => {
      const firstFamily = (ff) => String(ff || '').split(',')[0].replace(/["']/g, '').trim();
      const toHex = (c) => {
        const m = String(c || '').match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const [r, g, b, a] = m[1].split(',').map((n) => parseFloat(n));
        if (a === 0) return null; // fully transparent → ignore
        const hx = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${hx(r)}${hx(g)}${hx(b)}`;
      };
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const pick = (sel) => document.querySelector(sel);

      // Body background — walk up until a non-transparent bg is found.
      let bgEl = document.body, bgColor = null;
      for (let i = 0; i < 4 && bgEl; i++) { const c = toHex(cs(bgEl)?.backgroundColor); if (c) { bgColor = c; break; } bgEl = bgEl.parentElement; }

      const h1 = pick('h1') || pick('h2') || pick('header h2, header h1');
      const para = pick('p') || pick('article p') || document.body;
      // Accent: first prominent button/CTA background, else a link color.
      const btn = [...document.querySelectorAll('button, a[class*="btn"], [role="button"], .button, a.cta')]
        .find((b) => { const c = toHex(cs(b)?.backgroundColor); return c && c !== bgColor; });
      const link = pick('a');

      const bodyCs = cs(document.body);
      return {
        headingFont: firstFamily(cs(h1)?.fontFamily) || firstFamily(bodyCs?.fontFamily) || null,
        bodyFont: firstFamily(cs(para)?.fontFamily) || firstFamily(bodyCs?.fontFamily) || null,
        headingColor: toHex(cs(h1)?.color) || null,
        textColor: toHex(cs(para)?.color) || toHex(bodyCs?.color) || null,
        bgColor: bgColor || '#ffffff',
        accentColor: (btn && toHex(cs(btn)?.backgroundColor)) || toHex(cs(link)?.color) || null,
      };
    }).catch(() => ({}));

    const shot = await page.screenshot({ type: 'jpeg', quality: 68, encoding: 'base64' }).catch(() => null);

    await browser.close();

    return json({
      screenshotBase64: shot ? `data:image/jpeg;base64,${shot}` : null,
      domStyles: domStyles || {},
    });
  } catch (err) {
    try { await browser?.close(); } catch { /* ignore */ }
    return json({ error: 'Capture failed', detail: String(err?.message || err) }, 500);
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}
