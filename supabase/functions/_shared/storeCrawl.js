// Rena hjälpare för butiks-importen ("klistra in din butiks-URL").
//
// Samma trick som guards.js: .js så Deno importerar rakt av OCH Node kan testa
// utan Deno-runtime. Ingen fetch här inne — allt som rör nätet bor i
// ingest-store/index.ts. Det här är tolkningen, och den ska gå att bevisa mot
// riktiga fixturer (tests/fixtures/store/) i stället för påhittade.
//
// Tre dörrar, mätta mot riktiga butiker 2026-08-25:
//  1. Shopify `/products.json` — publik, rikast (5 bilder/produkt i full
//     upplösning), men botskydd (403) förekommer och den går att stänga av.
//  2. WooCommerce Store API — publik, ingen auth.
//  3. UNIVERSELL: sitemap → produktsidor → JSON-LD `Product`. Fungerar på
//     Centra (svenska premium-brands), Shopify, Woo, det mesta med SEO.

import { isSafeFeedURL } from './guards.js';

/** Klipp vid sista hela meningen inom `max` (tvilling i functions/api/site-story.js). */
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

/**
 * Butikens origin ur vad användaren klistrade in — "minbutik.se",
 * "https://minbutik.se/collections/all", vad som helst. Null om adressen inte
 * får hämtas (samma SSRF-grind som feeden: https, inget inåtpekande).
 */
export function storeOriginFromUrl(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  // 🔑 ANNAT SCHEMA ÄN http(s) MÅSTE NEKAS, inte kompletteras. Fångat av ett
  // eget test 2026-08-25: `file:///etc/passwd` matchade inte /^https?:\/\//,
  // fick `https://` påklistrat framför, och `new URL` läste då värdnamnet som
  // "file" — ett namn som passerar SSRF-grinden eftersom det varken är
  // localhost, .internal eller en IP. Vilket schema som helst kunde alltså
  // manglas till en hämtbar adress. Villkoret nedan är därför skrivet som
  // "har den ett schema som inte är vårt → nej", inte "saknar den vårt schema
  // → lägg på det".
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:\/\//i.test(s)) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { return null; }
  // http uppgraderas: ingen butik 2026 saknar https, och grinden kräver det.
  u.protocol = 'https:';
  const origin = u.origin;
  return isSafeFeedURL(`${origin}/`) ? origin : null;
}

/**
 * Shopifys butiks-metadata. Ger `currency` och `name` — och valutan är inte
 * en detalj: `products.json` lämnar priset som "140.00" UTAN valuta, så en
 * amerikansk butik renderades som "140 kr" i katalogen (mätt på allbirds.com
 * 2026-08-25). Fel valutasymbol i en mockup är precis den sortens miss som får
 * en handlare att sluta lita på resten.
 */
export const shopifyMetaUrl = (origin) => `${origin}/meta.json`;

/** `&currency=SEK` / `?currency=SEK` när en giltig valutakod ges, annars ''. */
const currencyParam = (currency, sep) => (/^[A-Z]{3}$/.test(String(currency || '')) ? `${sep}currency=${currency}` : '');

/** Shopifys kundvagn svarar med den valuta butiken just nu VISAR priserna i. */
export const shopifyCartUrl = (origin, currency = '') => `${origin}/cart.js${currencyParam(currency, '?')}`;

/**
 * Shopify Markets väljer marknad (och därmed prisvaluta) efter besökarens land,
 * och cookien `localization=<land>` vinner över IP:n (mätt 2026-11-05 på
 * bjorkandberries.com: utan cookie från Sverige 500/400/300 SEK, med
 * `localization=DE` 55/45/35 och cart.js = EUR). Vår edge-funktion står i EU,
 * så en svensk butik gav euro som märktes kronor ur meta.json.
 */
export function shopifyLocalizationCookie(country) {
  const c = String(country || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? `localization=${c}` : '';
}

/**
 * Språken en butikssida säger att den finns på (`<link rel="alternate" hreflang="..">`),
 * utan `x-default`, gemener, unika. Mäter hur många butiker ett marknadsval ens gäller
 * (dom 2026-12-09 på kortet `felvakt-loggen`, punkt 5c).
 */
export function hreflangLangs(html) {
  const out = new Set();
  const re = /<link\b[^>]*\bhreflang\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    // Språket, inte språk+land: Shopify listar en rad per land (sv-SE, de-AT, de-CH …);
    // tonnfurniture.com gav 160 rader för 5 språk.
    const v = m[1].trim().toLowerCase().split(/[-_]/)[0];
    if (v && v !== 'x') out.add(v);
  }
  return [...out];
}

