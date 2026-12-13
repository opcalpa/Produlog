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

// Best-effort burst brake — LIFTED VERBATIM FROM render-pdf.js, which got one
// during the paid-endpoint hardening while this endpoint was missed. Both launch
// the SAME paid Browser Rendering capability on Calle's account, and this one is
// callable by anyone with a URL.
//
// Deliberately NOT an auth gate: brand ingest is a GUEST feature by design —
// pasting your shop URL and seeing your own colours is the funnel's whole
// opening move, and requiring an account there would close the door the funnel
// work just opened. A rate limit costs a legitimate visitor nothing.
//
// Same caveat as render-pdf: Workers isolates are per-colo and short-lived, so
// an attacker spreading requests across colos is not stopped by this. It blunts
// the cheap case. The durable limiter needs a KV/DO binding — backlog card
// `pdf-endpoint-durable-ratelimit` covers both endpoints.
// Cloudflares EGEN gräns på Browser Rendering, som är helt skild från vår.
//
// Mätt 2026-08-26 mot prod: fem sekventiella capture-anrop gav ETT svar och
// fyra `Unable to create new browser: code: 429`. Kontot får starta väldigt få
// webbläsare per tidsfönster, och funktionen presenterade det som "Capture
// failed" — samma opaka besked som ett trasigt varumärke. Det är exakt Coworks
// fynd i en annan förklädnad: "samma indata gav fel första gången, lyckades vid
// omkörning". Handlaren gör inte om ett misslyckat försök, hon läser det som
// att produkten inte klarar hennes butik och lämnar.
//
// Ett försök till efter en kort paus, sedan ett ÄRLIGT besked med 503 (vi är
// upptagna) i stället för 500 (något gick sönder).
// 🔁 render-pdf.js har en identisk kopia av den här hjälparen — CF Pages
// routar varje fil under functions/, så det finns ingen delad modulplats här
// än. Ändrar du den ena, ändra den andra.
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

const RATE = { windowMs: 60_000, maxPerWindow: 8 };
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

