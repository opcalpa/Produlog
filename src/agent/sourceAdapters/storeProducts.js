// Butiks-import: produkter hämtade från en butiks-URL → records.
//
// Servern (ingest-store) kör kaskaden Shopify → WooCommerce → JSON-LD och
// lämnar tillbaka RÅA objekt. Normaliseringen bor här, av samma skäl som
// feedparsern: en tolkning i Node som testerna når, inte en andra i Deno.
//
// Kolumnnamnen är MEDVETET samma svenska etiketter som googleFeed.FIELD_LABELS
// ("SKU", "Produktnamn", "Pris", "Bild" …). Det är inte kosmetika: hela kedjan
// efteråt — inferColumnTypes (namn-driven), KNOWN_TYPES (Produktlänk är text,
// inte bild), namnkanon i cardColumns, kategorinivåer ur "Kategori N" — är
// redan bevisad för de namnen. En butiksprodukt som landar i samma kolumner
// får samma katalog utan en enda ny regel.

import { tableFromRecords } from './productTable';
import { PREFERRED_ORDER, splitProductType, decodeEntities } from './googleFeed';

/** Beskrivningar kommer ofta som HTML (Shopify body_html, Woo description). */
export function stripHtml(s) {
  return decodeEntities(String(s || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|li|div|h\d)>/gi, ' ')
    .replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

const firstStr = (v) => (Array.isArray(v) ? v.find((x) => typeof x === 'string') : (typeof v === 'string' ? v : ''));

// Priser i Shopifys products.json saknar valuta; i JSON-LD och Woo finns den.
// Formen "2490.00 SEK" är den feeden redan använder, och pris-typningen läser den.
const money = (amount, currency) => {
  const a = String(amount ?? '').trim();
  if (!a) return '';
  return currency ? `${a} ${currency}` : a;
};

function shopifyRecord(p, origin, currency) {
  const v = Array.isArray(p.variants) && p.variants[0] ? p.variants[0] : {};
  const imgs = Array.isArray(p.images) ? p.images.map((i) => (typeof i === 'string' ? i : i?.src)).filter(Boolean) : [];
  const rec = {
    'SKU': v.sku || p.handle || '',
    'Produktnamn': p.title || '',
    'Beskrivning': stripHtml(p.body_html),
    'Varumärke': p.vendor || '',
    'Pris': money(v.price, currency),
    'Bild': imgs[0] || '',
    'Fler bilder': imgs.slice(1, 6).join(', '),
    'Produktlänk': p.handle && origin ? `${origin}/products/${p.handle}` : '',
    'Lagerstatus': v.available === false ? 'out of stock' : (v.available ? 'in stock' : ''),
  };
  // compare_at_price är det ÖVERSTRUKNA priset; `price` är det som gäller.
  if (v.compare_at_price && Number(v.compare_at_price) > Number(v.price)) rec['Ordinarie pris'] = money(v.compare_at_price, currency);
  if (p.product_type) Object.assign(rec, splitProductType(p.product_type));
  return rec;
}

function wooRecord(p) {
  const prices = p.prices || {};
  const minor = Number(prices.currency_minor_unit ?? 2);
  const toMajor = (x) => (x === undefined || x === null || x === '' ? '' : (Number(x) / 10 ** minor).toFixed(minor));
  const imgs = Array.isArray(p.images) ? p.images.map((i) => i?.src).filter(Boolean) : [];
  const rec = {
    'SKU': p.sku || String(p.id || ''),
    'Produktnamn': stripHtml(p.name),
    'Beskrivning': stripHtml(p.short_description || p.description),
    'Pris': money(toMajor(prices.price), prices.currency_code),
    'Bild': imgs[0] || '',
    'Fler bilder': imgs.slice(1, 6).join(', '),
    'Produktlänk': p.permalink || '',
    'Lagerstatus': p.is_in_stock === false ? 'out of stock' : (p.is_in_stock ? 'in stock' : ''),
  };
  if (prices.regular_price && prices.regular_price !== prices.price) rec['Ordinarie pris'] = money(toMajor(prices.regular_price), prices.currency_code);
  const cat = Array.isArray(p.categories) && p.categories[0]?.name;
  if (cat) rec['Kategori 1'] = stripHtml(cat);
  return rec;
}

// ── ProductGroup: produkten ligger i varianterna ───────────────────────────

const ldImage = (p) => firstStr(p?.image)
  || (p?.image && typeof p.image === 'object' && !Array.isArray(p.image) ? p.image.url : '') || '';
const ldOffer = (p) => (Array.isArray(p?.offers) ? p.offers[0] : p?.offers) || null;
// 🔑 priceSpecification kan vara en LISTA (Shopifys nya JSON-LD, mätt 2026-12-09 på
// tonnfurniture.com: `[{ @type: UnitPriceSpecification, price: 259, priceCurrency: EUR }]`).
// Lästes den som ett objekt fick katalogen inga priser alls.
const ldSpec = (o) => { const s = o?.priceSpecification; return (Array.isArray(s) ? s.find((x) => x && x.price != null) : s) || null; };
const ldPrice = (p) => { const o = ldOffer(p); return o?.price ?? o?.lowPrice ?? ldSpec(o)?.price; };

/**
 * En `ProductGroup` är ofta ett TOMT SKAL: namn och beskrivning på gruppen,
 * bild/pris/SKU först på varianterna under `hasVariant`.
 *
 * 🔑 MÄTT PÅ byredo.com 2026-08-26 (Magento 2, 14 parfymsidor): 13 av 14 var
 * ProductGroup, och ALLA 13 saknade både bild och pris på gruppnoden medan
 * första varianten hade båda. `collectProducts` pushar gruppnoden och
 * returnerar — den kliver aldrig ner i `hasVariant`. Följden i katalogen var
 * ett kort utan bild och utan pris för varje parfym butiken säljer. Det var
 * INTE en platshållarbild från Magento (kortets ursprungliga gissning), utan
 * en tom cell: vi läste rätt nod men fel nivå.
 *
 * Gruppen vinner där den HAR ett värde (namnet ska vara "Bal d'Afrique", inte
 * "Bal d'Afrique 50 ml"); varianten fyller bara luckorna. Första varianten som
 * bär ett värde används per fält — inte första varianten rakt av, eftersom
 * bild och pris kan sitta på olika varianter.
 */
export function flattenProductGroup(p) {
  const variants = Array.isArray(p?.hasVariant) ? p.hasVariant.filter((v) => v && typeof v === 'object') : [];
  if (!variants.length) return p;
  const out = { ...p };
  const pick = (get) => { for (const v of variants) { const val = get(v); if (val !== undefined && val !== null && String(val).trim() !== '') return val; } return undefined; };

  if (!ldImage(out)) {
    // Bilderna samlas från ALLA varianter: en parfym i tre storlekar ger tre
    // vinklar, vilket är precis vad "Fler bilder" är till för.
    const imgs = [...new Set(variants.map(ldImage).filter(Boolean))];
    if (imgs.length) out.image = imgs;
  }
  if (ldPrice(out) === undefined || ldPrice(out) === null) {
    const o = pick((v) => (ldPrice(v) !== undefined && ldPrice(v) !== null ? ldOffer(v) : undefined));
    if (o) out.offers = o;
  }
  if (!out.sku) out.sku = pick((v) => v.sku) || p.productGroupID || '';
  if (!out.brand) out.brand = pick((v) => v.brand);
  if (!out.color) out.color = pick((v) => v.color);
  if (!out.material) out.material = pick((v) => v.material);
  if (!out.url) out.url = pick((v) => (typeof v.url === 'string' ? v.url : ldOffer(v)?.url));
  return out;
}

// ── Platshållare och SKU-namn ──────────────────────────────────────────────

// Magentos `/catalog/product/placeholder/…` och `no_selection` är de vanligaste,
// men mönstret är plattformsoberoende: en butik utan tilldelad bild lämnar en
// generisk fil, och en generisk fil är ALDRIG bättre än en ärlig tom cell.
const PLACEHOLDER_RE = /\/placeholder[/.]|no_selection|default[-_]?product|no[-_]?image|dummy[-_]image|image[-_]?coming[-_]?soon/i;

/** Ser bild-URL:en ut som butikens "ingen bild"-fil? */
export function isPlaceholderImage(url) {
  return PLACEHOLDER_RE.test(String(url || ''));
}

// Ett namn som bara är siffror, bindestreck och punkter är ett artikelnummer.
// Fem tecken som golv: "A4", "12" kan vara riktiga produktnamn (en storlek,
// en modell), "0065247009" kan det inte.
const SKU_NAME_RE = /^[\d\s\-_.]{5,}$/;

/** Ser namnet ut som ett artikelnummer i stället för ett produktnamn? */
export function looksLikeSku(name, sku) {
  const n = String(name || '').trim();
  if (!n) return false;
  if (SKU_NAME_RE.test(n)) return true;
  return !!sku && n.toLowerCase() === String(sku).trim().toLowerCase();
}

function jsonLdRecord(raw) {
  const page = raw && typeof raw.__page === 'object' && raw.__page ? raw.__page : {};
  const p = flattenProductGroup(raw);
  const offers = Array.isArray(p.offers) ? p.offers[0] : p.offers;
  const price = offers?.price ?? offers?.lowPrice ?? ldSpec(offers)?.price;
  const currency = offers?.priceCurrency ?? ldSpec(offers)?.priceCurrency;
  const brand = typeof p.brand === 'object' && p.brand ? p.brand.name : p.brand;
  const sku = String(p.sku || p.mpn || p.productID || p.productGroupID || '').trim();

  // Bilderna som en lista, platshållare bortsorterade. Först när JSON-LD:n är
  // tom får sidans og:image ta över — den är en reserv, aldrig en konkurrent.
  const listed = Array.isArray(p.image) ? p.image.filter((x) => typeof x === 'string')
    : [firstStr(p.image) || (p.image && typeof p.image === 'object' ? p.image.url : '')];
  let images = [...new Set(listed.filter(Boolean).filter((u) => !isPlaceholderImage(u)))];
  if (!images.length && page.ogImage && !isPlaceholderImage(page.ogImage)) images = [page.ogImage];

  // Ett namn som är ett artikelnummer är inget namn. Sidans <h1> går före
  // og:title: mätt på byredo är h1 "Bal d'Afrique" medan og:title är hela
  // SEO-raden ("… Eau de Parfum 50 ml: African Spirit").
  let name = stripHtml(p.name);
  if (looksLikeSku(name, sku)) name = stripHtml(page.h1) || stripHtml(page.ogTitle) || name;

  const rec = {
    'SKU': sku,
    'Produktnamn': name,
    'Beskrivning': stripHtml(p.description),
    'Varumärke': stripHtml(brand),
    'Pris': money(price, currency),
    'Bild': images[0] || '',
    'Fler bilder': images.slice(1, 6).join(', '),
    'Produktlänk': typeof p.url === 'string' ? p.url : (offers?.url || ''),
    'Färg': stripHtml(p.color),
    'Material': stripHtml(p.material),
  };
  const avail = String(offers?.availability || '');
  if (/InStock/i.test(avail)) rec['Lagerstatus'] = 'in stock';
  else if (/OutOfStock|SoldOut/i.test(avail)) rec['Lagerstatus'] = 'out of stock';
  const cat = typeof p.category === 'string' ? p.category : p.category?.name;
  if (cat) Object.assign(rec, splitProductType(cat));
  return rec;
}

const clean = (rec) => Object.fromEntries(Object.entries(rec).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== ''));