/** Sidans språk ur `<html lang="..">`, gemener och bara språkdelen ("de-DE" → "de"), eller ''. */
export function pageLang(html) {
  const m = /<html\b[^>]*\blang\s*=\s*["']([a-zA-Z]{2,3})(?:[-_][a-zA-Z]+)?["']/i.exec(String(html || ''));
  return m ? m[1].toLowerCase() : '';
}

/**
 * Skickade butiken oss till en ANNAN marknad än den adress vi bad om?
 * 🔑 Mätt 2026-12-09 på tonnfurniture.com: vår server står i EU, och butiken skickade
 * varje produktsida till de.tonnfurniture.com. Katalogen blev tysk fast adressen var den
 * svenska. Två former: annan värd (de.butik.com) eller en språkmapp som inte fanns i den
 * begärda adressen (butik.com/de/...). Svar: sidans språk (eller 'other'), annars ''.
 */
export function marketRedirect(requestedUrl, finalUrl, html) {
  let a; let b;
  try { a = new URL(requestedUrl); b = new URL(finalUrl || requestedUrl); } catch { return ''; }
  const seg = (u) => (/^\/([a-z]{2}(?:-[a-z]{2})?)(?:\/|$)/i.exec(u.pathname) || [])[1]?.toLowerCase() || '';
  const hostMoved = a.host.replace(/^www\./, '') !== b.host.replace(/^www\./, '');
  const folderAdded = !seg(a) && !!seg(b);
  if (!hostMoved && !folderAdded) return '';
  return pageLang(html) || seg(b) || 'other';
}

/** Valutakoden i ett cart.js-svar, eller ''. */
export function cartCurrency(text) {
  try {
    const c = JSON.parse(text)?.currency;
    return typeof c === 'string' && /^[A-Z]{3}$/.test(c) ? c : '';
  } catch {
    return '';
  }
}

/**
 * VAD hon klistrade in, tolkat EN gång för alla dörrar (kort
 * `ingest-pasted-path-all-doors`, Calle 2026-11-05: "så vi inte skräddarsyr
 * hela produkten efter Björks URL").
 *
 * Fram till i dag lydde Shopify-dörren `/collections/<h>` och golvet varje
 * undersida, medan Woo- och sitemap-dörren bara läste origin. En regel som en
 * dörr följer och tre inte gör är en bugg som väntar på första Woo-butiken.
 *
 *   root        startsidan, ett språkprefix, `/collections/all`, `/shop`
 *   collection  Shopify `/collections/<h>` (även `/collections/<h>/products/x`)
 *   category    WooCommerce `/product-category/[…/]<slug>`
 *   product     en enskild produktsida (`/products/x`, `/product/x`, `/p/x`):
 *               hon menar butiken, inte EN produkt
 *   page        allt annat (`/women/shoes`, `/c/lampor`): sidans egna produkter
 *
 * Språkprefix (`/sv/`, `/en-us/`) tas bort ur handtaget: `/sv/collections/x/
 * products.json` svarar 404, `/collections/x/products.json` svarar.
 *
 * @returns {{ kind: string, handle: string, path: string }}
 */
export function storeScopeFromUrl(raw) {
  const root = { kind: 'root', handle: '', path: '/' };
  let s = String(raw || '').trim();
  if (!s) return root;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let path;
  let rawPath;
  try { rawPath = new URL(s).pathname; } catch { return root; }
  try { path = decodeURIComponent(rawPath); } catch { return root; }
  path = path.toLowerCase().replace(/\/+$/, '') || '/';
  const bare = path.replace(/^\/[a-z]{2}(?:[-_][a-z]{2})?(?=\/|$)/, '') || '/';
  const okHandle = (h) => /^[a-z0-9][a-z0-9_-]*$/.test(h);

  if (bare === '/' || /^\/(shop|store|butik|products|collections|collections\/all|shop\/all|all)$/.test(bare)) return root;
  let m = bare.match(/^\/collections\/([^/]+)/);
  if (m) return m[1] === 'all' || !okHandle(m[1]) ? root : { kind: 'collection', handle: m[1], path: bare };
  m = bare.match(/^\/product-category\/(?:[^/]+\/)*([^/]+)$/);
  if (m) return okHandle(m[1]) ? { kind: 'category', handle: m[1], path: bare } : root;
  if (/^\/(products?|p|produkt|produkter)\/[^/]+$/.test(bare)) return { kind: 'product', handle: '', path: bare };
  // Sidan hämtas som den skrevs: sökvägar kan vara skiftlägeskänsliga.
  return { kind: 'page', handle: '', path: rawPath.replace(/\/+$/, '') || '/' };
}

/** Shopify-kollektionens handtag, eller '' (bakåtkompatibel med 11-05:s första version). */
export function storeCollectionFromUrl(raw) {
  const sc = storeScopeFromUrl(raw);
  return sc.kind === 'collection' ? sc.handle : '';
}

export const shopifyProductsUrl = (origin, limit = 50, collection = '', currency = '') => (collection
  ? `${origin}/collections/${encodeURIComponent(collection)}/products.json?limit=${limit}`
  : `${origin}/products.json?limit=${limit}`) + currencyParam(currency, '&');
export const wooStoreProductsUrl = (origin, limit = 50, categoryId = 0) => (categoryId
  ? `${origin}/wp-json/wc/store/v1/products?per_page=${limit}&category=${encodeURIComponent(categoryId)}`
  : `${origin}/wp-json/wc/store/v1/products?per_page=${limit}`);
export const wooCategoriesUrl = (origin) => `${origin}/wp-json/wc/store/v1/products/categories?per_page=100`;

/** Woo-kategorins id för en slug ur Store API:ts kategorilista, eller 0. */
export function wooCategoryId(json, slug) {
  if (!Array.isArray(json) || !slug) return 0;
  const hit = json.find((c) => c && String(c.slug || '').toLowerCase() === slug);
  return hit && Number.isFinite(Number(hit.id)) ? Number(hit.id) : 0;
}

/** Ser JSON:en ut som Shopifys products.json? */
export function looksLikeShopifyPayload(json) {
  return !!json && Array.isArray(json.products) && json.products.length > 0
    && typeof json.products[0]?.title === 'string' && Array.isArray(json.products[0]?.variants);
}

/** Ser JSON:en ut som WooCommerce Store API:s produktlista? */
export function looksLikeWooPayload(json) {
  return Array.isArray(json) && json.length > 0
    && typeof json[0]?.name === 'string' && !!json[0]?.prices && 'permalink' in json[0];
}

// ── Sitemap ────────────────────────────────────────────────────────────────

const locRe = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;

/**
 * Alla <loc> ur en sitemap, med flagga för om det var ett INDEX (pekar på
 * fler sitemaps) eller en URL-lista. Avsiktligt regex, inte XML-parser: samma
 * skäl som feedparsern — maskingenererat, platt, och ingen DOM i Deno.
 */
export function parseSitemap(xml) {
  const text = String(xml || '');
  const urls = [];
  let m;
  while ((m = locRe.exec(text)) !== null) urls.push(m[1].trim());
  const isIndex = /<sitemapindex\b/i.test(text);
  return { isIndex, urls };
}

/**
 * Ur ett sitemap-index: vilka under-sitemaps är värda att hämta?
 * De som heter något med "product" vinner; finns inga sådana tas de första.
 * Aldrig fler än `max` — varje under-sitemap är en hämtning till.
 */
export function pickProductSitemaps(urls, max = 3) {
  // Ordet "sitemap" tas bort före testet: "item" står inne i s-ITEM-ap, så varje
  // sitemap-*.xml räknades som produktsitemap (hay.com 2026-12-10).
  const productish = urls.filter((u) => /product|produkt|catalog|shop|item/i.test((u.split('/').pop() || u).replace(/sitemap/gi, '')));
  const chosen = productish.length ? productish : urls;
  return dedupeLocales(chosen).slice(0, max);
}

// Språk-/marknadsprefix som "/en-AE/", "/sv/", "/de-de/". Nudie Jeans sitemap
// listar samma produkt i ~30 marknader; utan det här hade alla 24 platser gått
// åt till Ada Workwear Jacket i 24 valutor.
const localePrefixRe = /^\/[a-z]{2}(?:[-_][a-z]{2})?(?=\/)/i;

function pathKey(u) {
  try {
    const p = new URL(u).pathname.replace(/\/+$/, '');
    return p.replace(localePrefixRe, '') || '/';
  } catch { return u; }
}

/**
 * Behåll EN URL per produkt när samma sida finns i flera språkversioner.
 * Den utan språkprefix vinner (det är oftast standardmarknaden), annars den
 * första som sågs.
 */
export function dedupeLocales(urls) {
  const byKey = new Map();
  for (const u of urls) {
    const key = pathKey(u);
    const hasLocale = localePrefixRe.test((() => { try { return new URL(u).pathname; } catch { return ''; } })());
    const prev = byKey.get(key);
    if (!prev || (prev.hasLocale && !hasLocale)) byKey.set(key, { u, hasLocale });
  }
  return [...byKey.values()].map((v) => v.u);
}

/**
 * Sitemap-adresser som butiken SJÄLV pekar ut i robots.txt.
 *
 * 🔑 Mätt 2026-08-25: tekla.com har ingen /sitemap.xml alls (404) men
 * deklarerar `Sitemap: https://www.tekla.com/assets/sitemap.xml` i robots.txt.
 * Att bara gissa på standardsökvägarna missade alltså butiker som gör helt
 * rätt — robots.txt ÄR den standardiserade vägen att hitta en sitemap, och
 * gissningarna är fallbacken, inte tvärtom.
 */
export function sitemapsFromRobots(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^\s*sitemap\s*:\s*(\S+)/i);
    if (m && /^https?:\/\//i.test(m[1])) out.push(m[1].trim());
  }
  return out.slice(0, 5);
}