export async function onRequestPost({ request, env }) {
  if (!env.BROWSER) {
    return json({ error: 'Browser Rendering binding "BROWSER" is not configured for this Pages project.' }, 500);
  }

  if (overRateLimit(`ip:${request.headers.get('CF-Connecting-IP') || 'unknown'}`)) {
    return json({ error: 'Too many capture requests — try again in a minute.' }, 429);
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
    browser = await launchBrowser(puppeteer, env.BROWSER);
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
    // Kort custom-customer-kit-from-url: the browser's own copy of every picture it
    // loaded. A site that refuses our second fetch (pebblebeach.com: 403) has already
    // given the page the logo; we read it from there.
    const wantKit = body?.kit === true;
    const seenImages = new Map();
    if (wantKit) {
      page.on('response', (res) => {
        try {
          const type = String(res.headers()['content-type'] || '');
          if (type.startsWith('image/') && seenImages.size < 300) seenImages.set(res.url(), { res, type: type.split(';')[0].trim() });
        } catch { /* ett svar utan rubriker */ }
      });
    }

    // Best-effort load; a slow/blocked site shouldn't hang the function.
    await gotoSettled(page, target.toString(), MAIN_SETTLE_MS);
    // Let webfonts settle so computed font-family reflects the real face.
    await page.evaluate(() => (document.fonts && document.fonts.ready) ? document.fonts.ready : null).catch(() => {});

    // En snabb genomrullning innan mätningen. Bildskörden nedan läser i första
    // hand `data-srcset` (lazysizes), men alla lazy-lösningar är inte den —
    // mätt på goatlane.com bytte två av de fyra stora bilderna först ut sin
    // 20 px-platshållare när de kom i närheten av vyn. Fyra steg med 200 ms är
    // hela kostnaden, och sidan rullas tillbaka så mätningen av FÖRSTA skärmen
    // (heroImageShare, inkShare, elementFromPoint-rutnätet) är oförändrad.
    await page.evaluate(`(async () => {
      const step = Math.round(window.innerHeight * 0.9);
      for (let i = 1; i <= 4; i++) {
        window.scrollTo(0, step * i);
        await new Promise((r) => setTimeout(r, 200));
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 300));
    })()`).catch(() => {});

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
        const raw = el.currentSrc || el.getAttribute('src') || (el.getAttribute('srcset') || '').split(/,\\s+|(?<=\\s\\d+(?:\\.\\d+)?[wx])\\s*,/)[0].trim().split(' ')[0];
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

      // Kort custom-customer-kit-from-url (mätt 2026-11-11 på sex klubbsajter: EN vald
      // bild var fel märke på tre): alla rimliga loggor i sidordning, så studion kan
      // visa förslag och låta människan välja. Sorteras och rensas i rankLogoCandidates.
      const logoCands = [];
      const candImg = (el, from) => {
        if (!el || !brandish(el)) return;
        const src = imgSrc(el);
        if (!src) return;
        const r = el.getBoundingClientRect();
        logoCands.push({ src: src, from: from, rw: Math.round(r.width), rh: Math.round(r.height), nw: el.naturalWidth || 0, nh: el.naturalHeight || 0 });
      };
      const CAND_SEL = NAMED_SEL + ', img[src*="logo" i], img[src*="crest" i], img[alt*="crest" i], img[src*="emblem" i], img[alt*="emblem" i], img[src*="vapen" i]';
      headers.forEach((hd) => hd.querySelectorAll(CAND_SEL).forEach((el) => candImg(el, 'header')));
      const homeHref = (a) => { const hr = a.getAttribute('href'); return !!hr && (hr === '/' || hr === location.origin || hr === location.origin + '/' || hr === location.href); };
      Array.prototype.slice.call(document.querySelectorAll('a')).filter(homeHref).forEach((a) => {
        a.querySelectorAll('img').forEach((el) => candImg(el, 'home'));
        const svg = a.querySelector('svg');
        if (svg && visible(svg)) {
          try {
            const clone = svg.cloneNode(true);
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            const src = new XMLSerializer().serializeToString(clone);
            const r = svg.getBoundingClientRect();
            if (src.length < 60000) logoCands.push({ src: 'data:image/svg+xml;utf8,' + encodeURIComponent(src), from: 'home-svg', rw: Math.round(r.width), rh: Math.round(r.height), nw: 0, nh: 0 });
          } catch (e) { /* ingen serialisering */ }
        }
      });
      document.querySelectorAll('footer').forEach((f) => f.querySelectorAll(CAND_SEL).forEach((el) => candImg(el, 'footer')));
      document.querySelectorAll(CAND_SEL).forEach((el) => candImg(el, 'named'));
      const touchIcon = pick('link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"]');
      if (touchIcon && touchIcon.getAttribute('href')) logoCands.push({ src: abs(touchIcon.getAttribute('href')), from: 'icon', rw: 180, rh: 180, nw: 180, nh: 180 });

      // Kort custom-kit-site-colours (Calle 2026-11-11, dgk.nu: a red on links and the
      // round button, a beige-pink on the tiles): the site's colours by PAINTED AREA,
      // not the first button. Fills of buttons, links and blocks, plus the text colour
      // of links, buttons and headings (a third of their box: text covers part of it).
      // Neutrals are dropped in the studio; here only exact repeats are summed.
      const paint = {};
      const addPaint = (hex, area) => { if (hex && area > 0) paint[hex] = (paint[hex] || 0) + area; };
      const all = document.querySelectorAll('body *');
      for (let i = 0; i < all.length && i < 6000; i++) {
        const el = all[i];
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        const st = cs(el);
        if (!st || st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) continue;
        const area = Math.min(r.width, 1600) * Math.min(r.height, 1200);
        addPaint(toHex(st.backgroundColor), area);
        if (/^(A|BUTTON|H1|H2|H3)$/.test(el.tagName) || el.getAttribute('role') === 'button') addPaint(toHex(st.color), area / 3);
      }
      const siteColours = Object.keys(paint).map((hx) => ({ hex: hx, area: Math.round(paint[hx]) }))
        .sort((a, b) => b.area - a.area).slice(0, 24);

      const h1cs = cs(h1), paraCs = cs(para), bodyCs = cs(document.body), linkCs = cs(link);

      // ── FORMSIGNALER ──────────────────────────────────────────────────────
      //
      // Färgerna ovan säger VILKA färger varumärket har. De här säger hur det
      // BETER SIG: rundat eller skarpt, luftigt eller tätt, bildlett eller
      // typografilett. Omslagsbiblioteket väljer komposition och "karaktär" ur
      // precis de här talen (se design-handoffens matcher/character/intensity).
      //
      // Allt här är RÅA MÄTNINGAR. Formlerna som väger ihop dem bor i
      // src/lib/coverSignals.js där enhetstester når dem — den här strängen
      // körs inne i en headless sida och kan inte testas.
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
      const clamp01 = (n) => Math.max(0, Math.min(1, n));

      // Formspråket bor på knappar, kort och bilder — inte på <div>-lådor.
      const formEls = Array.prototype.slice.call(
        document.querySelectorAll('button, a[class*="btn"], [class*="card"], [class*="Card"], input, img'),
      ).filter(visible).slice(0, 60);

      // MEDIAN, inte max: en enda pill-formad knapp (radius 999) ska inte göra
      // hela sajten "mjuk". Medianen är vad ögat faktiskt läser som formspråk.
      const radii = formEls.map((el) => num(cs(el).borderTopLeftRadius)).sort((a, b) => a - b);
      const radiusPx = radii.length ? radii[Math.floor(radii.length / 2)] : 0;

      // Skuggans SPRIDNING (tredje px-talet i box-shadow), inte dess närvaro.
      let maxBlur = 0;
      formEls.forEach((el) => {
        const m = String((cs(el) && cs(el).boxShadow) || '').match(/-?\\d+(?:\\.\\d+)?px/g);
        if (m && m.length >= 3) maxBlur = Math.max(maxBlur, Math.abs(parseFloat(m[2])));
      });

      // LUFT: rutnätsprovtagning av första skärmen. Att summera elementytor
      // dubbelräknar varje nästlad container; att fråga "vad ligger under den
      // här punkten" gör det inte. 240 punkter kostar ingenting.
      let ink = 0, samples = 0;
      for (let gx = 0; gx < 20; gx++) {
        for (let gy = 0; gy < 12; gy++) {
          samples++;
          const el = document.elementFromPoint((gx + 0.5) * vw / 20, (gy + 0.5) * vh / 12);
          if (!el) continue;
          if (el.matches('img, svg, video, picture, canvas')) { ink++; continue; }
          const ownText = Array.prototype.some.call(el.childNodes || [], (n) => n.nodeType === 3 && n.textContent.trim());
          const st = cs(el);
          const ownBg = toHex(st && st.backgroundColor);
          if (ownText || (ownBg && ownBg !== bgColor)) ink++;
        }
      }
      const inkShare = samples ? ink / samples : 0.5;

      // BILDSIGNAL: hur stor del av första skärmen som faktiskt ÄR bild.
      let imgArea = 0;
      Array.prototype.slice.call(document.querySelectorAll('img, picture, video')).forEach((el) => {
        if (!visible(el)) return;
        const r = el.getBoundingClientRect();
        if (r.top > vh || r.bottom < 0) return;              // under vikten = inte hjälten
        const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
        const h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
        imgArea += w * h;
      });
      const ogImage = pick('meta[property="og:image"], meta[name="og:image"]');

      // ── BILDKANDIDATER: sajtens EGNA miljö- och kampanjbilder ─────────────
      //
      // Kortet 'ur-site-images-never-harvested' (Calle 2026-09-03: "vi har inte
      // mojlighet att hitta nagra miljobilder pa den sidan?"). Fram till nu
      // MATTE den har funktionen bildernas yta (heroImageShare ovan) och
      // slangde sedan bilderna. Butiken ledde med sin lookbook pa forstasidan
      // medan vart omslag visade en packshot.
      //
      // Tre saker MATTA pa goatlane.com 2026-09-03, alla tre nodvandiga:
      //
      // 1. RATT URL. De intressanta bilderna ar lazy-laddade: img.currentSrc ar
      //    en 20 px LQIP-platshallare ("..._20x_crop_center.jpg", naturalWidth
      //    20). Den riktiga adressen bor i data-srcset (lazysizes-konventionen,
      //    inte Shopify-specifik) eller data-src. Att lita pa currentSrc hade
      //    lagt en 20-pixels blur pa omslaget.
      // 2. RATT STORLEK. Samma bilder har naturalWidth 20 men bar sin sanna
      //    bredd i width-attributet (1912). Darfor max() av de tva - endera
      //    ensam slanger antingen lookbooken eller slapper in platshallaren.
      // 3. RATT URVAL. Ett breddgolv pa 600 renderade px (kortets forsta
      //    forslag) hade slangt lookbooken, som renderas 398 px bred i tre
      //    spalter. Renderad YTA skiljer i stallet: lookbook 215k, produkt-
      //    tumnaglar 98k, press-emblem (Forbes, Golf Monthly, My Golf Spy)
      //    langt darunder. Golvet gar mellan dem, mott och inte harlett.
      const absUrl = (u) => { try { return new URL(u, location.href).href; } catch (e) { return ''; } };
      const widestOf = (set) => {
        if (!set) return '';
        let best = '', bw = -1;
        // Dela vid kommat EFTER en deskriptor eller före mellanslag, aldrig vid
        // varje komma: Cloudflares bildadresser bär komman i sökvägen
        // (/cdn-cgi/image/format=auto,width=800/…), byredo 2026-11-04.
        const parts = String(set).split(/,\\s+|(?<=\\s\\d+(?:\\.\\d+)?[wx])\\s*,/);
        for (let i = 0; i < parts.length; i++) {
          const bits = parts[i].trim().split(/\\s+/);
          if (!bits[0]) continue;
          const w = bits[1] && bits[1].slice(-1) === 'w' ? parseInt(bits[1], 10) : 0;
          if (w >= bw) { bw = w; best = bits[0]; }
        }
        return best;
      };
      // 4. RATT ANTAL. Dedupen var URL-baserad, och CDN:erna serverar SAMMA bild
      //    pa flera adresser: goatlane gav bade Frame-36.jpg och
      //    Frame-36_2669x1454_crop_center.jpg, BYTE-IDENTISKA (md5 60b42228),
      //    sa 8 skordade var 7 unika. I bildvaljaren laser samma bild tva ganger
      //    som ett fel i produkten. Storleksstampeln sist i filnamnet stryks
      //    darfor fore jamforelsen - Shopify (_2669x1454_crop_center), WordPress
      //    (-1024x768) och retina (@2x) foljer alla samma form.
      //
      // 🔑 MEDVETEN DUBBLETT av SIZE_VARIANT_RE i src/lib/siteImageCandidates.js.
      // Den har strangen kors inne i en headless sida och kan varken importera
      // eller testas; paritetstestet (tests/unit/siteImageVariantParity.test.js)
      // jamfor de tva regex-litteralerna tecken for tecken. Samma losning som
      // MOOD_HINT_RE i ingest-store.
      //
      // ⛔ SKRIV ALDRIG EN BACKTICK HAR INNE, INTE ENS I EN KOMMENTAR. Hela
      // pageProbe ar en template literal (rad 145 till 438), sa en backtick
      // AVSLUTAR strangen mitt i filen. Precis det hande 2026-09-04: raden
      // ovan skrevs forst med backtickar runt namnet, och CF Pages
      // funktionsbygge dog med "Expected ; but found SIZE_VARIANT_RE" — SEX
      // deployer i rad. Varken npm run build eller CI bygger functions/, sa
      // allt var gront lokalt medan prod stod stilla i tio timmar.
      const SIZE_VARIANT_RE = /([_-])\\d{2,5}x(\\d{2,5})?(_crop_[a-z]+)?$|@\\d{1,2}x$/;
      const variantKey = (u) => {
        var host = '', path = u;
        try { var pu = new URL(u); host = pu.hostname.toLowerCase().replace(/^www\\./, ''); path = pu.pathname; }
        catch (e) { path = String(u).split('?')[0].split('#')[0]; }
        path = path.split('?')[0].split('#')[0].toLowerCase();
        var parts = path.split('/');
        var file = parts.pop() || '';
        var dir = parts.join('/');
        var dot = file.lastIndexOf('.');
        if (dot > 0) file = file.slice(0, dot);
        var prev;
        do { prev = file; file = file.replace(SIZE_VARIANT_RE, ''); } while (file !== prev);
        return host + dir + '/' + file;
      };
      const MIN_AREA = 120000;   // > produkttumnagel (98k), < lookbook (215k)
      const MIN_INTRINSIC = 500; // en omslagsbild far inte vara en ikon
      const imgSeen = {};
      const candidates = [];
      Array.prototype.slice.call(document.querySelectorAll('img')).forEach((el) => {
        const r = el.getBoundingClientRect();
        const rw = Math.round(r.width), rh = Math.round(r.height);
        if (rw * rh < MIN_AREA) return;
        const u = absUrl(
          widestOf(el.getAttribute('srcset')) || widestOf(el.getAttribute('data-srcset'))
          || el.getAttribute('data-src') || el.currentSrc || el.getAttribute('src') || '',
        );
        if (!u || u.slice(0, 4) !== 'http') return;
        const key = variantKey(u);
        if (imgSeen[key]) return;
        // Loggan ar inte en omslagsbild. Utan den har raden blir ordmarket
        // storsta bilden pa manga sajter.
        if (logo && u === logo) return;
        const iw = Math.max(el.naturalWidth || 0, parseInt(el.getAttribute('width') || '0', 10) || 0);
        const ih = Math.max(el.naturalHeight || 0, parseInt(el.getAttribute('height') || '0', 10) || 0);
        if (iw < MIN_INTRINSIC) return;
        imgSeen[key] = 1;
        candidates.push({ src: u, w: iw, h: ih, area: rw * rh, alt: String(el.getAttribute('alt') || '').slice(0, 80) });
      });
      candidates.sort((a, b) => b.area - a.area);

      return {
        headingFont: firstFamily(h1cs && h1cs.fontFamily) || firstFamily(bodyCs && bodyCs.fontFamily) || null,
        bodyFont: firstFamily(paraCs && paraCs.fontFamily) || firstFamily(bodyCs && bodyCs.fontFamily) || null,
        headingColor: (h1cs && toHex(h1cs.color)) || null,
        textColor: (paraCs && toHex(paraCs.color)) || (bodyCs && toHex(bodyCs.color)) || null,
        bgColor: bgColor || '#ffffff',
        accentColor: (btn && cs(btn) && toHex(cs(btn).backgroundColor)) || (linkCs && toHex(linkCs.color)) || null,
        logo: logo,
        // 'none' = kedjans fem steg hittade INGEN kandidat. Ett null hade lasts
        // som "osatt" och blivit den sjatte tysta utgangen (matt mot prod
        // 2026-09-04: stutterheim.com svarar exakt sa).
        logoFrom: logoFrom || 'none',
        logoCandidatesRaw: logoCands.slice(0, 30),
        siteColoursRaw: siteColours,
        // Sajtens egna stora bilder, storst renderad yta forst. URL:er, aldrig
        // base64: embedLogo-vagen finns for att loggan ska in i localStorage,
        // en omslagsbild ska inte det. Tom lista ar ett giltigt svar.
        images: candidates.slice(0, 8),
        // Råa formsignaler — vägs samman i src/lib/coverSignals.js.
        signals: {
          radiusPx: Math.round(radiusPx * 10) / 10,
          shadowBlurPx: Math.round(maxBlur * 10) / 10,
          inkShare: Math.round(inkShare * 1000) / 1000,
          heroImageShare: Math.round(clamp01(imgArea / (vw * vh)) * 1000) / 1000,
          hasOgImage: !!(ogImage && ogImage.getAttribute('content')),
          textChars: (document.body.innerText || '').length,
          viewport: { w: vw, h: vh },
        },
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

    // Listningssteget körs EFTER skärmdumpen och designmätningen: det kan
    // navigera bort från sidan, och designen ska mätas på den sida hon gav oss.
    let listing;
    if (body?.listing === true) {
      try {
        listing = await readListing(page, target.toString());
      } catch (err) {
        listing = { products: [], total: 0, chapter: '', url: '', from: 'error', detail: String(err?.message || err).slice(0, 120) };
      }
    }

    if (domStyles && !domStyles.__error) {
      const raw = domStyles.logoCandidatesRaw || [];
      const paintRaw = domStyles.siteColoursRaw || [];
      delete domStyles.logoCandidatesRaw;
      delete domStyles.siteColoursRaw;
      if (wantKit) {
        const kit = [];
        for (const c of rankLogoCandidates(raw)) {
          let dataUrl = null;
          const seen = seenImages.get(c.src);
          if (seen) {
            try { dataUrl = bytesToDataUrl(new Uint8Array(await seen.res.buffer()), seen.type).dataUrl; } catch { /* läs utifrån i stället */ }
          }
          if (!dataUrl) dataUrl = (await embedLogo(c.src)).dataUrl;
          // A photo is no logo (dgk.nu offered a picture of the course, 2026-11-11).
          if (dataUrl && isPhoto(dataUrl, c)) continue;
          if (dataUrl && !kit.some((k) => k.dataUrl === dataUrl)) kit.push({ dataUrl, from: c.from });
        }
        domStyles.logoCandidates = kit;
        domStyles.siteColours = paintRaw.map((c) => c.hex);
        domStyles.siteName = cleanSiteName(await page.evaluate(SITE_NAME_PROBE).catch(() => ''));
      }
    }

    await browser.close();
    if (listing?.products?.length) listing.images = await upgradeImages(listing.products);

    // Loggan bäddas in som data-URL i stället för att lämnas som en adress hos
    // butiken. Tre skäl: (1) katalogen ska inte gå sönder för att handlaren
    // byter fil eller blockerar hotlinking, (2) PDF-renderingen hämtar från en
    // annan miljö där deras CDN kan neka, (3) en kvarlämnad extern adress är en
    // tyst utgående begäran varje gång katalogen öppnas.
    //
    // 🔑 UTGÅNGEN SKA SYNAS. `embedLogo` returnerade förut `null` vid fyra helt
    // olika fel, och `logoFrom` stod kvar och påstod att loggan hittades. Mätt
    // 2026-09-04 mot prod: stutterheim.com svarade `logoFrom: 'named'` med tom
    // logotyp — svaret motsade sig självt, och ingen kunde se vilken av de fyra
    // grenarna som fyrade. Nu bär `logoFrom` orsaken: `named:too-big:412kb`.
    const embedded = await embedLogo(domStyles && domStyles.logo);
    if (domStyles && domStyles.logo) {
      domStyles.logo = embedded.dataUrl;
      if (!embedded.dataUrl) domStyles.logoFrom = `${domStyles.logoFrom || 'unknown'}:${embedded.reason}`;
    }

    return json({
      screenshotBase64: shot ? `data:image/jpeg;base64,${shot}` : null,
      domStyles: domStyles || {},
      ...(listing ? { listing } : {}),
    });
  } catch (err) {
    try { await browser?.close(); } catch { /* ignore */ }
    const msg = String(err?.message || err);
    // "Vi är upptagna" och "din sajt gick inte att läsa" är två helt olika
    // besked för handlaren. Att blanda ihop dem kostade oss ett fynd i
    // Cowork-passet — hon läste kapacitetsbristen som ett omdöme om sin butik.
    if (BROWSER_BUSY.test(msg)) {
      return json({ error: 'We are busy right now — try again in a moment.', busy: true, detail: msg }, 503);
    }
    return json({ error: 'Capture failed', detail: msg }, 500);
  }
}

// Max-storlek på en inbäddad logga. En riktig logga är nästan alltid en SVG
// eller en PNG under 100 kB; går den över är det troligen en hero-bild som
// råkat matcha, och den vill vi inte ha på omslaget — eller i localStorage.
const LOGO_MAX_BYTES = 250 * 1024;

// Orsaksstavning: allt som hamnar i `logoFrom` måste tåla att visas för en
// handlare och att jämföras mellan körningar. Content-type kommer från en
// främmande server, så den saneras innan den blir en del av strängen.
function safeToken(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9/+.-]/g, '').slice(0, 40) || 'none';
}

