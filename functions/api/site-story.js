// /api/site-story — butikens EGNA ord och kontaktuppgifter, ur dess om-sida.
//
// Calle 2026-09-04: "vore grymt om about-texten kunde plockas till vår Brand
// story… on top vill jag addera alla kontaktuppgifter: webb-url, sociala medier,
// bolagsadress, contact/order-mejl."
//
// 🔑 INGEN BROWSER-RENDERING. Två vanliga `fetch` (startsidan för länken,
// om-sidan för innehållet). Det är medvetet: `/api/capture-site` renderar en
// riktig sida i Cloudflares Browser Rendering, och den kön svarade 503 i morse
// och tog Calles logotyp med sig (`ur-logo-absent-in-calles-session`). Den här
// vägen kan inte drabbas av det, kostar ingenting och tar ~1 s.
//
// MÄTT 2026-09-04 på fem riktiga butiker (specs/plattformstest-2026-09-04.md):
// om-sidan hittas på 8/9, texten läses på 7/9, sociala konton 8/9, adress 5/9,
// mejl 5/9. Tomt är ett giltigt svar överallt — aldrig en gissning.

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0 Safari/537.36 Produlog-store-import/1';
const TAG = /<[^>]+>/g;
const LINK = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
const ABOUT_TEXT = /\b(about\s?us|about|our story|vår historia|om oss|the story|who we are)\b/i;
const ABOUT_PATH = /\/(pages\/)?(about|about-us|our-story|story|om-oss)(\/|$)/i;

// 🔑 BRUSFILTRET ÄR INTE FINPUTSNING — det är skillnaden mellan en
// varumärkesberättelse och ett köpvillkor. MÄTT på goatlane.com: en naiv
// textskörd gav fraktvillkor och åldersgränser ur en dold sidfotslåda, med
// rubrikerna "Shipping" och "Taxes & Duties".
const NOISE = /\b(shipping|delivery|returns?|refunds?|cookies?|privacy|terms|VAT|duties|payment|newsletter|subscribe|credit card|klarna|frakt|retur|villkor|integritet|copyright|all rights reserved)\b/i;
const CODE = /[{};]|function\s|var\s|=>|\|\||self\.__/;
// Rubriker som är knappar och widgetar, inte rubriker. Mätt: asket.com gav
// "Scroll to top", houdinisportswear.com "Din Varukorg 0".
const UI_CHROME = /^(scroll|menu|meny|search|sök|cart|varukorg|basket|bag|close|stäng|filter|sort|login|logga in|account|konto|share|dela|next|prev|previous|back|tillbaka|skip)\b|\bvarukorg\b|\bcart\b/i;

const SOCIAL_PATTERNS = {
  instagram: /https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9_.]+)/i,
  facebook: /https?:\/\/(?:www\.)?facebook\.com\/([A-Za-z0-9_.\-]+)/i,
  tiktok: /https?:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9_.]+)/i,
  youtube: /https?:\/\/(?:www\.)?youtube\.com\/(@[A-Za-z0-9_\-]+|c\/[A-Za-z0-9_\-]+|channel\/[A-Za-z0-9_\-]+)/i,
  linkedin: /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|in)\/([A-Za-z0-9_\-]+)/i,
  pinterest: /https?:\/\/(?:[a-z]{2,3}\.)?pinterest\.[a-z.]+\/([A-Za-z0-9_\-]+)/i,
  twitter: /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/([A-Za-z0-9_]+)/i,
};
// Delningsknappar bär samma domäner som varumärkets egna konton.
const SHARE_JUNK = /^(sharer|share|intent|home|plugins|dialog|hashtag|pin|create)$/i;

const ENTITIES = [
  ['&amp;', '&'], ['&#39;', "'"], ['&#x27;', "'"], ['&rsquo;', '’'], ['&lsquo;', '‘'],
  ['&nbsp;', ' '], ['&quot;', '"'], ['&ndash;', '–'], ['&mdash;', '—'], ['&#x2F;', '/'],
];

