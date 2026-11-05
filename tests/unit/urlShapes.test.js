import { describe, it, expect } from 'vitest';
import { storeScopeFromUrl, storeCollectionFromUrl, wooCategoryId } from '../../supabase/functions/_shared/storeCrawl.js';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';
import { collectionHandleFromPath } from '../../functions/api/site-story.js';
import { scopeText } from '../../src/lib/importScope.js';

// Kort `ingest-pasted-path-all-doors` (Calle 2026-11-05): "säkerställer vi att
// vi gör ett flexibelt verktyg som funkar för fler olika sorters URL-inputs,
// så vi inte skräddarsyr hela produkten efter Björks URL?"
//
// URL-FORMTESTET. Varje adressform en handlare kan klistra in, och vad den
// ska läsas som. En ny dörr eller läsare lägger en rad här; en form som bara
// en dörr förstår ska bli röd.

const SHAPES = [
  // startsidor och "allt"
  ['bjorkandberries.com', 'root', ''],
  ['https://www.bjorkandberries.com/', 'root', ''],
  ['http://shop.se', 'root', ''],
  ['shop.se/sv', 'root', ''],
  ['shop.se/en-us/', 'root', ''],
  ['shop.se/collections/all', 'root', ''],
  ['shop.se/shop', 'root', ''],
  ['shop.se/?utm_source=x#top', 'root', ''],
  // Shopify-kollektioner
  ['shop.se/collections/eau-de-parfums', 'collection', 'eau-de-parfums'],
  ['shop.se/sv/collections/Rings/', 'collection', 'rings'],
  ['shop.se/collections/rings?page=2&sort_by=price', 'collection', 'rings'],
  ['shop.se/collections/rings/products/gold-ring', 'collection', 'rings'],
  ['shop.se/collections/%C3%B6rh%C3%A4ngen', 'root', ''], // icke-ASCII handtag: vi gissar inte
  // WooCommerce-kategorier
  ['shop.se/product-category/lampor/', 'category', 'lampor'],
  ['shop.se/product-category/lampor/tak/', 'category', 'tak'],
  ['shop.se/sv/product-category/lampor', 'category', 'lampor'],
  // en enskild produkt = hon menar butiken
  ['shop.se/products/gold-ring', 'product', ''],
  ['shop.se/product/gold-ring/', 'product', ''],
  ['shop.se/p/12345', 'product', ''],
  // andra undersidor = sidans egna produkter
  ['shop.se/women/shoes', 'page', ''],
  ['shop.se/en-us/c/Lamps', 'page', ''],
];

describe('storeScopeFromUrl: varje adressform', () => {
  it.each(SHAPES)('%s → %s %s', (raw, kind, handle) => {
    const sc = storeScopeFromUrl(raw);
    expect(sc.kind).toBe(kind);
    expect(sc.handle).toBe(handle);
  });

  it('en undersida hämtas som den skrevs (sökvägar kan vara skiftlägeskänsliga)', () => {
    expect(storeScopeFromUrl('shop.se/en-us/c/Lamps/').path).toBe('/en-us/c/Lamps');
  });

  it('site-story läser samma kollektion som dörrarna (paritet)', () => {
    for (const [raw] of SHAPES) {
      const u = new URL(/^https?:/.test(raw) ? raw : `https://${raw}`);
      const viaDoors = storeCollectionFromUrl(raw);
      // site-story känner bara kollektioner; en kollektion ska ge samma handtag.
      if (viaDoors) expect(collectionHandleFromPath(u.pathname)).toBe(viaDoors);
    }
  });
});

// ── Kaskaden mot en låtsasbutik ────────────────────────────────────────────

const wooProduct = (name) => ({ id: name, name, permalink: `https://w.se/product/${name}`, prices: { price: '10000', currency_code: 'SEK', currency_minor_unit: 2 }, images: [] });

function wooShop({ categories = [{ id: 7, slug: 'lampor' }], inCategory = [wooProduct('Taklampa'), wooProduct('Golvlampa')] } = {}) {
  const calls = [];
  const fetchText = async (url) => {
    calls.push(url);
    if (url.includes('/products.json') || url.endsWith('/meta.json') || url.endsWith('/cart.js')) return { ok: false, status: 404, text: '' };
    if (url.includes('/wp-json/wc/store/v1/products/categories')) return { ok: true, status: 200, text: JSON.stringify(categories) };
    if (url.includes('/wp-json/wc/store/v1/products?') && url.includes('category=')) return { ok: true, status: 200, text: JSON.stringify(inCategory) };
    if (url.includes('/wp-json/wc/store/v1/products?')) return { ok: true, status: 200, text: JSON.stringify([wooProduct('Allt'), wooProduct('Annat')]) };
    return { ok: false, status: 404, text: '' };
  };
  return { fetchText, calls };
}