/**
 * Hämta loggan och koda den som data-URL.
 *
 * Returnerar ALLTID `{ dataUrl, reason }` — aldrig bara `null`. Det är hela
 * poängen med funktionen efter 2026-09-04: den hade fyra `return null` som såg
 * identiska ut för anroparen (icke-ok svar · fel content-type · över taket ·
 * kastat fel), och tredje gången på ett dygn stod produkten med ett tomt
 * omslag och ingen som kunde säga varför. En misslyckad hämtning får kosta
 * loggan, men den får aldrig kosta FÖRKLARINGEN.
 *
 * `reason` är `'ok'` när `dataUrl` är satt, annars en av:
 * no-logo · bad-url · bad-protocol · http<status> · not-an-image:<type> ·
 * empty · too-big:<n>kb · threw
 */
export async function embedLogo(url) {
  if (!url) return { dataUrl: null, reason: 'no-logo' };
  if (url.startsWith('data:')) {
    if (url.length <= LOGO_MAX_BYTES) return { dataUrl: url, reason: 'ok' };
    return { dataUrl: null, reason: `too-big:${Math.round(url.length / 1024)}kb` };
  }
  let u;
  try { u = new URL(url); } catch { return { dataUrl: null, reason: 'bad-url' }; }
  // Samma grind som resten av tjänsten: bara publika https-adresser.
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { dataUrl: null, reason: 'bad-protocol' };

  try {
    const res = await fetch(u.toString(), { redirect: 'follow', headers: { Accept: 'image/*' } });
    if (!res.ok) return { dataUrl: null, reason: `http${res.status}` };
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!type.startsWith('image/')) return { dataUrl: null, reason: `not-an-image:${safeToken(type)}` };
    const buf = await res.arrayBuffer();
    if (!buf.byteLength) return { dataUrl: null, reason: 'empty' };
    // Storleken står MED i orsaken: skillnaden mellan 260 kB (som en omskalning
    // hade räddat) och 4 MB (en hero-bild som råkat matcha) avgör om det är värt
    // att bygga en omskalningsgren alls. Utan siffran är det en gissning.
    if (buf.byteLength > LOGO_MAX_BYTES) return { dataUrl: null, reason: `too-big:${Math.round(buf.byteLength / 1024)}kb` };
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return { dataUrl: `data:${type};base64,${btoa(bin)}`, reason: 'ok' };
  } catch (err) {
    return { dataUrl: null, reason: `threw:${safeToken(String(err?.name || 'error'))}` };
  }
}

