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

export const shopifyProductsUrl = (origin, limit = 50) => `${origin}/products.json?limit=${limit}`;
export const wooStoreProductsUrl = (origin, limit = 50) => `${origin}/wp-json/wc/store/v1/products?per_page=${limit}`;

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
  const productish = urls.filter((u) => /product|produkt|catalog|shop|item/i.test(u.split('/').pop() || u));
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
