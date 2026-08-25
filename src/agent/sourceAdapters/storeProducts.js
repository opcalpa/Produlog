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
const restStrs = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(1) : []);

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

function jsonLdRecord(p) {
  const offers = Array.isArray(p.offers) ? p.offers[0] : p.offers;
  const price = offers?.price ?? offers?.lowPrice ?? offers?.priceSpecification?.price;
  const currency = offers?.priceCurrency ?? offers?.priceSpecification?.priceCurrency;
  const brand = typeof p.brand === 'object' && p.brand ? p.brand.name : p.brand;
  const rec = {
    'SKU': String(p.sku || p.mpn || p.productID || '').trim(),
    'Produktnamn': stripHtml(p.name),
    'Beskrivning': stripHtml(p.description),
    'Varumärke': stripHtml(brand),
    'Pris': money(price, currency),
    'Bild': firstStr(p.image) || (p.image && typeof p.image === 'object' && p.image.url) || '',
    'Fler bilder': restStrs(p.image).slice(0, 5).join(', '),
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
  return list.map(map).map(clean).filter((r) => r['Produktnamn']);
}

/** Bekvämlighet: items → { headers, rows } redo för typeTable (samma söm som feeden). */
export function storeToTable(items, platform, origin, opts = {}) {
  return tableFromRecords(storeItemsToRecords(items, platform, origin, opts), { preferredOrder: PREFERRED_ORDER });
}
