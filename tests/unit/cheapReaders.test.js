// De billiga läsarna (kort `ingest-cheap-readers`): og-produkt och inbäddat
// sidtillstånd. Formerna nedan är avskrivna ur riktiga sidor 2026-11-03
// (ourlegacy.com, asket.com) och trimmade till det läsaren behöver.

import { describe, it, expect } from 'vitest';
import { ogProductFromHtml, extractEmbeddedProducts } from '../../supabase/functions/_shared/storeCrawl.js';
import { productFromPage } from '../../supabase/functions/_shared/storeCascade.js';

const centraNextPage = (products, seo = {}) => `<html><head>
<meta property="og:title" content="${seo.title || 'WORK SHOP'}"></head><body><h1>${seo.h1 || 'WORK SHOP'}</h1>
<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
  props: { pageProps: { pageProps: {
    seo: { title: 'STÜSSY CRESCENT DOWN WORKS', image: 'https://cdn.sanity.io/images/x/y.jpg', slug: 'stussy' },
    blocks: products.map((p) => ({ props: { product: p } })),
  } } },
})}</script></body></html>`;

const TIE = {
  name: 'TWISTED TIE', price: '190.00 EUR', priceAsNumber: 190, uri: 'twisted-tie-noir',
  href: '/twisted-tie-noir', variantName: 'Noir Bloom', product: '35520',
  media: { full: ['https://ourlegacy.centracdn.net/client/dynamic/images/1-big.jpg', 'https://ourlegacy.centracdn.net/client/dynamic/images/2-big.jpg'] },
};

describe('extractEmbeddedProducts — Centra på Next (__NEXT_DATA__)', () => {
  it('läser namn, pris med valuta, bilder, färg och länk', () => {
    const [p, ...rest] = extractEmbeddedProducts(centraNextPage([TIE]), 'https://www.ourlegacy.com/stussy');
    expect(rest).toHaveLength(0);
    expect(p.name).toBe('TWISTED TIE');
    expect(p.offers).toEqual({ price: '190.00', priceCurrency: 'EUR' });
    expect(p.image).toHaveLength(2);
    expect(p.color).toBe('Noir Bloom');
    expect(p.url).toBe('https://www.ourlegacy.com/twisted-tie-noir');
  });

  it('SEO-blocket (titel + bild + slug, inget pris) blir ALDRIG en produkt', () => {
    const out = extractEmbeddedProducts(centraNextPage([]), 'https://www.ourlegacy.com/');
    expect(out).toEqual([]);
  });

  it('en kategoriruta (namn + bild, inget pris) blir ingen produkt', () => {
    const html = `<script type="application/json">${JSON.stringify({ tiles: [{ name: 'Outerwear', image: 'https://x.com/images/a.jpg', slug: 'outerwear' }] })}</script>`;
    expect(extractEmbeddedProducts(html, 'https://x.com')).toEqual([]);
  });
});

describe('extractEmbeddedProducts — Centra råformat i window.__INITIAL_STATE__ (asket)', () => {
  const state = {
    application: { config: { big: 'x'.repeat(2000) } },
    ecommerce: { currency: 'SEK', products: { products: [
      {
        id: '5937', name: 'The Loose Jeans', brand: { name: 'ASKET' },
        description: '<p>A cornerstone of timeless style.</p>',
        categories: [{ name: 'Men', primary: false, categories: [{ name: 'Denim', primary: true, categories: [] }] }],
        localizations: { en: { uri: '/mens-loose-jeans-raw-denim' } },
        media: [{ type: 'image', sizes: { original: { url: 'https://images.asket.com/products/images/246-original.jpg' } } }],
        price: { id: 27, price: 1900, onSale: false },
      },
    ] } },
  };
  // Så som asket serverar det: JSON i en JSON-sträng, följt av fler satser.
  const html = `<script>window.__INITIAL_STATE__=${JSON.stringify(JSON.stringify(state))};window.__OTHER__=1;</script>`;

  it('avkodar dubbelkodat tillstånd och läser hela produkten', () => {
    const [p] = extractEmbeddedProducts(html, 'https://www.asket.com/en-se/mens');
    expect(p.name).toBe('The Loose Jeans');
    expect(p.offers).toEqual({ price: '1900', priceCurrency: 'SEK' }); // valutan från sidan
    expect(p.category).toBe('Men > Denim');
    expect(p.brand).toBe('ASKET');
    expect(p.description).toBe('A cornerstone of timeless style.');
    expect(p.url).toBe('https://www.asket.com/mens-loose-jeans-raw-denim');
    expect(p.image[0]).toBe('https://images.asket.com/products/images/246-original.jpg');
  });
});