describe('WooCommerce: en inklistrad kategori ger kategorin', () => {
  it('slår upp sluggen och hämtar bara kategorins produkter', async () => {
    const { fetchText } = wooShop();
    const res = await runStoreCascade({ origin: 'https://w.se', fetchText, scope: storeScopeFromUrl('w.se/product-category/lampor/') });
    expect(res.ok).toBe(true);
    expect(res.items.map((p) => p.name)).toEqual(['Taklampa', 'Golvlampa']);
    expect(res.scope).toEqual({ kind: 'category', handle: 'lampor', applied: true });
  });

  it('okänd kategori → hela butiken, och svaret säger att den inte lyddes', async () => {
    const { fetchText } = wooShop({ categories: [{ id: 1, slug: 'stolar' }] });
    const res = await runStoreCascade({ origin: 'https://w.se', fetchText, scope: storeScopeFromUrl('w.se/product-category/lampor/') });
    expect(res.items.map((p) => p.name)).toEqual(['Allt', 'Annat']);
    expect(res.scope.applied).toBe(false);
    expect(res.notes).toContain('scope:empty:lampor');
  });

  it('wooCategoryId tål skräp', () => {
    expect(wooCategoryId(null, 'x')).toBe(0);
    expect(wooCategoryId([{ id: '9', slug: 'X' }], 'x')).toBe(9);
  });
});

// En butik utan Shopify/Woo: sitemap + JSON-LD. Den inklistrade sidan länkar
// tre produkter; sitemapen hade gett andra.
const ld = (name) => `<html><head><script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name, image: `https://c.se/${name}.jpg`, offers: { price: '100', priceCurrency: 'SEK' } })}</script></head><body></body></html>`;

function centraShop({ pageLinks = ['/product/lampa-a', '/product/lampa-b', '/product/lampa-c'] } = {}) {
  const calls = [];
  const fetchText = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname === '/en/c/lamps') {
      return { ok: true, status: 200, text: `<html><body>${pageLinks.map((h) => `<a href="${h}">x</a>`).join('')}</body></html>`, finalUrl: url };
    }
    if (u.pathname === '/sitemap.xml') {
      return { ok: true, status: 200, text: `<urlset>${['stol-1', 'stol-2', 'stol-3'].map((n) => `<url><loc>https://c.se/product/${n}</loc></url>`).join('')}</urlset>` };
    }
    if (u.pathname.startsWith('/product/')) return { ok: true, status: 200, text: ld(u.pathname.split('/').pop()), finalUrl: url };
    if (u.pathname === '/') return { ok: true, status: 200, text: '<html><body></body></html>', finalUrl: url };
    return { ok: false, status: 404, text: '' };
  };
  return { fetchText, calls };
}

describe('sitemap-dörren: den inklistrade sidans produkter går före sitemapen', () => {
  it('läser sidans länkar, inte sitemapen', async () => {
    const { fetchText, calls } = centraShop();
    const res = await runStoreCascade({ origin: 'https://c.se', fetchText, scope: storeScopeFromUrl('c.se/en/c/lamps') });
    expect(res.ok).toBe(true);
    expect(res.items.map((p) => p.name).sort()).toEqual(['lampa-a', 'lampa-b', 'lampa-c']);
    expect(res.scope.applied).toBe(true);
    expect(calls.some((c) => c.endsWith('/sitemap.xml'))).toBe(false);
  });

  it('en sida utan produkter → butiken som förut, och svaret säger det', async () => {
    const { fetchText } = centraShop({ pageLinks: [] });
    const res = await runStoreCascade({ origin: 'https://c.se', fetchText, scope: storeScopeFromUrl('c.se/en/c/lamps') });
    expect(res.ok).toBe(true);
    expect(res.items.map((p) => p.name).sort()).toEqual(['stol-1', 'stol-2', 'stol-3']);
    expect(res.scope.applied).toBe(false);
    expect(res.notes).toContain('scope:empty:page');
  });

  it('en produktsida läser butiken och säger varför', async () => {
    const { fetchText } = centraShop();
    const res = await runStoreCascade({ origin: 'https://c.se', fetchText, scope: storeScopeFromUrl('c.se/product/lampa-a') });
    expect(res.ok).toBe(true);
    expect(res.scope).toEqual({ kind: 'product', handle: '', applied: false });
    expect(res.notes).toContain('scope:product-page');
  });

  it('startsidan rör ingen ny dörr', async () => {
    const { fetchText, calls } = centraShop();
    const res = await runStoreCascade({ origin: 'https://c.se', fetchText, scope: storeScopeFromUrl('c.se') });
    expect(res.scope).toEqual({ kind: 'root', handle: '', applied: false });
    expect(calls.some((c) => c.endsWith('/en/c/lamps'))).toBe(false);
  });
});

describe('kvittoraden säger vad som lyddes', () => {
  const t = (k, ...p) => `${k}${p.length ? `:${p.join(',')}` : ''}`;
  it.each([
    [null, ''],
    [{ kind: 'root', handle: '', applied: false }, ''],
    [{ kind: 'collection', handle: 'eau-de-parfums', applied: true }, 'reviewScopeFrom:eau de parfums'],
    [{ kind: 'category', handle: 'lampor', applied: false }, 'reviewScopeMissed'],
    [{ kind: 'page', handle: '', applied: true }, 'reviewScopePage'],
    [{ kind: 'product', handle: '', applied: false }, 'reviewScopeProduct'],
  ])('%j → %s', (scope, want) => {
    expect(scopeText(scope, t)).toBe(want);
  });
});