const productPathRe = /\/(products?|produkt(?:er)?|p|item|shop|artikel)\/[^/]+/i;

/**
 * Sista utvägen när butiken saknar sitemap: skörda produktlänkar ur en sidas
 * HTML. Små butiker — Produlogs ICP — länkar ofta hela sortimentet direkt på
 * startsidan eller en /collections/all-sida.
 */
export function productLinksFromHtml(html, origin) {
  const out = [];
  const re = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    let href = m[1].trim();
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue;
    let abs;
    try { abs = new URL(href, `${origin}/`).toString(); } catch { continue; }
    // Bara butikens egen domän — en länk till Instagram är ingen produkt.
    if (!abs.startsWith(`${origin}/`)) continue;
    if (productPathRe.test(abs)) out.push(abs.split('?')[0]);
  }
  return [...new Set(out)];
}

/**
 * Sidor som ALDRIG är en produkt, hur butiken än är byggd.
 *
 * 🔑 MÄTT, INTE PÅHITTAT (kortet `ingest-learn-product-path`, 2026-09-04).
 * Fem butiker gav noll produkter trots att de HITTADE sidor. Vad de öppnade:
 *   stutterheim.com → `/site-status` (× 12 språkvarianter, först i sitemapen)
 *   asket.com       → `/en-se/journal/products/the-story-of-the-hoodie`
 *   ourlegacy.com   → `/work-shop-cp-company-magazine`
 * Stutterheims sitemap inleds med 12 statussidor + 12 `stutterheim-stories`
 * innan den första produkten (`/puddle-walkers-socksss`) — och de 24 första var
 * precis vad vi tog. Listan här är alltså tre mätta träffar, inte en aning om
 * hur butiker brukar se ut.
 *
 * Asket-fallet är skälet till att filtret måste gälla ÄVEN de URL:er som
 * matchar `productPathRe`: en journalartikel med `/products/` i sökvägen ser ut
 * som en produkt för mönstret, men är en text om en produkt.
 */
