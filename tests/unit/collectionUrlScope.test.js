import { describe, it, expect } from 'vitest';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';
import { storeCollectionFromUrl, shopifyProductsUrl } from '../../supabase/functions/_shared/storeCrawl.js';
import { collectionHandleFromPath, shopCollections } from '../../functions/api/site-story.js';
import { pickShopCollection } from '../../src/lib/siteCollections.js';

// Kort `ingest-collection-url-scope` (mätt 2026-11-05 på bjorkandberries.com):
// `/collections/eau-de-parfums` gav samma 24 senast publicerade som startsidan.
// Shopify svarar på `/collections/<handle>/products.json` i kollektionens egen
// ordning; okänd kollektion ger 200 med tom lista; `/sv/collections/…` ger 404.

describe('storeCollectionFromUrl', () => {
  const cases = [
    ['https://www.bjorkandberries.com/collections/eau-de-parfums', 'eau-de-parfums'],
    ['bjorkandberries.com/collections/eau-de-parfums/', 'eau-de-parfums'],
    ['https://shop.se/sv/collections/Rings?page=2', 'rings'],
    ['https://shop.se/en-us/collections/rings/products/gold-ring', 'rings'],
    ['https://shop.se/collections/all', ''],
    ['https://shop.se/', ''],
    ['https://shop.se/products/x', ''],
    ['https://shop.se/collections/', ''],
    ['https://shop.se/collections/%2e%2e', ''],
    ['', ''],
  ];
  it.each(cases)('%s → "%s"', (raw, want) => {
    expect(storeCollectionFromUrl(raw)).toBe(want);
  });

  it('site-storys kopia läser samma handtag (paritet)', () => {
    for (const [raw, want] of cases) {
      if (!raw) continue;
      const u = new URL(/^https?:/.test(raw) ? raw : `https://${raw}`);
      expect(collectionHandleFromPath(u.pathname)).toBe(want);
    }
  });

  it('produktadressen går mot kollektionen, utan språkprefix', () => {
    expect(shopifyProductsUrl('https://s.se', 50, 'rings')).toBe('https://s.se/collections/rings/products.json?limit=50');
    expect(shopifyProductsUrl('https://s.se')).toBe('https://s.se/products.json?limit=50');
  });
});

const product = (title, price = '100.00') => ({
  id: title, title, handle: title.toLowerCase(), body_html: '', vendor: 'B',
  variants: [{ sku: title, price, available: true }], images: [],
});

function shop({ collectionProducts, cookieWorks = true }) {
  const calls = [];
  const fetchText = async (url, opts = {}) => {
    calls.push({ url, cookie: opts.cookie || '' });
    const local = opts.cookie === 'localization=SE' && cookieWorks;
    if (url.endsWith('/meta.json')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK', country: 'SE' }) };
    if (url.endsWith('/cart.js')) return { ok: true, status: 200, text: JSON.stringify({ currency: local ? 'SEK' : 'EUR' }) };
    if (url.includes('/collections/') && url.includes('/products.json')) {
      return { ok: true, status: 200, text: JSON.stringify({ products: collectionProducts }) };
    }
    if (url.includes('/products.json')) {
      return { ok: true, status: 200, text: JSON.stringify({ products: [product('Julhänge'), product('Presentpåse')] }) };
    }
    return { ok: false, status: 404, text: '' };
  };
  return { fetchText, calls };
}

describe('kaskaden med en kollektion', () => {
  it('hämtar kollektionen i stället för butikens senast publicerade', async () => {
    const { fetchText, calls } = shop({ collectionProducts: [product('Nomad'), product('Mareld')] });
    const res = await runStoreCascade({ origin: 'https://b.se', fetchText, collection: 'eau-de-parfums' });
    expect(res.ok).toBe(true);
    expect(res.items.map((p) => p.title)).toEqual(['Nomad', 'Mareld']);
    expect(res.collection).toBe('eau-de-parfums');
    expect(res.notes).toContain('collection:eau-de-parfums');
    // Valuta-omhämtningen håller sig till samma kollektion.
    const refetch = calls.find((c) => c.cookie && c.url.includes('products.json'));
    expect(refetch.url).toContain('/collections/eau-de-parfums/');
  });

  it('tom eller okänd kollektion ger hela butiken, med en not', async () => {
    const { fetchText } = shop({ collectionProducts: [] });
    const res = await runStoreCascade({ origin: 'https://b.se', fetchText, collection: 'finns-inte' });
    expect(res.ok).toBe(true);
    expect(res.items.map((p) => p.title)).toEqual(['Julhänge', 'Presentpåse']);
    expect(res.collection).toBe('');
    expect(res.notes).toContain('collection:empty:finns-inte');
  });

  it('utan kollektion är allt som förut', async () => {
    const { fetchText, calls } = shop({ collectionProducts: [product('X')] });
    const res = await runStoreCascade({ origin: 'https://b.se', fetchText });
    expect(res.items[0].title).toBe('Julhänge');
    expect(res.collection).toBe('');
    expect(calls.some((c) => c.url.includes('/collections/'))).toBe(false);
  });
});

describe('Collection-sidan väljer den importerade kollektionen', () => {
  const collections = [
    { handle: 'holiday-2026', title: 'Holiday 2026', description: 'Familiar scents and the feeling of winters past. Explore our Holiday Selection here.', navCount: 5, productsCount: 12 },
    { handle: 'eau-de-parfums', title: 'Eau de Parfums', description: '', navCount: 0, productsCount: 21 },
  ];

  it('prefer vinner även utan navlänk och beskrivning', () => {
    expect(pickShopCollection(collections, { prefer: 'eau-de-parfums' })?.title).toBe('Eau de Parfums');
  });

  it('okänd prefer faller tillbaka på butikens egen favorit', () => {
    expect(pickShopCollection(collections, { prefer: 'saknas' })?.title).toBe('Holiday 2026');
    expect(pickShopCollection(collections)?.title).toBe('Holiday 2026');
  });

  it('site-story behåller den importerade kollektionen fast den ligger utanför topp 40', () => {
    const json = { collections: Array.from({ length: 60 }, (_, i) => ({ handle: `c${i}`, title: `C${i}` })) };
    const home = Array.from({ length: 40 }, (_, i) => `<a href="/collections/c${i}">x</a>`).join('');
    const out = shopCollections(json, home, 'c55');
    expect(out.some((c) => c.handle === 'c55')).toBe(true);
    expect(shopCollections(json, home).some((c) => c.handle === 'c55')).toBe(false);
  });
});