/** Bytes → data-URL under the same cap as embedLogo. */
export function bytesToDataUrl(bytes, type) {
  if (!bytes?.length) return { dataUrl: null, reason: 'empty' };
  if (!String(type || '').startsWith('image/')) return { dataUrl: null, reason: `not-an-image:${safeToken(type)}` };
  if (bytes.length > LOGO_MAX_BYTES) return { dataUrl: null, reason: `too-big:${Math.round(bytes.length / 1024)}kb` };
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { dataUrl: `data:${type};base64,${btoa(bin)}`, reason: 'ok' };
}

/**
 * Kort custom-kit-site-colours: a JPEG (no transparency) larger than a logo would ever
 * be is a photo. `c` carries the file's natural size from the page (nw, nh).
 */
export function isPhoto(dataUrl, c = {}) {
  if (!/^data:image\/jpe?g/i.test(String(dataUrl))) return false;
  return Math.max(c.nw || 0, c.nh || 0) > 400 || String(dataUrl).length > 60_000;
}

/**
 * Kort custom-customer-kit-from-url: the page's logo candidates (in page order:
 * header, home link, crest, footer, named, touch icon) → at most `max`, each once,
 * icons out. An icon is small both on screen and in the file (augustacountryclub.co
 * gave its 24×33 padlock, named "logo"); an inline SVG has no file size and is
 * judged on screen only.
 */
export function rankLogoCandidates(raw = [], max = 4) {
  const out = [];
  const seen = new Set();
  for (const c of raw) {
    if (!c?.src || seen.has(c.src)) continue;
    const shown = Math.max(c.rw || 0, c.rh || 0);
    const file = Math.max(c.nw || 0, c.nh || 0);
    const vector = /^data:image\/svg|\.svg(\?|$)/i.test(c.src);
    if (shown && shown < 40 && (vector || file < 64)) continue;
    if (!vector && file && file < 64) continue;
    seen.add(c.src);
    out.push({ src: c.src, from: c.from, nw: c.nw || 0, nh: c.nh || 0 });
    if (out.length >= max) break;
  }
  return out;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}

// ── Listningsläsaren: golvet för skalbutiker (kort `ingest-brand-book-floor`) ──
//
// 🔑 Calle 2026-11-03: "vi ska alltid ge så tydligt och direkt nästa steg som
// möjligt" + "URL-importen är i första hand en WOW-skapare … ok med färre
// produkter, kanske bara en kategori, viktigast att det imponerar visuellt".
//
// När produktdörrarna (ingest-store) inte kan läsa en butik för att den ritar
// sina sidor i webbläsaren, läser vi den RENDERADE sidan i stället: samma
// webbläsarsession som redan läser logga och färger. Först den sida hon
// klistrade in (en undersida är en avsikt vi lyder), annars följer vi
// navigationen till ett kapitel och läser produktkorten där. MÄTT 2026-11-03:
// vanbruun.com/sv-se/förlovningsringar/solitärringar gav 51 kort med namn, pris
// och bild, en butik vars server-HTML är ett tomt skal.
//
// Opt-in (`listing: true` i anropet): ingen annan anropare betalar för steget.

// Minst så många kort för att en sida ska räknas som en listning.
const MIN_TILES = 3;
// Hur många vi lämnar tillbaka. Intryck, inte täckning, men en fyllig
// katalog: upp till 24, spridda över kategorierna (2026-11-30, var 12 ur ett kapitel).
const MAX_TILES = 24;
// Så många kategorier ur menyn läses samtidigt, och så många produkter ur var och en.
const CHAPTERS = 3;
const PER_CHAPTER = 8;
// Så många menylänkar är kandidater (kategorier först, kampanjer sist).
const NAV_CANDIDATES = 6;
// Väntan: sidan får högst så lång tid att bli lugn, och korten så lång tid att
// visa sina priser. Spårare och annonser som aldrig blir klara väntas inte ut
// (careofcarl.se 2026-11-30: 18 s på startsidan, 6 s på en kategori).
const MAIN_SETTLE_MS = 8_000;
const NAV_SETTLE_MS = 4_000;
const PRICE_WAIT_MS = 6_000;
// Hur många navigationslänkar vi högst provar.
const MAX_NAV_TRIES = 2;

// ── Priser i alla länders form (2026-11-30) ──
// Kortet hittas via sitt pris, så ett pris läsaren inte känner igen är en
// produkt som inte finns. Mätt 2026-11-30 mot 40 riktiga format: Norge och
// Danmark gav NOLL ("kr 499,-", "499,-", "kr. 1.299"), liksom valutakod före
// beloppet ("SEK 499", "CHF 89.00") och ¥ ₹ ₩ zł Kč Ft. Listan är testet
// (tests/unit/listingReader.test.js), inte en gissning.
const CUR_CODES = 'SEK|NOK|DKK|ISK|EUR|USD|GBP|CHF|PLN|CZK|HUF|RON|BGN|HRK|JPY|CNY|INR|KRW|RUB|AUD|CAD|NZD|BRL|MXN|ZAR|TRY|ILS|AED|SGD|HKD';
const CUR_SIGNS = '$€£¥₹₩₽₺₪฿';
const CUR_SIGN = `[A-Z]{0,2}[${CUR_SIGNS}]`;
const CUR_WORD = `kr\\.?|zł|Kč|Ft|kn|lei|Fr\\.|${CUR_CODES}`;
const AMOUNT = "\\d[\\d\\s.,'\\u00a0\\u202f]*";
// "499,-" (Norge, Danmark), "89.–" (Schweiz), "2 499:-" (Sverige).
const DASH_END = '(?:[.,]\\s?[-–—]|:-)';
const PRICE_PREFIX = "(?:(?:fr(?:ån|om|a)?\\.?|ab|alk\\.?|desde|vanaf|dès|à partir de|starting at|now|nu|nå|rea|sale|pris|price|preis)\\s*:?\\s*)?";
const ONE_PRICE = `(?:(?:${CUR_SIGN}|(?:${CUR_WORD})\\s?)\\s?${AMOUNT}${DASH_END}?|${AMOUNT}(?:${DASH_END}|\\s?(?:[${CUR_SIGNS}]|${CUR_WORD})))(?:\\s?(?:${CUR_CODES}))?`;
/** Ett pris, eller två (rea: "499 kr 399 kr", intervall: "€29 – €49"). */
export const PRICE_RE = new RegExp(`^${PRICE_PREFIX}${ONE_PRICE}(?:\\s*[–-]?\\s*${PRICE_PREFIX}${ONE_PRICE})?$`, 'i');
/** Bara ett belopp: valutan står i en egen nod och läses ur föräldern. */
export const AMOUNT_ONLY_RE = new RegExp(`^${PRICE_PREFIX}${AMOUNT}${DASH_END}?$`, 'i');
const TRAILING_PRICE_RE = new RegExp(`\\s*${ONE_PRICE}(?:\\s*[–-]?\\s*${PRICE_PREFIX}${ONE_PRICE})?\\s*$`, 'i');