const MAX_BYTES = 900_000;
const FETCH_TIMEOUT_MS = 8000;

function deent(s) {
  let t = String(s || '');
  for (const [a, b] of ENTITIES) t = t.split(a).join(b);
  return t.replace(/\s+/g, ' ').trim();
}

async function grab(url, accept = 'text/html,application/xhtml+xml') {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: accept, 'Accept-Language': 'en;q=0.9,sv;q=0.8' },
      redirect: 'follow',
      signal: ctl.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, text: '', finalUrl: url };
    const raw = await res.text();
    return { ok: true, status: res.status, text: raw.slice(0, MAX_BYTES), finalUrl: res.url || url };
  } catch {
    return { ok: false, status: 0, text: '', finalUrl: url };
  } finally {
    clearTimeout(timer);
  }
}

function stripChrome(html) {
  return String(html || '').replace(/<(script|style|noscript|svg|nav|header|footer|form)\b[\s\S]*?<\/\1>/gi, ' ');
}

/** JSON-LD-noder, platta (schema.org är plattformsoberoende — Shopify, Woo,
 *  Centra och Next-sajter skriver alla samma sak). */
function jsonLd(html) {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1].trim());
      for (const node of Array.isArray(parsed) ? parsed : [parsed]) {
        if (node && typeof node === 'object') {
          if (Array.isArray(node['@graph'])) out.push(...node['@graph'].filter((x) => x && typeof x === 'object'));
          else out.push(node);
        }
      }
    } catch { /* ett trasigt block får inte kosta sidan */ }
  }
  return out;
}

/**
 * Adressen till om-sidan.
 *
 * 🔑 VÄLJER PÅ INNEHÅLL, INTE PÅ SÖKVÄGENS DJUP — mätt: asket.com vill ha
 * `/about` framför `/about/the-capsule-wardrobe`, medan stutterheim.com har sin
 * berättelse PÅ en undersida (`/stutterheim-stories/our-production`). En
 * djupregel gynnar den ena och sänker den andra, så båda kandidaterna hämtas
 * och den med mest brödtext vinner (se handler nedan).
 */
function aboutCandidates(html, base) {
  const exact = [];
  const loose = [];
  let m;
  LINK.lastIndex = 0;
  while ((m = LINK.exec(html)) !== null) {
    const href = m[1];
    const label = deent(m[2].replace(TAG, ' '));
    if (!ABOUT_TEXT.test(label) && !ABOUT_PATH.test(href)) continue;
    let full;
    try { full = new URL(href, base).toString().split('#')[0]; } catch { continue; }
    if (!full.startsWith(new URL(base).origin)) continue;
    const path = new URL(full).pathname.replace(/\/$/, '');
    const bucket = /\/(about|about-us|our-story|om-oss)$/i.test(path) ? exact : loose;
    if (!bucket.includes(full)) bucket.push(full);
  }
  return [...exact, ...loose].slice(0, 2);
}

/**
 * Klipper en text till högst `max` tecken vid sista HELA meningen (kort
 * `story-cut-midword-and-contact-all`). MÄTT 2026-11-06: Drakenberg slutade
 * "…capture these moments and ma" = exakt 1200 tecken, och L:a Bruket likaså.
 * Ingen meningsgräns i andra halvan av taket → sista hela ordet + "…".
 * Samma funktion finns i supabase/functions/_shared/storeCrawl.js (två körmiljöer).
 */
