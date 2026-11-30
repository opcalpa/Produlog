// Listningsläsaren i capture-site (kort `ingest-brand-book-floor`). Fallen är
// mätta 2026-11-03 med tools/listing-probe.mjs mot riktiga butiker.

import { describe, it, expect } from 'vitest';
import {
  pickChapterLinks, cleanTileName, parsePriceText, imageUpgradeCandidates, PRICE_RE,
  chapterOrder, spreadChapters, chapterLabel,
  tilesToProducts, isRootPath, cleanSiteName,
} from '../../functions/api/capture-site.js';

describe('pickChapterLinks — navigationens kapitel, bäst först', () => {
  const VANBRUUN = [
    { label: 'BOKA EN KONSULTATION', href: 'https://vanbruun.com/sv-se/boka' },
    { label: 'Solitärringar', href: 'https://vanbruun.com/sv-se/f%C3%B6rlovningsringar/solit%C3%A4rringar' },
    { label: 'ALLA FÖRLOVNINGSRINGAR', href: 'https://vanbruun.com/sv-se/f%C3%B6rlovningsringar' },
    { label: 'Hur det fungerar', href: 'https://vanbruun.com/sv-se/hur-det-fungerar' },
    { label: 'Begär en offert', href: 'https://vanbruun.com/sv-se/offert' },
    { label: 'Instagram', href: 'https://instagram.com/vanbruun' },
    { label: 'Hem', href: 'https://vanbruun.com/sv-se/' },
  ];

  it('"Alla X" först, sedan butikens egen ordning; bokning, hjälp och andra värdar bort', () => {
    const picked = pickChapterLinks(VANBRUUN, 'https://vanbruun.com/sv-se/', 4);
    expect(picked.map((p) => p.label)).toEqual(['ALLA FÖRLOVNINGSRINGAR', 'Solitärringar']);
  });

  it('startsidan själv och länkar med fler än fyra ord är inga kapitel', () => {
    const picked = pickChapterLinks([
      { label: 'Shop', href: 'https://x.com/' },
      { label: 'Read the story of how we started', href: 'https://x.com/story-start' },
      { label: 'Bags', href: 'https://x.com/bags' },
    ], 'https://x.com/');
    expect(picked.map((p) => p.label)).toEqual(['Bags']);
  });
});

describe('cleanTileName', () => {
  it.each([
    ['CELESTE FRÅN', 'Celeste'],
    ['Stockholm Lightweight Zip Matte Raincoat 2 600 SEK 1 950 SEK', 'Stockholm Lightweight Zip Matte Raincoat'],
    ['Pajala Parka', 'Pajala Parka'],
    ['from Neo Backpack', 'Neo Backpack'],
    ['iPhone 18 Pro Case', 'iPhone 18 Pro Case'],
    ['Hemd kr 499,-', 'Hemd'],
    ['Vas €29 – €49', 'Vas'],
  ])('%s → %s', (raw, want) => expect(cleanTileName(raw)).toBe(want));
});

describe('parsePriceText', () => {
  it.each([
    ['9 900 SEK', { price: '9900', currency: 'SEK' }],
    ['€59', { price: '59', currency: 'EUR' }],
    ['fr. 1 400 kr', { price: '1400', currency: 'SEK' }],
    ['1.290,00 €', { price: '1290.00', currency: 'EUR' }],
    ['$1,250.50', { price: '1250.50', currency: 'USD' }],
  ])('%s', (raw, want) => expect(parsePriceText(raw)).toEqual(want));

  it('ingen siffra → null', () => expect(parsePriceText('Slutsåld')).toBe(null));

  // Mätt 2026-11-30: Norge och Danmark gav noll produkter, valutakod före
  // beloppet och ¥ ₹ ₩ zł Kč Ft lästes inte alls.
  it.each([
    ['kr 499,-', 'https://butik.no/', { price: '499', currency: 'NOK' }],
    ['kr. 1.299', 'https://butik.dk/', { price: '1299', currency: 'DKK' }],
    ['2 499:-', 'https://www.careofcarl.se/sv', { price: '2499', currency: 'SEK' }],
    ['499 kr', '', { price: '499', currency: 'SEK' }],
    ['CHF 89.00', '', { price: '89.00', currency: 'CHF' }],
    ['Fr. 89.–', '', { price: '89', currency: 'CHF' }],
    ['1 299 Kč', '', { price: '1299', currency: 'CZK' }],
    ['¥12,000', '', { price: '12000', currency: 'JPY' }],
    ['R$ 199,90', '', { price: '199.90', currency: 'BRL' }],
    ['499 kr 399 kr', '', { price: '399', currency: 'SEK' }],
    ['€29 – €49', '', { price: '29', currency: 'EUR' }],
  ])('%s (%s)', (raw, hint, want) => expect(parsePriceText(raw, hint)).toEqual(want));
});