/**
 * Körs I sidan (page.evaluate). Pris först: hitta korta pristexter, klättra
 * till närmaste element med EN produktlänk och en stor bild. Det klarar fler
 * mallar än "bild inuti länk" (bellroy lägger bild och länk i syskon).
 * Namnet tas ur produktlänkens egen text eller kortets rubrik, aldrig ur
 * första textraden (bellroys första rad är knappen "SHOW INSIDE").
 */
export const TILE_PROBE = `(() => {
  // "2 499:-" är det svenska sättet att skriva ett pris (careofcarl.se
  // 2026-11-30: inga kort alls hittades, priset var hela vägen in till kortet).
  // Samma regel som enhetstestet prövar (PRICE_RE ovan, alla länders form).
  const PRICE = new RegExp(${JSON.stringify(PRICE_RE.source)}, 'i');
  const AMOUNT_ONLY = new RegExp(${JSON.stringify(AMOUNT_ONLY_RE.source)}, 'i');
  const BADGE = /^(new|nyhet|nytt|sale|rea|bestseller|best seller|-?\\d+\\s?%|sold out|slutsåld|online exclusive|show inside|quick ?(view|add)|add to (cart|bag)|köp!?|lägg i varukorgen|kampanj|campaign|outlet|limited( edition)?|begränsad upplaga|exklusiv|webbexklusiv|online only|få kvar|few left|low stock|fri frakt|free shipping)$/i;
  // Etikettrutor på bilden ("Kampanj", vaxbolin.se 2026-12-13: class="IkonKampanjArtgruppFalt")
  // är aldrig namnet, vad de än säger.
  const BADGE_BOX = /badge|ribbon|sticker|splash|ikon|promo|campaign|kampanj/i;
  // Betyg och recensioner läses aldrig som namn (granit.com 2026-11-26: alla
  // tolv produkter hette "Betyg: 4.5 utav 5 stjärnor").
  const RATING = /^(?:(?:betyg|rating|rated)\\s*:?\\s*)?\\d(?:[.,]\\d+)?\\s*(?:utav|av|out of|of|\\/)\\s*5(?:[.,]0)?\\s*(?:stjärnor|stjärna|stars?)?$|^\\(?\\d+\\)?\\s*(?:recensioner|recension|omdömen|omdöme|reviews?|betyg)$|^[★☆\\s]+$|^(?:betyg|rating|omdöme|reviews?)\\s*:?$/i;
  const bigImgs = (el) => [...el.querySelectorAll('img')].filter((i) => i.getBoundingClientRect().width >= 120 || (i.naturalWidth || 0) >= 200);
  const keyOf = (h) => h.split('#')[0].split('?')[0];
  // En länk tillbaka till sidan man står på är ingen produkt (careofcarl.se
  // 2026-11-30: varje kort länkade även till /sv/klader, så alla kort räknades
  // som två länkar och gavs upp).
  const HERE = keyOf(location.href);
  // Elementet självt räknas med: på vanbruun ÄR kortet länken.
  const hrefs = (el) => new Set([...(el.matches('a[href]') ? [el] : []), ...el.querySelectorAll('a[href]')].map((a) => keyOf(a.href)).filter((h) => h !== HERE && !/\\/(cart|account|login|wishlist|search)/i.test(h)));
  const bestSrc = (img) => {
    const set = img.getAttribute('srcset') || img.getAttribute('data-srcset') || '';
    let best = img.currentSrc || img.src || '', bw = 0;
    for (const part of set.split(/,\\s+|(?<=\\s\\d+(?:\\.\\d+)?[wx])\\s*,/)) {
      const [u, w] = part.trim().split(/\\s+/);
      const n = parseInt(w, 10);
      if (u && n > bw) { bw = n; best = u; }
    }
    try { return new URL(best, location.href).href; } catch { return best; }
  };
  // Länkens text bit för bit: innerText limmar ihop syskon utan mellanrum
  // ("Hide & Seek" + "RFID safe" → "Hide & SeekRFID safe", bellroy 2026-11-04).
  // Märkningar (NEW, SALE, -20 %) som egna bitar sållas bort.
  const inBadgeBox = (pe, stop) => {
    for (let p = pe; p && p !== stop; p = p.parentElement) {
      if (BADGE_BOX.test(typeof p.className === 'string' ? p.className : '')) return true;
    }
    return false;
  };
  const textOf = (a) => {
    const parts = [];
    const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
    let x;
    while ((x = w.nextNode())) {
      const s = (x.textContent || '').replace(/\\s+/g, ' ').trim();
      const pe = x.parentElement;
      if (!s || BADGE.test(s) || RATING.test(s) || PRICE.test(s)) continue;
      if (pe && pe.closest('[hidden],[aria-hidden="true"]')) continue;
      if (inBadgeBox(pe, a)) continue;
      parts.push(s);
    }
    return parts.join(' ').replace(/\\s+/g, ' ').trim();
  };
  const nameIn = (el, href) => {
    // Kortet kan självt vara länken (vaxbolin.se): räkna med det, som hrefs gör.
    for (const a of [...(el.matches('a[href]') ? [el] : []), ...el.querySelectorAll('a[href]')]) {
      if (keyOf(a.href) !== href) continue;
      const t = textOf(a);
      if (t && /[a-zåäöæøü]{2}/i.test(t) && !PRICE.test(t) && !BADGE.test(t) && !RATING.test(t) && t.length <= 90) return t;
    }
    const h = el.querySelector('h1,h2,h3,h4,h5,[class*="title" i],[class*="name" i]');
    const ht = h ? (h.innerText || '').replace(/\\s+/g, ' ').trim() : '';
    if (ht && !PRICE.test(ht) && !BADGE.test(ht) && !RATING.test(ht) && ht.length <= 90) return ht;
    const lines = (el.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean);
    return lines.find((l) => /[a-zåäöæøü]{2}/i.test(l) && !PRICE.test(l) && !BADGE.test(l) && !RATING.test(l) && l.length <= 90) || '';
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const tiles = new Map();
  let n;
  const norm = (x) => (x || '').replace(/\\s+/g, ' ').trim();
  while ((n = walker.nextNode())) {
    let t = norm(n.textContent);
    if (!t || t.length > 40) continue;
    let el = n.parentElement;
    // Belopp och valuta i olika noder ("9 900" + "SEK", vanbruun): pröva
    // förälderns sammanlagda text, högst två nivåer upp.
    if (!PRICE.test(t)) {
      if (!AMOUNT_ONLY.test(t)) continue;
      let found = '';
      for (let k = 0, p = el; k < 2 && p; k++, p = p.parentElement) {
        const pt = norm(p.textContent);
        if (pt.length <= 40 && PRICE.test(pt)) { found = pt; el = p; break; }
      }
      if (!found) continue;
      t = found;
    }
    for (let up = 0; el && up < 8; up++, el = el.parentElement) {
      const imgs = bigImgs(el);
      const hs = hrefs(el);
      // Ett kort kan bära fler länkar än produktens: varumärket (careofcarl.se
      // 2026-11-30: bild → produkt, märke → /sv/jlindeberg, namn → produkt).
      // Med högst tre länkar väljs den som omsluter produktbilden; fler än så
      // är ett rutnät med flera produkter, och då ges upp som förut.
      // Rutnät känns igen på att flera PRODUKTBILDER länkar olika ställen, inte
      // på antalet länkar: färgprickar är en länk per variant (fem färger =
      // sex länkar på ETT kort) och ska inte få kortet att ges upp.
      const imgLinks = new Set(imgs.map((i) => i.closest('a[href]')).filter(Boolean).map((a) => keyOf(a.href)).filter((h) => h !== HERE));
      if (imgLinks.size > 1 || hs.size > 15 || imgs.length > 6) break;
      const picked = imgLinks.size === 1 ? [...imgLinks][0] : (hs.size === 1 ? [...hs][0] : '');
      if (imgs.length >= 1 && picked && hs.has(picked)) {
        const href = picked;
        if (tiles.has(href)) break;
        const img = imgs[0];
        tiles.set(href, { name: nameIn(el, href) || img.alt || '', price: t, image: bestSrc(img), href });
        break;
      }
    }
    if (tiles.size >= 60) break;
  }
  const h1 = document.querySelector('h1');
  return { tiles: [...tiles.values()], heading: h1 ? h1.innerText.replace(/\\s+/g, ' ').trim().slice(0, 80) : '', title: document.title || '' };
})()`;