const nonProductPathRe = /\/(blogs?|journal|stories|story|news|press|magazine|lookbooks?|editorial|pages?|policies|account|cart|checkout|search|customer|login|register|gift-?cards?|faq|contact|site-status|stores?-?locator|sitemap)(\/|$|\?)/i;

/**
 * Ur en URL-lista: de som ser ut som PRODUKTSIDOR, utan språkdubbletter, max N.
 *
 * Tre lager, i ordning: stryk det som aldrig är en produkt · behåll det som
 * matchar produktmönstret · och först om INGET matchar, ta de kvarvarande
 * (butiker som lägger produkterna på roten, som stutterheim). Sista utvägen är
 * fortfarande hela listan — hellre några fel sidor (som ger 0 Product-block och
 * ignoreras) än inga sidor alls.
 */
export function pickProductUrls(urls, max = 24) {
  const candidates = urls.filter((u) => /^https:\/\//i.test(u));
  const clean = candidates.filter((u) => !nonProductPathRe.test(u));
  const productish = clean.filter((u) => productPathRe.test(u));
  const chosen = dedupeLocales(productish.length ? productish : (clean.length ? clean : candidates));
  // `matched` säger om urvalet VET eller GISSAR. Falskt = ingen URL bar
  // produktmönstret, och då är listan bara "allt som inte är uppenbart fel" —
  // det läget ska stickprovet nedan rädda, inte 24 blinda hämtningar.
  return { urls: chosen.slice(0, max), total: chosen.length, matched: productish.length > 0 };
}

/**
 * Första MENINGSFULLA sökvägssegmentet — språkprefix hoppas över, för
 * `/en-se/mens/…` och `/mens/…` är samma butiksavdelning.
 */
export function pathGroupOf(url) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    if (!parts.length) return '(rot)';
    const first = parts[0];
    if (/^[a-z]{2}(-[a-z]{2})?$/i.test(first) && parts.length > 1) return parts[1];
    return first;
  } catch { return '(rot)'; }
}

/**
 * Gruppera kandidaterna på avdelning, största först.
 *
 * 🔑 STORLEK ÄR INTE SANNING — mätt 2026-09-04. Hos asket.com är `/journal/`
 * den STÖRSTA gruppen (71 sidor) medan produkterna ligger i `/mens/` (38) och
 * `/womens/` (18). Frekvens pekar alltså åt fel håll. Grupperna är därför bara
 * ett sätt att SPRIDA stickprovet — vilken grupp som bär produkter avgörs av
 * att en sida faktiskt bär en Product-nod, aldrig av hur många sidor den har.
 */
export function groupCandidatesByPath(urls) {
  const groups = new Map();
  for (const u of urls) {
    const key = pathGroupOf(u);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(u);
  }
  return [...groups.entries()]
    .map(([key, list]) => ({ key, urls: list }))
    .sort((a, b) => b.urls.length - a.urls.length);
}

/**
 * Adresser att prova per avdelning, max `maxGroups` avdelningar och `perGroup`
 * stycken i varje. Tagna ur MITTEN och spridda: de första i en sitemap är
 * påfallande ofta avdelningens egen landningssida, inte en produkt.
 *
 * 🔑 TVÅ PROV, INTE ETT — mätt i PROD 2026-09-04. Med ett enda prov per
 * avdelning underkändes hela avdelningen så fort just den adressen var en
 * 404 eller en kategorisida: `stutterheim.com/women/raincoats` svarar 404
 * medan `/en-se/products/stockholm-lightweight-black` bär en komplett
 * Product-nod. Ett prov gjorde alltså utfallet till ett lotteri — och prod och
 * en svensk hemmaanslutning fick DEMONSTRERAT olika svar ur samma sitemap
 * (lokalt `learned:women+accessories+men`, i prod `learn:none`).
 * Ett andra prov kostar en hämtning per avdelning och tar bort lotteriet.
 */
export function sampleUrlsPerGroup(groups, maxGroups = 5, perGroup = 2) {
  const out = [];
  for (const g of groups.slice(0, maxGroups)) {
    const n = g.urls.length;
    const picks = new Set();
    for (let i = 1; i <= perGroup; i++) {
      // Jämnt spridda punkter: 1/3 och 2/3 in i listan vid perGroup = 2.
      picks.add(g.urls[Math.min(n - 1, Math.floor((n * i) / (perGroup + 1)))]);
    }
    for (const url of picks) out.push({ key: g.key, url });
  }
  return out;
}

/**
 * Behåll bara de avdelningar vars stickprov bar en produkt.
 * Tomt `keys` → anroparen faller tillbaka på sitt tidigare urval; en tom
 * filtrering får aldrig bli noll produkter när gissningen hade gett några.
 */
