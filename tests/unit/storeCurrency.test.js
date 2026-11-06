import { describe, it, expect } from 'vitest';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';
import { shopifyLocalizationCookie, cartCurrency, shopifyProductsUrl, shopifyCartUrl } from '../../supabase/functions/_shared/storeCrawl.js';

// Kort `ingest-price-currency-presentment` (mätt 2026-11-05): bjorkandberries.com
// har basvalutan SEK, men vår edge-funktion står i EU och Shopify Markets
// svarade i EUR. Katalogen visade 140 kr för en parfym för 1 400 kr.

const product = (price) => ({
  id: 1, title: 'Nomad Eau de Parfum', handle: 'nomad', body_html: '<p>x</p>', vendor: 'Björk and Berries',
  variants: [{ sku: '40160', price, available: true }], images: [{ src: 'https://cdn.example/n.jpg' }],
});

function shop({ base = 'SEK', country = 'SE', cookieWorks = true, paramWorks = false }) {
  const calls = [];
  const fetchText = async (url, opts = {}) => {
    calls.push({ url, cookie: opts.cookie || '' });
    const local = (opts.cookie === `localization=${country}` && cookieWorks)
      || (url.includes(`currency=${base}`) && paramWorks);
    const cur = local ? base : 'EUR';
    if (url.endsWith('/meta.json')) return { ok: true, status: 200, text: JSON.stringify({ currency: base, country, name: 'Björk and Berries' }) };
    if (url.includes('/cart.js')) return { ok: true, status: 200, text: JSON.stringify({ currency: cur, items: [] }) };
    if (url.includes('/products.json')) return { ok: true, status: 200, text: JSON.stringify({ products: [product(cur === 'SEK' ? '1400.00' : '140.00')] }) };
    return { ok: false, status: 404, text: '' };
  };
  return { fetchText, calls };
}

describe('Shopify-priser i butikens egen valuta', () => {
  it('svarar butiken i EUR fast basen är SEK hämtas den om i butikens land', async () => {
    const { fetchText, calls } = shop({});
    const res = await runStoreCascade({ origin: 'https://www.bjorkandberries.com', fetchText });
    expect(res.ok).toBe(true);
    expect(res.currency).toBe('SEK');
    expect(res.items[0].variants[0].price).toBe('1400.00');
    expect(calls.some((c) => c.cookie === 'localization=SE')).toBe(true);
  });

  it('hjälper inte omhämtningen märks priserna med den valuta de faktiskt är i', async () => {
    const { fetchText } = shop({ cookieWorks: false });
    const res = await runStoreCascade({ origin: 'https://www.bjorkandberries.com', fetchText });
    expect(res.currency).toBe('EUR');
    expect(res.items[0].variants[0].price).toBe('140.00');
  });

  it('hjälper inte cookien men ?currency= gör det, blir priserna butikens egna (finelittleday.com)', async () => {
    const { fetchText, calls } = shop({ cookieWorks: false, paramWorks: true });
    const res = await runStoreCascade({ origin: 'https://finelittleday.com', fetchText });
    expect(res.currency).toBe('SEK');
    expect(res.items[0].variants[0].price).toBe('1400.00');
    expect(calls.some((c) => c.url.includes('/products.json') && c.url.includes('currency=SEK'))).toBe(true);
  });

  it('valutaparametern byggs bara av en valutakod', () => {
    expect(shopifyProductsUrl('https://s.example', 50, '', 'SEK')).toBe('https://s.example/products.json?limit=50&currency=SEK');
    expect(shopifyProductsUrl('https://s.example', 50, '', 'SEK&x=1')).toBe('https://s.example/products.json?limit=50');
    expect(shopifyCartUrl('https://s.example', 'SEK')).toBe('https://s.example/cart.js?currency=SEK');
    expect(shopifyCartUrl('https://s.example')).toBe('https://s.example/cart.js');
  });

  it('en butik som redan svarar i sin egen valuta hämtas en gång, utan cookie', async () => {
    const { fetchText, calls } = shop({ base: 'EUR', country: 'DE' });
    const res = await runStoreCascade({ origin: 'https://shop.example', fetchText });
    expect(res.currency).toBe('EUR');
    expect(calls.filter((c) => c.url.includes('/products.json')).length).toBe(1);
    expect(calls.every((c) => !c.cookie)).toBe(true);
  });
});

describe('hjälparna', () => {
  it('cookien byggs bara av en landskod', () => {
    expect(shopifyLocalizationCookie('se')).toBe('localization=SE');
    expect(shopifyLocalizationCookie('SE; evil=1')).toBe('');
    expect(shopifyLocalizationCookie('')).toBe('');
  });
  it('cart.js läses tåligt', () => {
    expect(cartCurrency('{"currency":"EUR"}')).toBe('EUR');
    expect(cartCurrency('<html>')).toBe('');
    expect(cartCurrency('{"currency":"euro"}')).toBe('');
  });
});