export function clipAtSentence(text, max = 1200) {
  const s = String(text || '').trim();
  if (s.length <= max) return s;
  const head = s.slice(0, max + 1);
  let end = -1;
  const re = /[.!?…]["'”’)\]]*(?=\s)/g;
  let m;
  while ((m = re.exec(head)) !== null) end = m.index + m[0].length;
  if (end >= max * 0.5) return s.slice(0, end).trim();
  const sp = s.slice(0, max).lastIndexOf(' ');
  return `${s.slice(0, sp > 0 ? sp : max).replace(/[\s,;:–—-]+$/, '')}…`;
}

/** Varumärkesberättelsen: rubrik + de längsta sammanhängande styckena. */
function extractStory(html) {
  const body = stripChrome(html).replace(/<br\s*\/?>/gi, ' ');
  const chunks = [];
  const re = />([^<>]{120,900})</g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const t = deent(m[1]);
    if (t.length < 120 || CODE.test(t) || NOISE.test(t)) continue;
    if ((t.match(/ /g) || []).length < 15) continue;
    if (!chunks.includes(t)) chunks.push(t);
  }
  if (!chunks.length) return null;

  // 🔑 RUBRIKEN TAS INTILL TEXTEN, INTE FRÅN SIDANS TOPP.
  // MÄTT 2026-09-04: "första h-taggen i body" gav `Scroll to top` (asket.com)
  // och `Din Varukorg 0` (houdinisportswear.com) — och rubriken blir TAGLINE på
  // omslaget, alltså hade butikens motto blivit en knapptext. Rubriken som hör
  // till berättelsen står omedelbart FÖRE den: på goatlane.com är det
  // `<h5>For the Golf Course and Beyond</h5><h6>At Goatlane, we believe…</h6>`.
  // Vi letar därför bakåt från styckets position och tar närmaste h-tagg.
  const firstAt = body.indexOf(chunks[0].slice(0, 40).replace(/&/g, '&amp;'));
  const before = firstAt > 0 ? body.slice(0, firstAt) : body;
  const heads = [];
  const hre = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi;
  let h;
  while ((h = hre.exec(before)) !== null) {
    const t = deent(h[1].replace(TAG, ' '));
    if (t.length < 3 || t.length > 90 || NOISE.test(t) || UI_CHROME.test(t)) continue;
    heads.push(t);
  }
  const text = chunks.slice(0, 3).join('\n\n');
  // Närmast texten = sist i listan över det som stod före den.
  return { heading: heads[heads.length - 1] || '', text: clipAtSentence(text, 1200) };
}

/** Bilder på om-sidan — kandidater till Brand story-bilden. */
function extractImages(html, base) {
  const out = [];
  const seen = new Set();
  const body = stripChrome(html);
  const re = /<img\b[^>]+(?:src|data-src)=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(body)) !== null) {
    let src = m[1].split(' ')[0].replace(/&amp;/g, '&');
    if (/flags?\/|icon|logo|sprite|\.svg|placeholder|_(\d{1,3})x(\d{1,3})?_crop/i.test(src)) continue;
    if (src.startsWith('//')) src = `https:${src}`;
    let full;
    try { full = new URL(src, base).toString(); } catch { continue; }
    const key = full.split('?')[0];
    if (seen.has(key)) continue;
    seen.add(key);
    // 🔑 EN MÄNNISKA I BILDEN går inte att avgöra ur HTML. Filnamnet är den enda
    // gratis signalen — och den räcker förvånansvärt ofta, för butiker döper
    // sina egna bilder. Rankningen är en HINT, aldrig ett filter: en bild utan
    // ledtråd åker med, den hamnar bara sist.
    const human = /(team|founder|portrait|people|story|about|studio|atelier|wearing|model|lifestyle)/i.test(full) ? 1 : 0;
    out.push({ src: full, human });
  }
  return out.sort((a, b) => b.human - a.human).slice(0, 6).map((x) => x.src);
}