export function keepGroups(urls, keys) {
  const set = new Set(keys);
  if (!set.size) return urls;
  return urls.filter((u) => set.has(pathGroupOf(u)));
}

// ── JSON-LD ────────────────────────────────────────────────────────────────

const ldBlockRe = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

function isProductType(t) {
  const types = Array.isArray(t) ? t : [t];
  return types.some((x) => typeof x === 'string' && /^(Product|ProductGroup|IndividualProduct|ProductModel)$/.test(x));
}

function collectProducts(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((n) => collectProducts(n, out)); return; }
  if (isProductType(node['@type'])) { out.push(node); return; }
  if (Array.isArray(node['@graph'])) collectProducts(node['@graph'], out);
  // Vissa sajter lindar produkten i en WebPage/ItemPage med mainEntity.
  if (node.mainEntity) collectProducts(node.mainEntity, out);
}

/**
 * Alla JSON-LD-noder av typen Product på en sida. Tolerant: ett block som inte
 * går att parsa hoppas över, sidan i övrigt läses ändå. Ett fel block får inte
 * kosta hela produkten.
 */
export function extractJsonLdProducts(html) {
  const out = [];
  const text = String(html || '');
  let m;
  while ((m = ldBlockRe.exec(text)) !== null) {
    let parsed;
    try { parsed = JSON.parse(m[1].trim()); } catch { continue; }
    collectProducts(parsed, out);
  }
  return out;
}

// ── Sidans egna reserver ───────────────────────────────────────────────────

const metaRe = (prop) =>
  new RegExp(`<meta[^>]*(?:property|name)\\s*=\\s*["']${prop}["'][^>]*content\\s*=\\s*["']([^"']*)["']`, 'i');
// content före property förekommer lika ofta — samma tagg, omvänd ordning.
const metaReRev = (prop) =>
  new RegExp(`<meta[^>]*content\\s*=\\s*["']([^"']*)["'][^>]*(?:property|name)\\s*=\\s*["']${prop}["']`, 'i');

const firstMeta = (html, prop) =>
  (html.match(metaRe(prop)) || html.match(metaReRev(prop)) || [])[1] || '';

/**
 * Vad sidan SJÄLV säger om produkten, utanför JSON-LD:n.
 *
 * 🔑 MÄTT PÅ byredo.com 2026-08-26 (Magento 2): 13 av 14 parfymsidor lägger
 * produkten i en `ProductGroup` vars gruppnod saknar BÅDE bild och pris —
 * allt ligger i `hasVariant`. På exakt de sidorna bär `og:image` den riktiga
 * produktbilden. En sida som gör rätt enligt Open Graph men magert enligt
 * schema.org ska inte bli ett tomt kort.
 *
 * Ren och testbar: ingen fetch, bara tolkning av HTML vi redan hämtat.
 */
export function pageFallbacks(html) {
  const text = String(html || '');
  const h1m = text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return {
    ogImage: firstMeta(text, 'og:image'),
    ogTitle: firstMeta(text, 'og:title'),
    h1: h1m ? h1m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '',
  };
}

/**
 * Vilken butiksmotor drev sidan? Enbart för tolkningspanelen ("Vi läste av en
 * Magento-butik") och telemetrin.
 *
 * 🔑 Detta är MEDVETET ett eget fält, inte `platform`. `platform` styr vilken
 * normaliserare storeItemsToRecords väljer (shopify/woocommerce/jsonld); att
 * skriva 'magento' där hade tyst fallit till jsonld-grenen i dag och blivit en
 * krasch den dag grenen blir en uppslagning. Motorn är en ETIKETT, dörren är
 * en KODVÄG — de får inte dela fält.
 */
