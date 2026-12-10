import { describe, it, expect } from 'vitest';
import { hreflangLangs, pageLang, marketRedirect } from '../../supabase/functions/_shared/storeCrawl.js';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';

// Dom 2026-12-09 (kortet `felvakt-loggen`, punkt 5): adressen hon klistrade in är
// svaret. Mätt på tonnfurniture.com: Shopify svarade 429 till vår server, reservvägen
// skickades till de.tonnfurniture.com och katalogen blev tysk.

const TONN_DE = `<html lang="de"><head>
<link rel="alternate" hreflang="x-default" href="https://tonnfurniture.com/products/takstav">
<link rel="alternate" hreflang="sv" href="https://tonnfurniture.com/products/takstav">
<link rel="alternate" hreflang="de" href="https://tonnfurniture.com/de/products/takstav">
<link rel="alternate" hreflang="fr" href="https://tonnfurniture.com/fr/products/vis-plafond">
<link rel="alternate" hreflang="en" href="https://tonnfurniture.com/en/products/takstav">
</head><body></body></html>`;

describe('språk och marknad ur en sida', () => {
  it('hreflangLangs räknar butikens språk utan x-default, ett per språk', () => {
    expect(hreflangLangs('<link rel="alternate" hreflang="de-AT" href="a"><link rel="alternate" hreflang="de-CH" href="b">')).toEqual(['de']);
    expect(hreflangLangs(TONN_DE).sort()).toEqual(['de', 'en', 'fr', 'sv']);
    expect(hreflangLangs('<html></html>')).toEqual([]);
  });
  it('pageLang tar språkdelen', () => {
    expect(pageLang('<html lang="de-DE">')).toBe('de');
    expect(pageLang('<html>')).toBe('');
  });
  it('marketRedirect ser annan värd och tillagd språkmapp, men inte www eller samma adress', () => {
    const asked = 'https://tonnfurniture.com/products/takstav';
    expect(marketRedirect(asked, 'https://de.tonnfurniture.com/products/takstav', TONN_DE)).toBe('de');
    expect(marketRedirect(asked, 'https://tonnfurniture.com/de/products/takstav', '<html>')).toBe('de');
    expect(marketRedirect(asked, 'https://www.tonnfurniture.com/products/takstav', TONN_DE)).toBe('');
    expect(marketRedirect(asked, asked, TONN_DE)).toBe('');
    expect(marketRedirect('https://b.se/de/x', 'https://b.se/de/x', '<html lang="de">')).toBe('');
  });
});

const prod = (t) => ({ id: t, title: t, handle: t, body_html: '', vendor: 'T', variants: [{ sku: t, price: '25.00', available: true }], images: [] });