// ── Kollektionerna ───────────────────────────────────────────────────────────
//
// Kort `collection-page-from-shop-collection` (Calle 2026-09-11: "Collection
// Page funkade inte förresten på Goatlane.com"). Sidan släcks korrekt när den
// är tom, och en import fyllde den aldrig. Men en Shopify-butik bär sina
// kollektioner med handlarens EGNA beskrivningar på `/collections.json`, och
// startsidans navigation säger vilken hon själv lyfter fram. Mätt på goatlane:
// `/collections/the-contour-collection` länkas 11 gånger, `golf-sneakers` 7.
//
// Servern hämtar och mäter; URVALET bor i klienten (src/lib/siteCollections.js)
// där det är rent och testat. WooCommerce (`wc/store/v1/products/categories`)
// är nästa vändning; en sajt utan kollektionsdata får en tom lista, och då
// förblir Collection-sidan släckt precis som förut.

const COLLECTION_HREF_RE = /href=["'](?:https?:\/\/[^"'/]+)?(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/collections\/([a-z0-9][a-z0-9-]*)(?=["'/?#])/gi;

/** Hur många gånger startsidan länkar varje kollektion — handlarens egen rangordning. */
export function collectionNavCounts(html) {
  const counts = new Map();
  for (const m of String(html || '').matchAll(COLLECTION_HREF_RE)) {
    const handle = m[1].toLowerCase();
    counts.set(handle, (counts.get(handle) || 0) + 1);
  }
  return counts;
}

/**
 * En kollektionsbeskrivning som läsbar text. Mätt på goatlane: Contour-texten
 * börjar med sin egen `<h5>`-rubrik (den vore en upprepning av titeln), och
 * polo-texten skriver "heritage.Engineered" utan mellanslag.
 */
export function collectionDescriptionText(html) {
  let h = String(html || '');
  h = h.replace(/^\s*(?:<meta[^>]*>\s*)*<h[1-6]\b[\s\S]*?<\/h[1-6]>/i, ' ');
  h = h.replace(/<(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return deent(h).replace(/([.!?])(?=[A-ZÅÄÖ])/g, '$1 ').replace(/\s+/g, ' ').trim();
}

/**
 * Shopifys `collections.json` + startsidans länkar → råa kandidater.
 * @returns {{handle:string,title:string,description:string,productsCount:number|null,navCount:number,image:string}[]}
 */
export function shopCollections(json, homeHtml, keep = '') {
  const list = Array.isArray(json?.collections) ? json.collections : [];
  const nav = collectionNavCounts(homeHtml);
  const all = list
    .filter((c) => c && typeof c.handle === 'string' && typeof c.title === 'string')
    .map((c) => ({
      handle: c.handle.toLowerCase(),
      title: deent(c.title),
      description: collectionDescriptionText(c.description || c.body_html || ''),
      productsCount: Number.isFinite(Number(c.products_count)) ? Number(c.products_count) : null,
      navCount: nav.get(c.handle.toLowerCase()) || 0,
      image: typeof c.image?.src === 'string' && /^https?:\/\//i.test(c.image.src) ? c.image.src : '',
    }))
    .sort((a, b) => b.navCount - a.navCount);
  const top = all.slice(0, 40);
  // Kollektionen hon importerade följer alltid med, även om startsidan aldrig
  // länkar den (kort `ingest-collection-url-scope`): klienten väljer den för
  // Collection-sidan, och drakenbergsjolin.com har 111 kollektioner.
  const own = keep && all.find((c) => c.handle === keep);
  return own && !top.includes(own) ? [...top, own] : top;
}

// Kollektionens handtag ur den inklistrade adressen. Samma regel som
// `storeCollectionFromUrl` i supabase/functions/_shared/storeCrawl.js; Pages-
// funktionerna importerar inget utanför functions/, därav kopian.
// Paritetstestet i tests/unit/collectionUrlScope.test.js håller ihop dem.
export function collectionHandleFromPath(pathname) {
  const m = String(pathname || '').match(/^(?:\/[a-z]{2}(?:[-_][a-z]{2})?)?\/collections\/([^/?#]+)/i);
  if (!m) return '';
  let h;
  try { h = decodeURIComponent(m[1]).toLowerCase(); } catch { return ''; }
  return /^[a-z0-9][a-z0-9_-]*$/.test(h) && h !== 'all' ? h : '';
}

async function fetchCollections(origin, homeHtml, keep = '') {
  const res = await grab(`${origin}/collections.json?limit=250`, 'application/json');
  if (!res.ok) return [];
  try { return shopCollections(JSON.parse(res.text), homeHtml, keep); } catch { return []; }
}

// ── E-posten ─────────────────────────────────────────────────────────────────
//
// Kort `profile-email-field`. Mätt 2026-09-11 på goatlane.com: adressen står
// som REN TEXT i sidfoten på varje sida ("begoat@goatlane.com"), inte som
// `mailto:`, och vi svarade `email: ""`. Tre källor läses nu, alla i sidans
// synliga text (skript och stilar bort — där bor Sentry-DSN:er och
// plattformens egna supportadresser):
//   · `mailto:`-länkar
//   · ren text
//   · Cloudflares e-postskydd (`data-cfemail` / `#hex`), som byter ut adressen
//     mot en XOR-kodad sträng på varje CF-proxad sajt
//
// 🔑 SAJTENS EGEN DOMÄN FÖRST. goatlanes /policies/contact-information bär
// `mailto:customercare@net-a-porter.com` (en kopierad policymall). Vi läser
// inte den sidan i dag, men den dag en sida till läses får en främmande
// domän aldrig slå butikens egen. En främmande adress väljs bara när ingen
// egen finns — små märken kör ofta Gmail, och det är deras riktiga adress.
const EMAIL_RE = /([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;
const EMAIL_JUNK = /(sentry|wixpress|example\.(com|org|net)|\.(png|jpe?g|gif|webp|svg|avif)$|^(noreply|no-reply|donotreply)@|@(2x|3x)\b)/i;

/** Cloudflares e-postskydd: första byten är nyckeln, resten XOR:as med den. */
export function decodeCfEmail(hex) {
  const h = String(hex || '');
  if (!/^[0-9a-f]{4,}$/i.test(h) || h.length % 2) return '';
  const key = parseInt(h.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i < h.length; i += 2) out += String.fromCharCode(parseInt(h.slice(i, i + 2), 16) ^ key);
  return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(out) ? out : '';
}

/**
 * Bästa kontaktadressen ur sidornas HTML, eller ''.
 *
 * @param {string[]} htmls  sidorna som lästes (startsida först)
 * @param {string}   base   sajtens origin — avgör vad som är "egen domän"
 */
export function pickEmail(htmls = [], base = '') {
  let host = '';
  try { host = new URL(base).hostname.replace(/^www\./i, '').toLowerCase(); } catch { /* ingen bas → ingen domänrang */ }
  const found = [];
  for (const html of htmls) {
    const raw = String(html || '');
    for (const m of raw.matchAll(/data-cfemail="([0-9a-f]+)"|email-protection#([0-9a-f]+)/gi)) {
      const e = decodeCfEmail(m[1] || m[2]);
      if (e) found.push(e);
    }
    const visible = deent(raw.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
    const hrefs = [...raw.matchAll(/mailto:([^"'?\s>]+)/gi)].map((m) => { try { return decodeURIComponent(m[1]); } catch { return m[1]; } });
    for (const text of [hrefs.join(' '), visible]) {
      for (const m of text.matchAll(EMAIL_RE)) found.push(m[1]);
    }
  }
  const clean = [...new Set(found.map((e) => e.trim().replace(/[.,;:]+$/, '').toLowerCase()))]
    .filter((e) => !EMAIL_JUNK.test(e));
  if (!clean.length) return '';
  const domainOf = (e) => e.split('@')[1] || '';
  const own = (e) => (host && (domainOf(e) === host || domainOf(e).endsWith(`.${host}`) || host.endsWith(`.${domainOf(e)}`)) ? 0 : 1);
  // Calles ordning: "contact/support — eller allra helst någon slags hello
  // eller order email".
  const role = (e) => (/^(hello|hej|hi|order|orders|shop|butik)@/i.test(e) ? 0 : /^(contact|kontakt|support|info|care|customercare|kundtjanst|service)@/i.test(e) ? 1 : 2);
  clean.sort((a, b) => own(a) - own(b) || role(a) - role(b) || a.length - b.length);
  return clean[0];
}

/** Kontaktuppgifter ur båda sidorna: sociala konton, adress, mejl. */
function extractContact(htmls, base) {
  const all = htmls.join('\n');
  const social = {};
  for (const [name, re] of Object.entries(SOCIAL_PATTERNS)) {
    const hit = all.match(re);
    if (hit && !SHARE_JUNK.test(hit[1] || '')) social[name] = hit[0].split('?')[0];
  }

  let address = null;
  let email = '';
  for (const node of jsonLd(all)) {
    const type = String(node['@type'] || '').toLowerCase();
    if (!/organization|localbusiness|store|onlinestore/.test(type)) continue;
    const a = node.address;
    if (!address && a && typeof a === 'object') {
      address = {
        street: String(a.streetAddress || '').trim(),
        postalCode: String(a.postalCode || '').trim(),
        city: String(a.addressLocality || '').trim(),
        country: String(a.addressCountry?.name || a.addressCountry || '').trim(),
      };
      if (!address.street && !address.city) address = null;
    }
    if (!email && node.email) email = String(node.email).replace(/^mailto:/i, '').trim();
    const cps = Array.isArray(node.contactPoint) ? node.contactPoint : (node.contactPoint ? [node.contactPoint] : []);
    for (const c of cps) if (!email && c?.email) email = String(c.email).replace(/^mailto:/i, '').trim();
  }

  if (!email) email = pickEmail(htmls, base);

  let website = '';
  try { website = new URL(base).origin; } catch { /* base är redan validerad */ }
  return { website, social, address, email };
}

export async function onRequestPost({ request }) {
  const cors = {
    'Access-Control-Allow-Origin': request.headers.get('origin') || '*',
    'Content-Type': 'application/json',
  };
  let url = '';
  try {
    const body = await request.json();
    url = String(body?.url || '').trim();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers: cors });
  }
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  let base;
  try {
    base = new URL(url);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') throw new Error('bad');
    // Ingen intern nätverkstrafik — samma regel som capture-site och safeFetch.
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/i.test(base.hostname)) throw new Error('local');
  } catch {
    return new Response(JSON.stringify({ error: 'Only public https addresses can be read.' }), { status: 400, headers: cors });
  }

  const home = await grab(base.origin);
  if (!home.ok) {
    return new Response(JSON.stringify({ error: 'Could not read that address.', status: home.status }), { status: 200, headers: cors });
  }

  // Kollektionerna hämtas parallellt med om-sidorna: egen budget, eget fel.
  const collectionsP = fetchCollections(base.origin, home.text, collectionHandleFromPath(base.pathname)).catch(() => []);
  const candidates = aboutCandidates(home.text, base.origin);
  let best = null;
  let bestUrl = '';
  const pages = [home.text];
  for (const cand of candidates) {
    const page = await grab(cand);
    if (!page.ok) continue;
    pages.push(page.text);
    const story = extractStory(page.text);
    // Mest brödtext vinner — se aboutCandidates: asket och stutterheim drar åt
    // olika håll och bara innehållet kan skilja dem åt.
    if (story && (!best || story.text.length > best.text.length)) { best = story; bestUrl = page.finalUrl; }
  }

  const contact = extractContact(pages, base.origin);
  const images = bestUrl ? extractImages(pages[pages.length - 1], bestUrl) : [];

  return new Response(JSON.stringify({
    aboutUrl: bestUrl || null,
    story: best,          // { heading, text } | null — tomt är ett svar
    images,
    collections: await collectionsP,
    ...contact,
  }), { status: 200, headers: cors });
}

export function onRequestOptions({ request }) {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': request.headers.get('origin') || '*',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });
}