export function detectStoreEngine(html, headers) {
  const text = String(html || '');
  const h = headers || null;
  const hdr = (n) => {
    try { return (h && typeof h.get === 'function' ? h.get(n) : '') || ''; } catch { return ''; }
  };
  if (hdr('x-magento-cache-debug') || hdr('x-magento-tags')) return 'magento';
  // Klassisk Magento-front: moduler, versionerade statiska filer, requirejs.
  if (/Magento_[A-Za-z]+|\/static\/version\d+\/frontend\/|["'/]mage\/[a-z]/.test(text)) return 'magento';
  // 🔑 HEADLESS MAGENTO. Mätt på byredo.com 2026-08-26: fronten är Next.js och
  // sidan bär NOLL av markörerna ovan — noll "Magento", noll /static/version.
  // Det enda som avslöjar backenden är MEDIA-sökvägen, som Magento 2 alltid
  // formar likadant: /media/catalog/product/cache/<hash>/<a>/<b>/fil.jpg.
  // (Och en varning: en enkel sökning på "mage/" träffar "i·mage/" — den
  // gav 19 falska träffar innan regexen ovan krävde tecknet före.)
  if (/\/media\/catalog\/product\//.test(text)) return 'magento';
  if (/cdn\.shopify\.com|Shopify\.theme|shopify-features/.test(text)) return 'shopify';
  if (/wp-content\/plugins\/woocommerce|woocommerce-page|wc-block/.test(text)) return 'woocommerce';
  if (/centra\.com|centra-checkout|__CENTRA/.test(text)) return 'centra';
  return '';
}

// ── Billiga läsare: og-produkt och inbäddat sidtillstånd ───────────────────
//
// Kort `ingest-cheap-readers` (specs/universell-butiksdorr-2026-11-03.md §4,
// steg 2b och 2c). Båda läser HTML vi redan hämtat: noll extra hämtningar,
// ingen webbläsare. De levererar i JSON-LD-form ({name, image[], offers}) så
// klientens normaliserare (`jsonLdRecord` i storeProducts.js) läser dem utan
// en ny gren: en ny källa, inte en ny datamodell.

const decodeEntities = (s) => String(s || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();

/**
 * En sida som säger "jag är en produkt" i Open Graph men saknar JSON-LD.
 * Krav: `og:type=product` (eller product.group/.item) ELLER `product:price:amount`, plus en titel och
 * minst bild eller pris. Annars null: og:title ensam är varje sidas rubrik.
 */
export function ogProductFromHtml(html) {
  const text = String(html || '');
  const type = firstMeta(text, 'og:type').toLowerCase();
  const price = firstMeta(text, 'product:price:amount') || firstMeta(text, 'og:price:amount');
  // OG:s undertyper räknas (product.group, product.item): hay.com 2026-12-09 säger
  // product.group på varje produktsida och har varken JSON-LD eller pris.
  const isProduct = /^(?:og:)?product(?:\.[a-z_]+)?$/.test(type);
  if (!isProduct && !price) return null;
  const name = decodeEntities(firstMeta(text, 'og:title'));
  const image = firstMeta(text, 'og:image');
  if (!name || (!image && !price)) return null;
  const currency = firstMeta(text, 'product:price:currency') || firstMeta(text, 'og:price:currency');
  const out = { '@type': 'Product', name, image: image ? [image] : [] };
  const desc = decodeEntities(firstMeta(text, 'og:description'));
  if (desc) out.description = desc;
  if (price) out.offers = { price: String(price).replace(',', '.'), priceCurrency: currency || '' };
  return out;
}


// Skript som bär sidans tillstånd som JSON. __NEXT_DATA__ (Next.js) är
// vanligast; generiska `type="application/json"`-block bär Nuxt 3, Remix,
// Shopify-sektioner och många egna storefronts. `window.X = {…}` provas också
// men bara när det som följer går att parsa som JSON (Nuxt 2 är en funktion
// och går inte; det är priset för att aldrig köra butikens JavaScript).
const jsonScriptRe = /<script\b[^>]*type\s*=\s*["']application\/(?:ld\+)?json["'][^>]*>([\s\S]*?)<\/script>/gi;
const nextDataRe = /<script\b[^>]*id\s*=\s*["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i;
const windowStateRe = /window\.(?:__INITIAL_STATE__|__PRELOADED_STATE__|__APOLLO_STATE__|__STATE__|__INITIAL_DATA__)\s*=\s*/g;

/**
 * Ett JSON-värde som börjar vid `i`: objekt/lista avgränsas med en
 * strängmedveten klammerräkning (fler satser kan följa i samma skript), en
 * strängliteral avkodas och parsas EN gång till. Mätt på asket.com 2026-11-03:
 * `window.__INITIAL_STATE__="{\"application\":…}"` är JSON i en JSON-sträng.
 */
function readJsonValueAt(text, i) {
  let j = i;
  if (text.startsWith('JSON.parse(', j)) j += 'JSON.parse('.length;
  const open = text[j];
  if (open === '"' || open === "'") {
    let k = j + 1;
    for (; k < text.length; k++) {
      if (text[k] === '\\') { k++; continue; }
      if (text[k] === open) break;
    }
    const literal = text.slice(j, k + 1);
    try {
      const inner = open === '"' ? JSON.parse(literal) : JSON.parse(`"${literal.slice(1, -1).replace(/"/g, '\\"')}"`);
      return typeof inner === 'string' ? JSON.parse(inner) : inner;
    } catch { return null; }
  }
  if (open !== '{' && open !== '[') return null;
  let depth = 0;
  let inStr = false;
  for (let k = j; k < text.length; k++) {
    const c = text[k];
    if (inStr) {
      if (c === '\\') k++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) { try { return JSON.parse(text.slice(j, k + 1)); } catch { return null; } }
    }
  }
  return null;
}

const NAME_KEYS = ['name', 'title', 'productName', 'displayName'];
const PRICE_KEYS = ['price', 'priceAsNumber', 'salePrice', 'finalPrice', 'amount', 'priceRaw', 'currentPrice', 'prices', 'priceRange'];
const IMAGE_KEYS = ['media', 'images', 'image', 'imageUrl', 'thumbnail', 'featuredImage', 'primaryImage', 'mainImage', 'gallery', 'pictures', 'assets'];
const URL_KEYS = ['url', 'href', 'uri', 'slug', 'handle', 'path'];
const CATEGORY_KEYS = ['category', 'categoryName', 'categories', 'productType', 'type'];
const IMG_URL_RE = /^(https?:)?\/\/[^\s"'<>]+?(\.(jpe?g|png|webp|avif)(\?|$)|\/images?\/|\/image\/|\/media\/|imgix|cloudinary|centracdn|shopify\/files|sanity\.io\/images)/i;
const CURRENCY_RE = /\b(SEK|EUR|USD|GBP|NOK|DKK|CHF|AUD|CAD|JPY)\b|(kr|€|\$|£)/i;
const CURRENCY_SYMBOLS = { kr: 'SEK', '€': 'EUR', $: 'USD', '£': 'GBP' };

const firstKey = (o, keys) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return undefined; };

/** Första bild-URL:en i ett värde (sträng, lista eller objekt), max djup 4. */
function findImageUrls(v, depth = 0, out = []) {
  if (out.length >= 6 || depth > 4 || v == null) return out;
  if (typeof v === 'string') {
    const s = v.trim();
    if (IMG_URL_RE.test(s)) out.push(s.startsWith('//') ? `https:${s}` : s);
    return out;
  }
  if (Array.isArray(v)) { for (const x of v.slice(0, 12)) findImageUrls(x, depth + 1, out); return out; }
  if (typeof v === 'object') {
    // De nycklar som brukar bära den STORA bilden först.
    const order = ['full', 'standard', 'large', 'original', 'src', 'url', 'href', 'source', 'sources', 'uri'];
    for (const k of order) if (k in v) findImageUrls(v[k], depth + 1, out);
    if (!out.length) for (const x of Object.values(v).slice(0, 12)) findImageUrls(x, depth + 1, out);
  }
  return out;
}

/** Pris + valuta ur ett värde: 190, "190.00 EUR", "2 000,00 kr", {amount, currencyCode}. */
function readPrice(v, depth = 0) {
  if (v == null || depth > 3) return null;
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return { price: String(v) };
  if (typeof v === 'string') {
    const cur = (v.match(CURRENCY_RE) || []);
    const num = v.replace(/[\s\u00a0]/g, '').match(/\d+(?:[.,]\d{1,2})?(?=\D*$)|\d+(?:[.,]\d+)*/);
    if (!num) return null;
    let n = num[0];
    // "2000,00" och "2.000,00" → punkt som decimal; "2,000.00" → ta bort tusental.
    if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, '').replace(',', '.');
    else n = n.replace(/,/g, '');
    if (!(Number(n) > 0)) return null;
    const currency = cur[1] ? cur[1].toUpperCase() : (cur[2] ? CURRENCY_SYMBOLS[cur[2].toLowerCase()] || CURRENCY_SYMBOLS[cur[2]] : '');
    return { price: n, currency: currency || '' };
  }
  if (typeof v === 'object') {
    if (Array.isArray(v)) return readPrice(v[0], depth + 1);
    const direct = firstKey(v, ['priceAsNumber', 'amount', 'value', 'price', 'formattedValue', 'formatted', 'minVariantPrice', 'min']);
    const got = readPrice(direct, depth + 1);
    const code = firstKey(v, ['currencyCode', 'currency', 'priceCurrency']);
    if (got && typeof code === 'string' && /^[A-Z]{3}$/.test(code)) got.currency = code;
    if (got) return got;
    // Centra: `prices: { "3": {...}, "6": {...} }` — ta första marknaden.
    const first = Object.values(v).find((x) => x && typeof x === 'object');
    return first ? readPrice(first, depth + 1) : null;
  }
  return null;
}

/**
 * Kategorin som en sökväg "Men > Denim" — samma form som Shopifys
 * product_type, så `splitProductType` delar den i nivåer. Centra bär trädet
 * nästlat (`categories[].categories[]`) med `primary: true` på rätt gren.
 */
function categoryPath(cat, depth = 0) {
  if (depth > 4 || cat == null) return '';
  if (typeof cat === 'string') return cat;
  if (Array.isArray(cat)) {
    if (!cat.length) return '';
    if (typeof cat[0] === 'string') return cat[0];
    const primary = cat.find((c) => c && (c.primary || (Array.isArray(c.categories) && c.categories.some((x) => x?.primary))));
    return categoryPath(primary || cat[0], depth + 1);
  }
  if (typeof cat === 'object') {
    const name = typeof cat.name === 'string' ? cat.name : '';
    const child = Array.isArray(cat.categories) && cat.categories.length ? categoryPath(cat.categories, depth + 1) : '';
    return [name, child].filter(Boolean).join(' > ');
  }
  return '';
}

/** Ett objekt ur tillståndet → en produkt i JSON-LD-form, eller null. */
function embeddedProduct(o, baseUrl) {
  const rawName = firstKey(o, NAME_KEYS);
  if (typeof rawName !== 'string') return null;
  const name = decodeEntities(rawName.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
  if (name.length < 2 || name.length > 160) return null;
  const images = findImageUrls(firstKey(o, IMAGE_KEYS));
  if (!images.length) return null;
  let priced = null;
  for (const k of PRICE_KEYS) { if (o[k] != null) { priced = readPrice(o[k]); if (priced) break; } }
  // 🔑 Namn + bild räcker INTE: en kategoriruta ("Outerwear" + bild) och
  // sidans SEO-block (titel + bild + slug) har båda. Mätt på ourlegacy.com
  // 2026-11-03: utan priskravet blev SEO-blocket "STÜSSY CRESCENT DOWN WORKS"
  // en produkt. I tillståndet bär en riktig produkt nästan alltid sitt pris.
  if (!priced) return null;

  const out = { '@type': 'Product', name, image: [...new Set(images)] };
  if (priced) {
    const code = firstKey(o, ['currency', 'currencyCode', 'priceCurrency']);
    out.offers = { price: priced.price, priceCurrency: priced.currency || (typeof code === 'string' && /^[A-Z]{3}$/.test(code) ? code : '') };
  }
  const variant = typeof o.variantName === 'string' ? o.variantName.trim() : '';
  if (variant && !name.toLowerCase().includes(variant.toLowerCase())) out.color = variant;
  const sku = firstKey(o, ['sku', 'productSku', 'productNumber', 'articleNumber']);
  if (typeof sku === 'string' || typeof sku === 'number') out.sku = String(sku);
  const desc = firstKey(o, ['description', 'shortDescription', 'excerpt', 'metaDescription']);
  if (typeof desc === 'string') out.description = clipAtSentence(desc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), 1200);
  const brand = firstKey(o, ['brand', 'brandName', 'vendor']);
  if (typeof brand === 'string') out.brand = brand;
  else if (brand && typeof brand.name === 'string') out.brand = brand.name;
  const catName = categoryPath(firstKey(o, CATEGORY_KEYS));
  if (catName && catName.length < 120 && !/^\d+$/.test(catName)) out.category = catName;
  // Centra lägger produktens adress per språk: `localizations.en.uri`.
  const loc = o.localizations && typeof o.localizations === 'object' ? Object.values(o.localizations)[0] : null;
  const link = firstKey(o, URL_KEYS) ?? (loc && typeof loc.uri === 'string' ? loc.uri : undefined);
  if (typeof link === 'string' && baseUrl) {
    try {
      out.url = /^https?:\/\//i.test(link) ? link : new URL(link.startsWith('/') ? link : `/${link}`, baseUrl).href;
    } catch { /* trasig länk = ingen länk */ }
  }
  return out;
}

/**
 * Produkter ur sidans INBÄDDADE TILLSTÅND (skalbutik A).
 *
 * 🔑 MÄTT 2026-11-03: Centra-butiker på Next.js (ourlegacy.com m.fl.) bär
 * produkten i `__NEXT_DATA__` som `{name, price: "190.00 EUR", priceAsNumber,
 * uri, media: {full: [...]}}` men har ingen JSON-LD alls. Formen är Centras
 * standard-API, så samma läsare tar alla Centra-på-Next-butiker.
 *
 * Trädet gås igenom med tak (djup 40, 200 000 noder per block) och dubbletter (samma
 * namn + första bild) slås ihop. Ordningen är dokumentets, så en listnings-
 * sida ger produkterna i butikens egen ordning.
 */
export function extractEmbeddedProducts(html, baseUrl = '') {
  const text = String(html || '');
  const blobs = [];
  const nd = text.match(nextDataRe);
  if (nd) blobs.push(nd[1]);
  let m;
  jsonScriptRe.lastIndex = 0;
  while ((m = jsonScriptRe.exec(text)) !== null) {
    if (/ld\+json/i.test(m[0].slice(0, 200))) continue; // JSON-LD läses av extractJsonLdProducts
    if (nd && m[1] === nd[1]) continue;
    if (m[1].length > 50) blobs.push(m[1]);
  }
  const parsedBlobs = [];
  windowStateRe.lastIndex = 0;
  while ((m = windowStateRe.exec(text)) !== null) {
    const v = readJsonValueAt(text, m.index + m[0].length);
    if (v && typeof v === 'object') parsedBlobs.push(v);
  }

  const out = [];
  const seen = new Set();
  // Tak PER BLOCK, inte totalt: asket.com bär 1,3 MB butikskonfiguration före
  // `ecommerce.products`, och ett delat tak på 20 000 noder tog slut innan
  // produkterna nåddes (mätt 2026-11-03).
  let budget = 0;
  const walk = (o, depth) => {
    if (budget-- <= 0 || depth > 40 || o == null || typeof o !== 'object') return;
    if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
    const p = embeddedProduct(o, baseUrl);
    if (p) {
      const key = `${p.name.toLowerCase()}|${p.image[0]}`;
      if (!seen.has(key)) { seen.add(key); out.push(p); }
      return; // en produkts egna barn (varianter, relaterade) är inte nya produkter här
    }
    for (const v of Object.values(o)) walk(v, depth + 1);
  };
  for (const b of blobs) {
    let parsed;
    try { parsed = JSON.parse(b.trim()); } catch { continue; }
    budget = 200_000;
    walk(parsed, 0);
  }
  for (const v of parsedBlobs) { budget = 200_000; walk(v, 0); }
  // Centra lägger valutan på marknaden, inte på priset (asket.com: `price:
  // {price: 1900}`). Sidans vanligaste `currency`/`currencyCode` fyller luckan,
  // aldrig ett pris som redan bär en egen.
  if (out.some((p) => p.offers && !p.offers.priceCurrency)) {
    const counts = {};
    for (const mm of text.matchAll(/\\?"(?:currency|currencyCode|priceCurrency)\\?"\s*:\s*\\?"([A-Z]{3})\\?"/g)) counts[mm[1]] = (counts[mm[1]] || 0) + 1;
    const pageCurrency = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]?.[0] || '';
    if (pageCurrency) for (const p of out) if (p.offers && !p.offers.priceCurrency) p.offers.priceCurrency = pageCurrency;
  }
  return out;
}