/** Körs I sidan: navigationens länkar, i dokumentordning. */
export const NAV_PROBE = `(() => {
  const out = [];
  const seen = new Set();
  for (const a of document.querySelectorAll('header a[href], nav a[href], [role="navigation"] a[href]')) {
    const label = (a.innerText || a.textContent || '').split('\\n')[0].replace(/\\s+/g, ' ').trim();
    const href = a.href.split('#')[0];
    if (!label || seen.has(href)) continue;
    seen.add(href);
    out.push({ label, href });
    if (out.length >= 80) break;
  }
  return out;
})()`;

const NOT_A_CHAPTER = /\b(account|konto|login|logga|sign ?in|register|cart|varukorg|kassa|checkout|inspiration|bag|wishlist|search|sök|help|hjälp|support|kundtjänst|faq|contact|kontakt|about|om oss|story|journal|blog|news|press|stores?|butiker|stockists|återförsäljare|booking|boka|konsultation|consultation|offert|quote|gift ?card|presentkort|hur det fungerar|how it works|care|sustainab|hållbar|careers|jobb|newsletter|instagram|facebook|tiktok|youtube|pinterest|language|currency|country|terms|villkor|privacy|integritet|cookie|returns?|retur|shipping|frakt|size ?guide|storleksguide)\b/i;
const ALL_PRODUCTS = /\b(all|alla|shop all|view all|se alla|visa alla)\b/i;

/**
 * Vilka navigationslänkar som är värda att prova som kapitel, bäst först.
 * Samma värd, 1–4 ord, inte konto/hjälp/journal, inte startsidan. "Alla X"
 * först (flest produkter), sedan dokumentordning: butikens egen prioritet.
 */
export function pickChapterLinks(links, pageUrl, max = MAX_NAV_TRIES) {
  let base;
  try { base = new URL(pageUrl); } catch { return []; }
  const here = base.href.split('#')[0].replace(/\/$/, '');
  const cands = [];
  for (const l of links || []) {
    const label = String(l?.label || '').trim();
    const words = label.split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 4 || label.length > 40) continue;
    if (NOT_A_CHAPTER.test(label)) continue;
    let u;
    try { u = new URL(l.href, base); } catch { continue; }
    if (u.host.replace(/^www\./, '') !== base.host.replace(/^www\./, '')) continue;
    if (!/^https?:$/.test(u.protocol)) continue;
    const path = u.pathname.replace(/\/$/, '');
    const segs = path.split('/').filter(Boolean).filter((s) => !/^[a-z]{2}(-[a-z]{2})?$/i.test(s));
    if (!segs.length) continue;
    if (NOT_A_CHAPTER.test(decodeURIComponent(path))) continue;
    if (u.href.split('#')[0].replace(/\/$/, '') === here) continue;
    cands.push({ label, href: u.href.split('#')[0], all: ALL_PRODUCTS.test(label) });
  }
  const seen = new Set();
  const uniq = cands.filter((c) => (seen.has(c.href) ? false : (seen.add(c.href), true)));
  return [...uniq.filter((c) => c.all), ...uniq.filter((c) => !c.all)].slice(0, max);
}

/** Startsida = ingen sökväg utöver ett språkprefix (/, /sv-se/, /en). */
export function isRootPath(url) {
  try {
    return !new URL(url).pathname.split('/').filter(Boolean).filter((s) => !/^[a-z]{2}(-[a-z]{2})?$/i.test(s)).length;
  } catch { return true; }
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s\-–/(])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());

/**
 * Kortets namn som en människa skrev det: utan "FRÅN"/"from", utan pris,
 * och med VERSALER som rubrikform ("CELESTE FRÅN" → "Celeste"). Versaler är
 * sajtens typografi, inte namnet; katalogen sätter sin egen.
 */
export function cleanTileName(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  s = s.replace(/\s*(?:fr(?:ån|om)?\.?|starting at|ab)\s*$/i, '').replace(/^(?:fr(?:ån|om)?\.?|from)\s+/i, '');
  // Upprepat: ett rea-kort bär två priser ("Raincoat 2 600 SEK 1 950 SEK", stutterheim).
  for (let k = 0; k < 3; k++) {
    const next = s.replace(TRAILING_PRICE_RE, '').trim();
    if (next === s) break;
    s = next;
  }
  if (s.length > 3 && s === s.toUpperCase() && /\p{L}/u.test(s)) s = titleCase(s);
  return s;
}

// Tecken och ord → valutakod. "kr" är svensk, norsk eller dansk: sajtens
// landsdomän avgör (hint), annars SEK.
const SIGN_TO_CODE = [
  [/US\$/i, 'USD'], [/CA\$/i, 'CAD'], [/A\$/i, 'AUD'], [/R\$/i, 'BRL'],
  [/€/, 'EUR'], [/£/, 'GBP'], [/\$/, 'USD'], [/¥/, 'JPY'], [/₹/, 'INR'], [/₩/, 'KRW'], [/₽/, 'RUB'],
  [/₺/, 'TRY'], [/₪/, 'ILS'], [/฿/, 'THB'], [/zł/i, 'PLN'], [/Kč/i, 'CZK'], [/\bFt\b/, 'HUF'], [/\blei\b/i, 'RON'],
  [/\bFr\./, 'CHF'],
];
const KR_BY_TLD = { no: 'NOK', dk: 'DKK', is: 'ISK', se: 'SEK' };

