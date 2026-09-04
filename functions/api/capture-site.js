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

    // Best-effort load; a slow/blocked site shouldn't hang the function.
    await page.goto(target.toString(), { waitUntil: 'networkidle0', timeout: 30000 })
      .catch(() => page.goto(target.toString(), { waitUntil: 'domcontentloaded', timeout: 20000 }));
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
        const parts = String(set).split(',');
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

    await browser.close();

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

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}