// Andelen produkter som måste dela EXAKT samma bild-URL för att den ska räknas
// som butikens platshållare snarare än en riktig produktbild.
const SHARED_IMAGE_RATIO = 0.4;
// 🔑 Och ett golv för urvalet. Med tre produkter är "två delar bild" en
// tillfällighet, inte ett mönster — utan golvet hade en liten butik som
// använder samma miljöbild på två av tre produkter fått båda bilderna
// raderade. Frekvensregeln behöver ett urval för att betyda något.
const SHARED_IMAGE_MIN_ROWS = 5;

/**
 * Bilder som återkommer på nästan varje produkt är butikens platshållare,
 * oavsett vad filen heter. Mönstret avslöjar dem när namnet inte gör det.
 * Förkastad bild = tom cell = ärligt "bild saknas" (bildbiblioteket och
 * kolumndoktorn tar vid), aldrig en falsk bild.
 */
export function dropSharedPlaceholders(records) {
  const rows = Array.isArray(records) ? records : [];
  if (rows.length < SHARED_IMAGE_MIN_ROWS) return rows;
  const counts = new Map();
  for (const r of rows) { const u = r['Bild']; if (u) counts.set(u, (counts.get(u) || 0) + 1); }
  const shared = new Set([...counts].filter(([, n]) => n / rows.length >= SHARED_IMAGE_RATIO).map(([u]) => u));
  if (!shared.size) return rows;
  return rows.map((r) => {
    if (!shared.has(r['Bild'])) return r;
    // Första icke-delade bilden ur "Fler bilder" flyttar upp — en produkt kan
    // ha platshållaren först och sin riktiga bild på plats två.
    const rest = String(r['Fler bilder'] || '').split(', ').filter((u) => u && !shared.has(u));
    const next = { ...r, 'Bild': rest[0] || '', 'Fler bilder': rest.slice(1).join(', ') };
    if (!next['Bild']) delete next['Bild'];
    if (!next['Fler bilder']) delete next['Fler bilder'];
    return next;
  });
}

/** Råa objekt från ingest-store → records med mänskliga kolumnnamn. */
export function storeItemsToRecords(items, platform, origin, opts = {}) {
  const list = Array.isArray(items) ? items : [];
  // 🔑 Shopifys products.json bär INGEN valuta — priset är bara "140.00".
  // Utan butikens meta.json renderades en amerikansk butik som "140 kr"
  // (mätt på allbirds.com 2026-08-25). Valutan hämtas därför separat och
  // vävs in här; saknas den lämnas priset som blott ett tal, vilket är
  // ärligare än att gissa en valuta.
  const map = platform === 'shopify' ? (p) => shopifyRecord(p, origin, opts.currency)
    : platform === 'woocommerce' ? wooRecord
      : jsonLdRecord;
  const recs = list.map(map).map(clean).filter((r) => r['Produktnamn']);
  return dropSharedPlaceholders(recs);
}

/** Bekvämlighet: items → { headers, rows } redo för typeTable (samma söm som feeden). */
export function storeToTable(items, platform, origin, opts = {}) {
  return tableFromRecords(storeItemsToRecords(items, platform, origin, opts), { preferredOrder: PREFERRED_ORDER });
}