/** Ett belopp i valfri form → '1299.00'-sträng, eller null. */
function normAmount(raw) {
  let n = raw.replace(/[\s'  ]/g, '').replace(/(?:[.,][-–—]|:-)$/, '').replace(/[.,]$/, '');
  if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{1,2}$/.test(n)) n = n.replace(/,/g, '');
  else n = n.replace(/[.,]/g, '');
  return Number(n) > 0 ? n : null;
}

/**
 * "9 900 SEK", "€59", "kr 499,-", "CHF 89.00" → { price: '9900', currency: 'SEK' }.
 * Två belopp (rea "499 kr 399 kr", intervall "€29 – €49") → det lägsta: det
 * hon betalar i dag, eller där intervallet börjar.
 */
export function parsePriceText(raw, hint = '') {
  const s = String(raw || '').replace(/ /g, ' ');
  const amounts = [...s.matchAll(/\d[\d\s.,' ]*(?:[.,]\s?[-–—]|:-)?/g)].map((m) => normAmount(m[0])).filter(Boolean);
  if (!amounts.length) return null;
  const n = amounts.reduce((a, b) => (Number(b) < Number(a) ? b : a));
  const code = (s.match(new RegExp(`\\b(${CUR_CODES})\\b`, 'i')) || [])[1];
  let currency = code ? code.toUpperCase() : '';
  if (!currency) currency = (SIGN_TO_CODE.find(([re]) => re.test(s)) || [])[1] || '';
  if (!currency && (/\bkr\b/i.test(s) || /[.,]\s?[-–—]|:-/.test(s))) {
    let tld = '';
    try { tld = new URL(hint).hostname.split('.').pop(); } catch { /* ingen adress */ }
    currency = KR_BY_TLD[tld] || 'SEK';
  }
  return { price: n, currency };
}

/**
 * Större varianter av en bildadress, bäst först. Listningskort bär
 * småbilder; ADRESSEN bär ofta storleken (mätt 2026-11-03: vanbruuns
 * `/img/product/304/x.jpg` → `/1600/` = 200 OK). Varje kandidat är bara en
 * gissning tills servern hämtat den (verifyUpgrade).
 */
export function imageUpgradeCandidates(raw) {
  let u;
  try { u = new URL(raw); } catch { return []; }
  const out = [];
  const add = (x) => { const s = x.toString(); if (s !== raw && !out.includes(s)) out.push(s); };
  // 1) Storlek som eget sökvägssegment: /304/ → /1600/.
  const segs = u.pathname.split('/');
  const i = segs.findIndex((s, k) => k < segs.length - 1 && /^\d{2,4}$/.test(s) && +s >= 100 && +s < 1200);
  if (i >= 0) { const v = new URL(u); const s2 = [...segs]; s2[i] = '1600'; v.pathname = s2.join('/'); add(v); }
  // 2) Storlek som frågeparameter: w=, width= (imgix, Shopify CDN, Next/Image).
  for (const k of ['w', 'width', 'imwidth']) {
    const val = u.searchParams.get(k);
    if (val && +val > 0 && +val < 1200) {
      const v = new URL(u); v.searchParams.set(k, '1600');
      for (const h of ['h', 'height']) v.searchParams.delete(h);
      add(v);
    }
  }
  // 3) Shopify-suffix: _600x.jpg, _300x300.jpg → originalet.
  if (/_\d+x\d*(?=\.[a-z]+$)/i.test(u.pathname)) { const v = new URL(u); v.pathname = u.pathname.replace(/_\d+x\d*(?=\.[a-z]+$)/i, ''); add(v); }
  return out;
}

/** Kort → produkter i JSON-LD-form (samma normaliserare som dörr 3). */
export function tilesToProducts(tiles, chapter, pageUrl = '') {
  const out = [];
  const seen = new Set();
  for (const t of tiles || []) {
    const name = cleanTileName(t.name);
    if (!name || !t.image || !/^https?:\/\//i.test(t.image)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const p = { '@type': 'Product', name, image: [t.image], url: t.href };
    const price = parsePriceText(t.price, t.href || pageUrl);
    if (price) p.offers = { price: price.price, priceCurrency: price.currency };
    if (chapter) p.category = chapter;
    out.push(p);
  }
  return out;
}

async function verifyImage(url, timeoutMs = 4000) {
  try {
    // Omdirigeringar FÖLJS: vanbruun svarar 307 → /orig/ första gången en
    // storlek begärs och 200 därefter (mätt 2026-11-03). Webbläsaren följer
    // dem, så det gör kontrollen också; slutet måste vara en bild.
    const res = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-1023', 'User-Agent': 'Mozilla/5.0 Produlog' }, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    return (res.status === 200 || res.status === 206) && /^image\//i.test(res.headers.get('content-type') || '');
  } catch { return false; }
}

/**
 * Prova uppgraderingen på FÖRSTA produkten. Fungerar en kandidat används
 * samma omskrivning på alla (samma CDN, samma mönster). En hämtning per
 * kandidat, högst tre, aldrig per produkt.
 */
export async function upgradeImages(products) {
  const first = products[0]?.image?.[0];
  if (!first) return 'none';
  const cands = imageUpgradeCandidates(first);
  for (let k = 0; k < cands.length; k++) {
    if (!(await verifyImage(cands[k]))) continue;
    for (const p of products) {
      const c = imageUpgradeCandidates(p.image[0])[k];
      // Bara den stora: småbilden hade annars hamnat i "Fler bilder" som dubblett.
      if (c) p.image = [c];
    }
    return `upgraded:${k}`;
  }
  return cands.length ? 'kept' : 'none';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Öppna en adress och vänta tills den är lugn, men högst `maxMs`. Ersätter
 * `networkidle0` med 30 s tak: en sida med spårare blir aldrig helt tyst, och
 * när taket slog i laddades sidan dessutom OM från början.
 */
export async function gotoSettled(page, url, maxMs) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20_000 });
  const idle = page.waitForNetworkIdle
    ? page.waitForNetworkIdle({ idleTime: 500, timeout: maxMs })
    : page.waitForLoadState('networkidle', { timeout: maxMs });
  await Promise.race([idle.catch(() => {}), sleep(maxMs)]);
}

/** Körs I sidan: hur många korta texter som är priser (högst 3 räknas). */
const PRICE_COUNT_PROBE = `(() => {
  const re = new RegExp(${JSON.stringify(PRICE_RE.source)}, 'i');
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n, c = 0;
  while ((n = w.nextNode())) {
    const t = (n.textContent || '').replace(/\\s+/g, ' ').trim();
    if (t && t.length <= 40 && re.test(t) && ++c >= 3) break;
  }
  return c;
})()`;

/** Vänta tills produktkorten visar priser (MIN_TILES st), högst `maxMs`. */
async function waitForPrices(page, maxMs) {
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    const c = await page.evaluate(PRICE_COUNT_PROBE).catch(() => 0);
    if (c >= MIN_TILES) return true;
    await sleep(300);
  }
  return false;
}

async function scrollForTiles(page) {
  await page.evaluate(`(async () => {
    const step = Math.round(window.innerHeight * 0.9);
    for (let i = 1; i <= 8; i++) { window.scrollTo(0, step * i); await new Promise((r) => setTimeout(r, 180)); }
    window.scrollTo(0, 0);
  })()`).catch(() => {});
}

/** Körs I sidan: og:site_name, application-name, annars titelns varumärkesdel. */
export const SITE_NAME_PROBE = `(() => {
  const meta = (n) => document.querySelector('meta[property="' + n + '"], meta[name="' + n + '"]')?.getAttribute('content') || '';
  const og = meta('og:site_name') || meta('application-name');
  if (og) return og;
  const parts = (document.title || '').split(/\\s+[|–—-]\\s+/).map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : '';
})()`;

/** "VANBRUUN" → "Vanbruun"; tomt, för långt eller en mening → ''. */
export function cleanSiteName(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 40 || s.split(' ').length > 4) return '';
  return s.length > 3 && s === s.toUpperCase() && /\p{L}/u.test(s) ? titleCase(s) : s;
}

/**
 * Listningssteget. Läser den sida som redan är öppen. En inklistrad undersida
 * är en avsikt och läses ensam; en startsida ger en katalog SPRIDD över
 * butikens kategorier (Calle 2026-11-30: "hyfsat många spritt över hyfsat
 * antal kategorier"): upp till CHAPTERS kategorier ur menyn läses samtidigt,
 * PER_CHAPTER produkter ur var och en, med kategorin som kapitel. Svaret
 * säger alltid VAR det kom ifrån (`from`), så kvittot kan vara ärligt.
 */
export async function readListing(page, pageUrl) {
  // Butikens namn läses på HENNES sida, före all navigering.
  const siteName = await page.evaluate(SITE_NAME_PROBE).catch(() => '');
  const result = await readListingInner(page, pageUrl);
  return { ...result, siteName: cleanSiteName(siteName) };
}

// Butikens landsadresser ur sidans hreflang-länkar, svensk först. Används när
// startsidan står bakom en landsväljare (djerfavenue.com 2026-11-26: "Select
// Region / Delivery Country" över hela sidan gav noll kort; /en-se/ gav tio).
const LOCALE_PROBE = `(() => {
  const alts = [...document.querySelectorAll('link[rel="alternate"][hreflang]')]
    .map((l) => ({ lang: (l.getAttribute('hreflang') || '').toLowerCase(), href: l.href }))
    .filter((a) => a.href && a.lang && a.lang !== 'x-default');
  const here = location.href.replace(/\\/$/, '');
  const pick = ['sv-se', 'en-se', 'sv', 'en-gb', 'en-eu', 'en'].map((k) => alts.find((a) => a.lang === k)).find(Boolean) || alts[0];
  return pick && pick.href.replace(/\\/$/, '') !== here ? pick.href : '';
})()`;

// Kampanjer och "nytt" är inga kategorier: de läses bara om inget annat finns
// (swims.com 2026-11-30: kapitlet blev "Cyber Week").
const CAMPAIGN = /\b(new\b|nya|christmas|xmas|holiday|jul\b|shop now|nyheter|nytt|nyhet|senast inkommet|just in|latest|sale|rea|outlet|black ?friday|cyber|week|deals?|erbjudanden?|kampanj|bestsellers?|bästsäljare|gifts?|gåvor|presenter|julklapp)/i;

const SEE_ALL = /^(?:se alla|visa alla|shop all|view all|see all|all|alla)\s+/i;
const JUST_ALL = /^(?:produkter|products|items|varor)$/i;

/**
 * Riktiga kategorier först, sedan "Alla produkter", sist kampanjer.
 * "Se alla kläder" är kategorin Kläder, inte hela butiken (careofcarl.se).
 */
export function chapterOrder(links) {
  links = links.map((l) => {
    const rest = l.label.replace(SEE_ALL, '').trim();
    if (rest === l.label.trim() || !rest || JUST_ALL.test(rest)) return l;
    return { ...l, label: rest.charAt(0).toUpperCase() + rest.slice(1), all: false };
  });
  // Samma sida med en annan sortering är samma kategori (?sort=date).
  // Samma namn två gånger (stutterheim: "Coats & Jackets" för dam och herr) likaså.
  const seen = new Set();
  links = links.filter((l) => {
    const k = l.href.split('?')[0].replace(/\/$/, '');
    const name = 'n:' + l.label.toLowerCase();
    if (seen.has(k) || seen.has(name)) return false;
    seen.add(k); seen.add(name);
    return true;
  });
  const camp = (l) => CAMPAIGN.test(l.label);
  return [
    ...links.filter((l) => !l.all && !camp(l)),
    ...links.filter((l) => l.all && !camp(l)),
    ...links.filter((l) => camp(l)),
  ];
}

/**
 * Kapitlens kort → produkter, jämnt fördelade: PER_CHAPTER ur var och en
 * (alla MAX_TILES om bara ett kapitel), samma produkt bara en gång.
 */
export function spreadChapters(chapters) {
  const seen = new Set();
  const per = chapters.length <= 1 ? MAX_TILES : Math.max(PER_CHAPTER, Math.floor(MAX_TILES / chapters.length));
  const products = [];
  let total = 0;
  for (const c of chapters) {
    const fresh = tilesToProducts(c.tiles, c.label, c.href).filter((p) => !seen.has(p.name.toLowerCase()));
    for (const p of fresh) seen.add(p.name.toLowerCase());
    total += fresh.length;
    products.push(...fresh.slice(0, per));
  }
  return { products: products.slice(0, MAX_TILES), total };
}

// En flik till, i samma webbläsare (Cloudflare: puppeteer; lokalt: Playwright).
async function openTab(page) {
  const owner = typeof page.context === 'function' ? page.context() : page.browser();
  const tab = await owner.newPage();
  if (tab.setViewport) await tab.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 }).catch(() => {});
  else if (tab.setViewportSize) await tab.setViewportSize({ width: 1280, height: 900 }).catch(() => {});
  return tab;
}

