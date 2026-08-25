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
 * Ur en URL-lista: de som ser ut som PRODUKTSIDOR, utan språkdubbletter, max N.
 * Matchar inga URL:er mönstret (butiker utan /product/-prefix) returneras
 * listan orörd — hellre några fel sidor (som ger 0 Product-block och
 * ignoreras) än inga sidor alls.
 */
export function pickProductUrls(urls, max = 24) {
  const candidates = urls.filter((u) => /^https:\/\//i.test(u));
  const productish = candidates.filter((u) => productPathRe.test(u));
  const chosen = dedupeLocales(productish.length ? productish : candidates);
  return { urls: chosen.slice(0, max), total: chosen.length };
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