describe('PRICE_RE — kortet hittas via sitt pris, i alla länders form', () => {
  it.each([
    '499 kr', '1 299 kr', '2 499:-', 'Från 199 kr', 'SEK 499', '499 SEK', '499,00 kr',
    'kr 499', 'kr 499,-', '499,-', 'NOK 499', '499 kr.', 'DKK 1.299,00', 'kr. 1.299',
    '49,95 €', '€49.95', '€ 49,95', 'EUR 49,95', '£45', '$120.00', 'US$ 120', '$120 USD', 'From £45', 'CA$ 89',
    'CHF 89.00', '89.00 CHF', "CHF 1'299.00", 'Fr. 89.–', '199 zł', '1 299 Kč', '12 990 Ft', 'ab 49,95 €',
    '¥12,000', '₹1,999', 'R$ 199,90', 'A$89', '₩45,000', '12 000 ₽',
    '499 kr 399 kr', '€29 – €49', 'Rea 399 kr',
  ])('pris: %s', (s) => expect(PRICE_RE.test(s)).toBe(true));

  it.each([
    '3 pcs', '100 ml', '42', 'Size 42', '2026', '4.5 av 5', 'Kaffe 1', '-20%', '12 st',
    '50 cl', '1 kg', 'EU 42', 'Pack of 3', '1 299', 'Nyhet', 'No. 5', 'iPhone 18 Pro',
  ])('inte pris: %s', (s) => expect(PRICE_RE.test(s)).toBe(false));
});

describe('imageUpgradeCandidates — storleken bor i adressen', () => {
  it('vanbruun: sökvägssegmentet 304 → 1600 (mätt 200 OK)', () => {
    expect(imageUpgradeCandidates('https://vanbruun.com/__media-service/img/product/304/celeste-wg.jpg'))
      .toEqual(['https://vanbruun.com/__media-service/img/product/1600/celeste-wg.jpg']);
  });

  it('imgix/Next: w= höjs och h= stryks', () => {
    const [c] = imageUpgradeCandidates('https://x.imgix.net/a.jpg?auto=format&w=320&h=400');
    expect(new URL(c).searchParams.get('w')).toBe('1600');
    expect(new URL(c).searchParams.has('h')).toBe(false);
  });

  it('Shopify-suffix _600x → originalet', () => {
    expect(imageUpgradeCandidates('https://cdn.shopify.com/s/files/1/a_600x.jpg'))
      .toEqual(['https://cdn.shopify.com/s/files/1/a.jpg']);
  });

  it('redan stor eller utan mönster → inga kandidater', () => {
    expect(imageUpgradeCandidates('https://x.com/images/a.jpg')).toEqual([]);
    expect(imageUpgradeCandidates('https://x.com/a.jpg?w=2000')).toEqual([]);
  });
});