describe('kaskaden: 429 och marknad', () => {
  it('ett 429 på products.json får ett nytt försök, och lyckas det läses butiken den snabba vägen', async () => {
    let n = 0;
    const fetchText = async (url) => {
      if (url.includes('/products.json')) {
        n++;
        return n === 1 ? { ok: false, status: 429, text: '' } : { ok: true, status: 200, text: JSON.stringify({ products: [prod('Takskruv')] }) };
      }
      if (url.endsWith('/meta.json')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK', country: 'SE' }) };
      if (url.endsWith('/cart.js')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK' }) };
      if (url === 'https://t.se/') return { ok: true, status: 200, text: TONN_DE, finalUrl: url };
      return { ok: false, status: 404, text: '' };
    };
    const res = await runStoreCascade({ origin: 'https://t.se', fetchText });
    expect(res.ok).toBe(true);
    expect(res.platform).toBe('shopify');
    expect(res.notes).toEqual(expect.arrayContaining(['shopify:429:retry:1500', 'shopify:429:recovered', 'hreflang:4']));
  }, 10_000);

  it('två 429 i rad: andra försöket efter längre paus räddar den snabba vägen', async () => {
    let n = 0;
    const fetchText = async (url) => {
      if (url.includes('/products.json')) {
        n++;
        return n <= 2 ? { ok: false, status: 429, text: '' } : { ok: true, status: 200, text: JSON.stringify({ products: [prod('Takskruv')] }) };
      }
      if (url.endsWith('/meta.json')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK', country: 'SE' }) };
      if (url.endsWith('/cart.js')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK' }) };
      return { ok: false, status: 404, text: '' };
    };
    const res = await runStoreCascade({ origin: 'https://t.se', fetchText });
    expect(res.platform).toBe('shopify');
    expect(res.notes).toEqual(expect.arrayContaining(['shopify:429:retry:1500', 'shopify:429:retry:4000', 'shopify:429:recovered']));
  }, 15_000);

  // Felvakten 10 dec: från importservern svarade Tônn 429 i 3 av 4 importer TROTS två
  // nya försök (alla blev tyska), medan Cloudflare fick 200 fyra gånger av fyra.
  // 429 hänger på serverns IP, inte på tiden. Då hämtas listan via omvägen.
  const shop429 = async (url) => {
    if (url.includes('/products.json')) return { ok: false, status: 429, text: '' };
    if (url.endsWith('/meta.json')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK', country: 'SE' }) };
    if (url.endsWith('/cart.js')) return { ok: true, status: 200, text: JSON.stringify({ currency: 'SEK' }) };
    return { ok: false, status: 404, text: '' };
  };
  it('429 efter båda försöken: omvägen hämtar products.json, och butiken läses den snabba vägen', async () => {
    const asked = [];
    const relayFetch = async (url) => { asked.push(url); return { ok: true, status: 200, text: JSON.stringify({ products: [prod('Takskruv')] }) }; };
    const res = await runStoreCascade({ origin: 'https://t.se', fetchText: shop429, relayFetch });
    expect(res.platform).toBe('shopify');
    expect(res.items.length).toBe(1);
    expect(asked).toEqual(['https://t.se/products.json?limit=50']);
    expect(res.notes).toEqual(expect.arrayContaining(['shopify:429:retry:4000', 'shopify:429:relay', 'shopify:429:recovered']));
  }, 15_000);
  it('omvägen svarar också 429: inget annat ändras, kaskaden går vidare som förut', async () => {
    const relayFetch = async () => ({ ok: false, status: 429, text: '' });
    const res = await runStoreCascade({ origin: 'https://t.se', fetchText: shop429, relayFetch });
    expect(res.platform).not.toBe('shopify');
    expect(res.notes).toContain('shopify:429:relay');
    expect(res.notes).not.toContain('shopify:429:recovered');
  }, 15_000);

  it('reservvägen märker när sidorna skickades till en annan marknad', async () => {
    const page = (name) => `<html lang="de"><head>${TONN_DE.match(/<link[^>]+>/g).join('')}
      <script type="application/ld+json">{"@type":"Product","name":"${name}","offers":{"price":"2.5","priceCurrency":"EUR"},"image":"https://cdn.x/a.jpg"}</script></head></html>`;
    const fetchText = async (url) => {
      if (url.includes('/products.json')) return { ok: false, status: 403, text: '' };
      if (url.endsWith('/sitemap.xml')) {
        return { ok: true, status: 200, text: `<urlset>${['a', 'b', 'c'].map((h) => `<url><loc>https://t.se/products/${h}</loc></url>`).join('')}</urlset>` };
      }
      const m = /https:\/\/t\.se\/products\/(\w+)/.exec(url);
      if (m) return { ok: true, status: 200, text: page(m[1]), finalUrl: `https://de.t.se/products/${m[1]}` };
      return { ok: false, status: 404, text: '' };
    };
    const res = await runStoreCascade({ origin: 'https://t.se', fetchText });
    expect(res.ok).toBe(true);
    expect(res.notes.some((x) => /^market:redirected:dex\d+$/.test(x))).toBe(true);
    expect(res.notes).toContain('hreflang:4');
  }, 20_000);
});