describe('ogProductFromHtml', () => {
  it('og:type=product med pris och bild blir en produkt', () => {
    const html = `<meta property="og:type" content="product"><meta property="og:title" content="Ullkofta &amp; mössa">
      <meta property="og:image" content="https://x.se/a.jpg"><meta property="product:price:amount" content="1290,00">
      <meta property="product:price:currency" content="SEK">`;
    expect(ogProductFromHtml(html)).toEqual({
      '@type': 'Product', name: 'Ullkofta & mössa', image: ['https://x.se/a.jpg'],
      offers: { price: '1290.00', priceCurrency: 'SEK' },
    });
  });

  // hay.com 2026-12-09: varumärkessajt utan JSON-LD och utan pris, men varje produktsida
  // säger og:type=product.group (OG:s egna undertyper: product.group, product.item).
  it('og:type=product.group med bild blir en produkt utan pris', () => {
    const html = `<meta property="og:type" content="product.group"><meta property="og:title" content="Common Floor Lamp Base">
      <meta property="og:image" content="https://www.hay.com/a.jpg"><meta property="og:description" content="A series of lamp bases">`;
    expect(ogProductFromHtml(html)).toEqual({
      '@type': 'Product', name: 'Common Floor Lamp Base', image: ['https://www.hay.com/a.jpg'], description: 'A series of lamp bases',
    });
  });

  it('og:type som bara börjar likt (productions) är ingen produkt', () => {
    const html = '<meta property="og:type" content="productions"><meta property="og:title" content="X"><meta property="og:image" content="https://x.se/a.jpg">';
    expect(ogProductFromHtml(html)).toBe(null);
  });

  it('en vanlig sida (og:type=website, inget pris) är ingen produkt', () => {
    const html = '<meta property="og:type" content="website"><meta property="og:title" content="Start"><meta property="og:image" content="https://x.se/a.jpg">';
    expect(ogProductFromHtml(html)).toBe(null);
  });
});

describe('productFromPage — JSON-LD vinner, tillståndet väljer sidans produkt', () => {
  it('JSON-LD går före allt annat', () => {
    const html = `<script type="application/ld+json">{"@type":"Product","name":"LD","image":"https://x.se/a.jpg"}</script>${centraNextPage([TIE])}`;
    expect(productFromPage(html, 'https://x.se/p').__source).toBe('ld');
  });

  it('flera produkter i tillståndet: den vars namn matchar sidans rubrik, inte den första', () => {
    const other = { ...TIE, name: 'OTHER BAG', uri: 'other' };
    const html = centraNextPage([other, TIE], { title: 'Twisted Tie | Our Legacy' });
    const p = productFromPage(html, 'https://x.se/p');
    expect(p.__source).toBe('embedded');
    expect(p.name).toBe('TWISTED TIE');
  });

  it('flera produkter och ingen matchar rubriken: ingen gissning', () => {
    const other = { ...TIE, name: 'OTHER BAG', uri: 'other' };
    const html = centraNextPage([other, TIE], { title: 'Journal' });
    expect(productFromPage(html, 'https://x.se/p')).toBe(null);
  });
});
