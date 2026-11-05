import { describe, it, expect } from 'vitest';
import { shopifySizedUrl, shrinkShopifyImages } from '../../functions/api/render-pdf.js';

// Kort `pdf-export-size-regressed` (mätt 2026-11-05): Björk & Berries-PDF:en
// vägde 4,4 MB; produktbilder visade 171 px breda bäddades in i 768–2 250 px.

describe('shopifySizedUrl', () => {
  it('sätter width på cdn.shopify.com och behåller versionen', () => {
    const out = shopifySizedUrl('https://cdn.shopify.com/s/files/1/0029/files/a.png?v=17', 600);
    const u = new URL(out);
    expect(u.searchParams.get('width')).toBe('600');
    expect(u.searchParams.get('v')).toBe('17');
  });

  it('butikens egen /cdn/shop/ räknas som Shopify', () => {
    expect(shopifySizedUrl('https://www.shop.se/cdn/shop/files/x.jpg?v=1&width=4000', 2400)).toContain('width=2400');
  });

  it('allt annat lämnas orört', () => {
    expect(shopifySizedUrl('https://images.example.com/a.jpg', 600)).toBe('');
    expect(shopifySizedUrl('data:image/png;base64,AAA', 600)).toBe('');
    expect(shopifySizedUrl('http://cdn.shopify.com/a.jpg', 600)).toBe('');
    expect(shopifySizedUrl('https://cdn.shopify.com/s/files/doc.pdf', 600)).toBe('');
    expect(shopifySizedUrl('not a url', 600)).toBe('');
  });

  it('överlever att skickas som källtext in i sidan', () => {
    const fn = new Function(`return (${shopifySizedUrl.toString()})`)();
    expect(fn('https://cdn.shopify.com/s/files/a.jpg', 500)).toContain('width=500');
  });
});

describe('shrinkShopifyImages', () => {
  function fakeImg({ src, natural, shown }) {
    const listeners = {};
    const img = {
      currentSrc: src, src, naturalWidth: natural, offsetWidth: shown, srcsetRemoved: false,
      removeAttribute(name) { if (name === 'srcset') this.srcsetRemoved = true; },
      addEventListener(type, fn) { listeners[type] = fn; },
      fire(type) { listeners[type]?.(); },
    };
    return img;
  }

  it('hämtar om stora Shopify-bilder i tre gånger visad bredd, rör inte små eller främmande', async () => {
    const big = fakeImg({ src: 'https://cdn.shopify.com/s/files/a.jpg?v=1', natural: 2250, shown: 171 });
    const small = fakeImg({ src: 'https://cdn.shopify.com/s/files/b.jpg', natural: 600, shown: 171 });
    const other = fakeImg({ src: 'https://example.com/c.jpg', natural: 4000, shown: 171 });
    globalThis.document = { querySelectorAll: () => [big, small, other] };
    const p = shrinkShopifyImages(shopifySizedUrl);
    expect(big.src).toContain('width=600');
    expect(big.srcsetRemoved).toBe(true);
    big.fire('load');
    expect(await p).toBe(1);
    expect(small.src).toBe('https://cdn.shopify.com/s/files/b.jpg');
    expect(other.src).toBe('https://example.com/c.jpg');
    delete globalThis.document;
  });

  it('en lat bild som inte laddats än får taket och laddas direkt', async () => {
    const lazy = fakeImg({ src: 'https://cdn.shopify.com/s/files/a.png', natural: 0, shown: 171 });
    globalThis.document = { querySelectorAll: () => [lazy] };
    const p = shrinkShopifyImages(shopifySizedUrl);
    expect(lazy.src).toContain('width=600');
    expect(lazy.loading).toBe('eager');
    lazy.fire('load');
    expect(await p).toBe(1);
    delete globalThis.document;
  });

  it('misslyckad omhämtning ger originalet tillbaka', async () => {
    const big = fakeImg({ src: 'https://cdn.shopify.com/s/files/a.png', natural: 1536, shown: 171 });
    globalThis.document = { querySelectorAll: () => [big] };
    const p = shrinkShopifyImages(shopifySizedUrl);
    big.fire('error');
    await p;
    expect(big.src).toBe('https://cdn.shopify.com/s/files/a.png');
    delete globalThis.document;
  });
});

describe('källtexten som skickas in i sidan', () => {
  it('kör även när bundlern lagt in __name (wrangler keepNames)', async () => {
    const shrink = shrinkShopifyImages.toString().replace('const jobs = [];', 'const jobs = []; __name(() => 0, "x");');
    const expr = `(() => { var __name = (f) => f; return (${shrink})(${shopifySizedUrl.toString()}); })()`;
    globalThis.document = { querySelectorAll: () => [] };
    expect(await new Function(`return ${expr}`)()).toBe(0);
    delete globalThis.document;
  });
});