describe('tilesToProducts', () => {
  it('kort → JSON-LD-produkter med kapitlet som kategori, dubbletter och bildlösa bort', () => {
    const out = tilesToProducts([
      { name: 'CELESTE FRÅN', price: '9 900 SEK', image: 'https://v.com/304/celeste.jpg', href: 'https://v.com/celeste' },
      { name: 'Celeste', price: '9 900 SEK', image: 'https://v.com/304/celeste2.jpg', href: 'https://v.com/celeste-2' },
      { name: 'Utan bild', price: '100 SEK', image: '', href: 'https://v.com/x' },
    ], 'Solitärringar');
    expect(out).toEqual([{
      '@type': 'Product', name: 'Celeste', image: ['https://v.com/304/celeste.jpg'], url: 'https://v.com/celeste',
      offers: { price: '9900', priceCurrency: 'SEK' }, category: 'Solitärringar',
    }]);
  });
});

describe('isRootPath', () => {
  it.each([
    ['https://vanbruun.com/sv-se/', true],
    ['https://bellroy.com', true],
    ['https://vanbruun.com/sv-se/vigselringar/man/platina', false],
  ])('%s → %s', (u, want) => expect(isRootPath(u)).toBe(want));
});

describe('cleanSiteName', () => {
  it.each([
    ['VANBRUUN', 'Vanbruun'],
    ['Bellroy', 'Bellroy'],
    ['Köp exklusiva smycken och diamanter online', ''],
    ['', ''],
  ])('%s → %s', (raw, want) => expect(cleanSiteName(raw)).toBe(want));
});

// 2026-11-30: en startsida ger en katalog spridd över butikens kategorier.
describe('chapterOrder — kategorier först, kampanjer sist', () => {
  it('"Se alla kläder" är kategorin Kläder; kampanjer och samma sida sorterad annorlunda sist eller bort', () => {
    const out = chapterOrder([
      { label: 'Se alla nyheter', href: 'https://c.se/sv/senast-inkommet', all: true },
      { label: 'Se alla kläder', href: 'https://c.se/sv/klader', all: true },
      { label: 'Black Friday', href: 'https://c.se/sv/bf', all: false },
      { label: 'Skor', href: 'https://c.se/sv/skor', all: false },
      { label: 'Kläder', href: 'https://c.se/sv/klader?sort=date', all: false },
      { label: 'Shop all', href: 'https://c.se/all', all: true },
    ]);
    expect(out.map((l) => l.label)).toEqual(['Kläder', 'Skor', 'Shop all', 'Nyheter', 'Black Friday']);
  });
});

describe('spreadChapters — jämnt ur varje kapitel, högst 24', () => {
  const tiles = (pre, n) => Array.from({ length: n }, (_, i) => ({ name: `${pre} ${i + 1}`, price: '100 kr', image: `https://x.se/${pre}${i}.jpg`, href: `https://x.se/${pre}/${i}` }));
  it('tre kapitel → 8 ur var och en, kapitlet som kategori', () => {
    const { products, total } = spreadChapters([
      { label: 'Kläder', href: 'https://x.se/k', tiles: tiles('Jacka', 40) },
      { label: 'Skor', href: 'https://x.se/s', tiles: tiles('Sko', 40) },
      { label: 'Väskor', href: 'https://x.se/v', tiles: tiles('Väska', 5) },
    ]);
    expect(products).toHaveLength(21);
    expect(products.filter((p) => p.category === 'Kläder')).toHaveLength(8);
    expect(products.filter((p) => p.category === 'Väskor')).toHaveLength(5);
    expect(total).toBe(85);
  });
  it('ett kapitel → upp till 24; samma produkt i två kapitel bara en gång', () => {
    expect(spreadChapters([{ label: 'A', href: 'https://x.se/a', tiles: tiles('A', 40) }]).products).toHaveLength(24);
    const twice = spreadChapters([
      { label: 'A', href: 'https://x.se/a', tiles: tiles('Delad', 3) },
      { label: 'B', href: 'https://x.se/b', tiles: tiles('Delad', 3) },
    ]);
    expect(twice.products).toHaveLength(3);
  });
});

describe('chapterLabel', () => {
  it.each([
    [{ label: 'Kläder', href: 'https://x.se/klader' }, 'Kläder'],
    [{ label: '.', href: 'https://www.ganni.com/dk/ganni-favourites' }, 'Ganni favourites'],
  ])('%o → %s', (link, want) => expect(chapterLabel(link)).toBe(want));
});