async function readTab(page, href) {
  const tab = await openTab(page).catch(() => null);
  if (!tab) return null;
  try {
    // Ingen väntan på lugn här: kategorisidan är klar när priserna syns.
    await tab.goto(href, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    await waitForPrices(tab, PRICE_WAIT_MS);
    await scrollForTiles(tab);
    return await tab.evaluate(TILE_PROBE).catch(() => null);
  } catch {
    return null;
  } finally {
    await tab.close().catch(() => {});
  }
}

/** Kapitlets namn: länkens text, annars adressens sista del (ganni.com: "."). */
export function chapterLabel(link) {
  const t = cleanTileName(link.label);
  if (/\p{L}{2}/u.test(t)) return t;
  let seg = '';
  try { seg = decodeURIComponent(new URL(link.href).pathname.split('/').filter(Boolean).pop() || ''); } catch { /* ingen adress */ }
  seg = seg.replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ').trim();
  return seg ? seg.charAt(0).toUpperCase() + seg.slice(1) : '';
}

/**
 * Upp till CHAPTERS kategorier ur menyn, i egna flikar samtidigt. Ger första
 * omgången färre provas nästa länkar en gång till.
 */
async function readChapters(page, pageUrl) {
  const links = await page.evaluate(NAV_PROBE).catch(() => []);
  const tries = chapterOrder(pickChapterLinks(links, pageUrl, NAV_CANDIDATES));
  const chapters = [];
  let next = 0;
  for (let round = 0; round < 2 && next < tries.length && chapters.length < CHAPTERS; round++) {
    const batch = tries.slice(next, next + (CHAPTERS - chapters.length));
    next += batch.length;
    const got = await Promise.all(batch.map((l) => readTab(page, l.href)));
    got.forEach((g, k) => {
      if (g && g.tiles.length >= MIN_TILES) chapters.push({ label: chapterLabel(batch[k]), href: batch[k].href, tiles: g.tiles });
    });
  }
  return { chapters, tried: tries.length };
}

async function readListingInner(page, pageUrl, viaLocale = false) {
  const root = isRootPath(pageUrl);
  // Startsidan: kategorierna ur menyn läses i egna flikar SAMTIDIGT som
  // startsidans egna kort (careofcarl.se 2026-11-30: 24 s efter varandra).
  // Menyn finns redan när sidan öppnats; korten kan behöva vänta på priserna.
  const chaptersP = root ? readChapters(page, pageUrl) : null;
  await waitForPrices(page, PRICE_WAIT_MS);
  await scrollForTiles(page);
  const here = await page.evaluate(TILE_PROBE).catch(() => null);
  const hereTiles = here?.tiles || [];
  const hereChapter = cleanTileName(here?.heading) || '';
  // 🔑 En inklistrad UNDERSIDA är en avsikt: räcker korten där vinner den alltid.
  if (hereTiles.length >= MIN_TILES && !root) return finish([{ label: hereChapter, href: pageUrl, tiles: hereTiles }], 'page');
  // En undersida utan kort (en kampanjsida, en artikel) följer menyn som förut.
  const { chapters, tried } = root ? await chaptersP : await readChapters(page, pageUrl);
  // Kategorierna vinner när de ger minst lika mycket som startsidans utvalda
  // kort, eller när minst två kategorier fyllde ett kapitel; annars startsidan
  const spread = chapters.length ? spreadChapters(chapters) : { products: [] };
  // (troubadourgoods.com: ett kapitel med 8 förlorade mot startsidans 11).
  const n = spread.products.length;
  if (n >= MIN_TILES && (n >= hereTiles.length || (chapters.length >= 2 && n >= PER_CHAPTER))) {
    return finish(chapters, 'nav');
  }
  if (hereTiles.length >= MIN_TILES) return finish([{ label: hereChapter, href: pageUrl, tiles: hereTiles }], 'page');
  // Sista försöket, EN gång: en landsadress förbi landsväljaren.
  if (!viaLocale && isRootPath(pageUrl)) {
    const alt = await page.evaluate(LOCALE_PROBE).catch(() => '');
    if (alt) {
      await gotoSettled(page, alt, NAV_SETTLE_MS).catch(() => null);
      const viaAlt = await readListingInner(page, alt, true);
      if (viaAlt.products?.length) return { ...viaAlt, from: `locale-${viaAlt.from}` };
    }
  }
  return { products: [], total: 0, chapter: '', chapters: [], url: '', from: 'none', tried };

  function finish(chs, from) {
    const { products, total } = spreadChapters(chs);
    const labels = chs.map((c) => c.label).filter(Boolean);
    return { products, total, chapter: labels[0] || '', chapters: labels, url: chs[0].href, from };
  }
}
