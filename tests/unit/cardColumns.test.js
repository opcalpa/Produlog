import { describe, it, expect } from 'vitest';
import {
  NAME_PATTERNS,
  SKU_PATTERNS,
  skuColumnIndex,
  isPriceName,
  isPriceHeader,
  isDescriptionHeader,
  descriptionColumnIndex,
  priceColumnIndex,
  isWholesaleName,
  isWholesaleHeader,
  wholesalePriceColumnIndex,
  priceCellSourceIndex,
  renderPriceColumnIndex,
  isCategoryName,
  isCategoryHeader,
  placeholderInitial,
  nameColumnIndex,
  fallbackNameIndex,
} from '../../src/utils/cardColumns.js';

// cardColumns is the SINGLE source for "which column is the name / the SKU /
// the price". Every time a module grew its own local copy of one of these
// picks, the two copies drifted and a catalog silently rendered the wrong
// thing — a card titled "LMP-005", a price that vanished from add_product, a
// card titled "349". That class has hit four times, which is why it is one of
// only two things this repo unit-tests at all.
//
// Each case below is written from a real header set, not from the regex.

const h = (name, extra = {}) => ({ name, ...extra });

describe('NAME_PATTERNS — the product-name synonyms', () => {
  it.each([
    'Namn', 'namn', 'Produktnamn', 'Artikelnamn', 'Product', 'Product Name',
    'Title', 'Titel', 'Item', 'Produkt', 'Ben', 'Ben.', 'Benämning',
    'Benamning', 'Artikelbenämning', 'Beteckning',
  ])('matches %s', (name) => {
    expect(NAME_PATTERNS.test(name)).toBe(true);
  });

  // "Produkt" is the one that caused cowork 2026-08-18 F7: CatalogPage had a
  // local /name/i-only pick, missed it, and fell through to the SKU column.
  it('matches "Produkt" — the miss that titled every card with its SKU', () => {
    expect(NAME_PATTERNS.test('Produkt')).toBe(true);
  });

  it.each(['Beskrivning', 'Description', 'Article', 'Kategori', 'Pris'])(
    'does not match %s',
    (name) => { expect(NAME_PATTERNS.test(name)).toBe(false); },
  );

  it('is anchored — a name pattern inside a longer header does not match', () => {
    expect(NAME_PATTERNS.test('Namn på leverantör')).toBe(false);
  });
});

describe('SKU_PATTERNS — never a good product title', () => {
  it.each([
    'SKU', 'sku', 'Artikel', 'Artikelnr', 'Artikelnr.', 'Artikelnummer',
    'ArtNr', 'Artnr', 'Art.nr', 'Art. nr.', 'Art nr', 'Item No', 'Item Number',
    'EAN', 'GTIN', 'ID',
  ])('matches %s', (name) => {
    expect(SKU_PATTERNS.test(name)).toBe(true);
  });

  it.each(['Nr', 'Antal', 'Namn', 'Leverantörsartikel'])(
    'does not match %s',
    (name) => { expect(SKU_PATTERNS.test(name)).toBe(false); },
  );
});

describe('isPriceName / isPriceHeader — the union list', () => {
  it.each([
    'Pris', 'pris', 'Price', 'Retail Price (SEK)', 'MSRP', 'RRP', 'Cost',
    'Kostnad', 'Amount', 'Belopp', 'Sum', 'Retail',
  ])('matches %s', (name) => {
    expect(isPriceName(name)).toBe(true);
  });

  // Swedish compounds ride the trailing-`pris` rule, not the stem list. This
  // is the case an anchored regex would miss and a price would vanish.
  it.each(['Utpris', 'Inpris', 'Rek. pris', 'Cirkapris', 'Listpris'])(
    'matches the Swedish compound %s',
    (name) => { expect(isPriceName(name)).toBe(true); },
  );

  it.each(['Namn', 'Artikel', 'Kategori', 'Antal'])(
    'does not match %s',
    (name) => { expect(isPriceName(name)).toBe(false); },
  );

  it('handles a missing / blank name without throwing', () => {
    expect(isPriceName(undefined)).toBe(false);
    expect(isPriceName('   ')).toBe(false);
    expect(isPriceHeader(null)).toBe(false);
  });

  // The whole reason the header TYPE is checked first: import inference leaves
  // sparse columns untyped, and an "Amount" column with many empty cells then
  // rendered as a price via formatCell but was invisible to add_product.
  it('an explicit type:price wins even when the name says nothing', () => {
    expect(isPriceHeader(h('Kolumn 4', { type: 'price' }))).toBe(true);
  });

  it('finds the first price column in a header row', () => {
    expect(priceColumnIndex([h('Artikel'), h('Ben.'), h('Pris')])).toBe(2);
    expect(priceColumnIndex([h('Artikel'), h('Ben.')])).toBe(-1);
    expect(priceColumnIndex(null)).toBe(-1);
  });
});

describe('wholesale detection — linesheet mode', () => {
  it.each(['Inpris', 'Inköpspris', 'Inkopspris', 'Grossistpris', 'Grossist', 'Wholesale', 'Trade', 'B2B'])(
    'reads %s as wholesale',
    (name) => { expect(isWholesaleName(name)).toBe(true); },
  );

  it.each(['Utpris', 'Pris', 'Retail', 'MSRP'])(
    'does not read %s as wholesale',
    (name) => { expect(isWholesaleName(name)).toBe(false); },
  );

  it('a wholesale header must ALSO be a price header', () => {
    // "Trade" alone is not a price column, so it must not be picked as one.
    expect(isWholesaleHeader(h('Trade'))).toBe(false);
    expect(isWholesaleHeader(h('Inpris'))).toBe(true);
    expect(isWholesaleHeader(h('Trade', { type: 'price' }))).toBe(true);
  });

  it('finds the wholesale column', () => {
    expect(wholesalePriceColumnIndex([h('Ben.'), h('Inpris'), h('Utpris')])).toBe(1);
    expect(wholesalePriceColumnIndex([h('Ben.'), h('Utpris')])).toBe(-1);
  });
});

describe('renderPriceColumnIndex — which price a catalog actually shows', () => {
  // A sheet that lists the purchase price BEFORE the retail price is the
  // normal Swedish ERP export shape. Picking "first price column" would leak
  // what the brand paid into a customer-facing catalog.
  const erp = [h('Artikel'), h('Ben.'), h('Inpris'), h('Utpris')];

  it('retail mode skips the wholesale column even when it comes first', () => {
    expect(renderPriceColumnIndex(erp, undefined)).toBe(3);
    expect(renderPriceColumnIndex(erp, 'retail')).toBe(3);
    // …which is NOT what the naive first-price pick returns:
    expect(priceColumnIndex(erp)).toBe(2);
  });

  it('wholesale mode picks the wholesale column', () => {
    expect(renderPriceColumnIndex(erp, 'wholesale')).toBe(2);
  });

  it('wholesale mode falls back to the retail price rather than rendering nothing', () => {
    const noWholesale = [h('Ben.'), h('Pris')];
    expect(renderPriceColumnIndex(noWholesale, 'wholesale')).toBe(1);
  });

  it('a sheet with only a wholesale column still renders it in retail mode', () => {
    expect(renderPriceColumnIndex([h('Ben.'), h('Inpris')], 'retail')).toBe(1);
  });

  it('returns -1 for a priceless sheet', () => {
    expect(renderPriceColumnIndex([h('Ben.'), h('Färg')], 'wholesale')).toBe(-1);
    expect(renderPriceColumnIndex(null, 'retail')).toBe(-1);
  });
});

describe('priceCellSourceIndex — the value-level wholesale swap', () => {
  const erp = [h('Artikel'), h('Ben.'), h('Inpris'), h('Utpris')];

  it('retail mode is the identity — every slot reads its own column', () => {
    for (let i = 0; i < erp.length; i++) {
      expect(priceCellSourceIndex(i, erp, 'retail')).toBe(i);
    }
  });

  // cowork R6b: a card rendered retail big AND wholesale small at the same
  // time. The fix swaps the VALUE into the existing slot instead of adding a
  // second slot, so the price can never render twice or disappear.
  it('wholesale mode reads the wholesale value into the retail slot', () => {
    expect(priceCellSourceIndex(3, erp, 'wholesale')).toBe(2);
  });

  it('leaves the wholesale slot itself alone (no self-swap)', () => {
    expect(priceCellSourceIndex(2, erp, 'wholesale')).toBe(2);
  });

  it('never touches a non-price column', () => {
    expect(priceCellSourceIndex(1, erp, 'wholesale')).toBe(1);
  });

  it('keeps the retail value when the sheet has no wholesale column', () => {
    const noWholesale = [h('Ben.'), h('Pris')];
    expect(priceCellSourceIndex(1, noWholesale, 'wholesale')).toBe(1);
  });
});

describe('category detection', () => {
  it.each(['Kategori', 'Kategorier', 'Category', 'Categories', 'Kateg', 'Grupp', 'Group', 'Section', 'Sub'])(
    'matches %s',
    (name) => { expect(isCategoryName(name)).toBe(true); },
  );

  it.each(['Namn', 'Pris', 'Artikel'])(
    'does not match %s',
    (name) => { expect(isCategoryName(name)).toBe(false); },
  );

  it('an explicit type:category wins over the name', () => {
    expect(isCategoryHeader(h('Avdelning', { type: 'category' }))).toBe(true);
    expect(isCategoryHeader(h('Avdelning'))).toBe(false);
    expect(isCategoryHeader(null)).toBe(false);
  });
});

describe('placeholderInitial — a nameless product must never read as broken', () => {
  // Vanessa death-sin 3 (cowork R7 finding 2): a "?" on a Luxury Noir card
  // read as a bug, not as luxury.
  it('never returns a question mark', () => {
    for (const [name, sku] of [['Vas', 'V-1'], ['', 'LMP-005'], ['', ''], ['  ', '  '], [null, null]]) {
      expect(placeholderInitial(name, sku)).not.toBe('?');
    }
  });

  it('prefers the name initial, uppercased', () => {
    expect(placeholderInitial('vas', 'LMP-005')).toBe('V');
  });

  it('falls back to the first alphanumeric of the SKU', () => {
    expect(placeholderInitial('', 'LMP-005')).toBe('L');
    expect(placeholderInitial('', '-/-9x')).toBe('9');
  });

  it('handles Swedish letters', () => {
    expect(placeholderInitial('östen', '')).toBe('Ö');
    expect(placeholderInitial('', 'äpple')).toBe('Ä');
  });

  it('falls back to the neutral diamond when there is nothing at all', () => {
    expect(placeholderInitial('', '')).toBe('◇');
    expect(placeholderInitial('   ', '-/-')).toBe('◇');
  });
});

describe('nameColumnIndex — the canonical product-title pick', () => {
  // This one pick drives the card title, the sidebar label, the product
  // filter AND what Kaisa is told the product is called. When it is wrong,
  // it is wrong in four places at once.

  it('prefers a real name column over everything else', () => {
    expect(nameColumnIndex([h('Artikel'), h('Ben.'), h('Pris')])).toBe(1);
    expect(nameColumnIndex([h('SKU'), h('Produkt'), h('Pris')])).toBe(1);
  });

  it('finds the name column even when it is not first', () => {
    expect(nameColumnIndex([h('Artikel'), h('Kategori'), h('Beteckning')])).toBe(2);
  });

  it('falls back to the first text column that is not an article number', () => {
    // No name synonym here — "Beskrivning" is the only honest title left.
    expect(nameColumnIndex([h('Artikel'), h('Beskrivning')])).toBe(1);
  });

  // The card-titled-"349" class (cowork R6b) — fallbackNameIndex was fixed for
  // it, but the canonical pick is the one the catalog, the sidebar, the filter
  // and the agent all call.
  it('never titles a product with its PRICE when another text column exists', () => {
    const untypedPrice = [h('Artikel'), h('Pris'), h('Beskrivning')];
    expect(nameColumnIndex(untypedPrice)).toBe(2);
  });

  it('never titles a product with its price even when the price is the only alternative to a code', () => {
    // Codes + price only. A SKU title is honest; "349" is not.
    expect(nameColumnIndex([h('SKU'), h('EAN'), h('Pris')])).toBe(0);
    expect(nameColumnIndex([h('SKU'), h('EAN'), h('Pris', { type: 'price' })])).toBe(0);
  });

  it('skips non-text columns', () => {
    expect(nameColumnIndex([h('Bild', { type: 'image-library' }), h('Ben.')])).toBe(1);
  });

  it('returns -1 rather than inventing a column', () => {
    expect(nameColumnIndex([])).toBe(-1);
    expect(nameColumnIndex(null)).toBe(-1);
  });
});

describe('fallbackNameIndex — the last-resort pick agrees with nameColumnIndex', () => {
  const headers = [h('SKU'), h('Beskrivning'), h('Pris')];

  it('skips article-number and price candidates', () => {
    expect(fallbackNameIndex([0, 1, 2], headers)).toBe(1);
  });

  it('keeps the first candidate when every option is a code or a price', () => {
    expect(fallbackNameIndex([0, 2], headers)).toBe(0);
  });

  // Namn och artikelnummer dolda, priset kvar: kortet visade "189 KR" två
  // gånger (Calle 2026-12-15). Ett pris är aldrig ett namn.
  it('never falls back to the price, even when it is the only candidate', () => {
    expect(fallbackNameIndex([2], headers)).toBe(null);
    expect(fallbackNameIndex([2], [h('SKU'), h('Beskrivning'), h('Pris', { type: 'price' })])).toBe(null);
  });

  it('returns null for no candidates', () => {
    expect(fallbackNameIndex([], headers)).toBe(null);
    expect(fallbackNameIndex(undefined, headers)).toBe(null);
  });

  // The two picks are siblings; when they disagree the catalog and whatever
  // called the fallback show different titles for the same product. That
  // disagreement IS the four-times bug class.
  it('agrees with nameColumnIndex on the same header set', () => {
    const sets = [
      [h('Artikel'), h('Ben.'), h('Pris')],
      [h('SKU'), h('Beskrivning'), h('Pris')],
      [h('Artikel'), h('Pris'), h('Beskrivning')],
    ];
    for (const hs of sets) {
      const all = hs.map((_, i) => i);
      expect(fallbackNameIndex(all, hs)).toBe(nameColumnIndex(hs));
    }
  });
});

describe('isDescriptionHeader — EN regel, svenska namn inkluderade', () => {
  // 🔑 "Beskrivning" är namnet VÅR EGEN import ger kolumnen, och korten hittade
  // den aldrig: två renderare letade var för sig efter "desc". Svenska kataloger
  // renderade aldrig en beskrivning, och det lästes som platsbrist.
  it('känner igen svenska och engelska beskrivningskolumner', () => {
    for (const name of ['Beskrivning', 'beskrivning', 'Kort beskrivning', 'Description', 'Product description', 'About', 'Details', 'Produkttext', 'Om produkten', 'Brödtext']) {
      expect(isDescriptionHeader({ name }), name).toBe(true);
    }
  });
  it('tar inte namn, SKU, pris eller kategori för en beskrivning', () => {
    for (const name of ['Produktnamn', 'Name', 'SKU', 'Pris', 'Price', 'Kategori 1', 'Bild', 'Material', 'Färg']) {
      expect(isDescriptionHeader({ name }), name).toBe(false);
    }
    expect(isDescriptionHeader(null)).toBe(false);
  });
  it('descriptionColumnIndex hittar första', () => {
    expect(descriptionColumnIndex([{ name: 'SKU' }, { name: 'Produktnamn' }, { name: 'Beskrivning' }])).toBe(2);
    expect(descriptionColumnIndex([{ name: 'SKU' }])).toBe(-1);
  });
});

// Kort `datatable-sku-canonical`: tabellen och katalogen svarar samma sak om
// vilken kolumn som är SKU — den kolumnen driver bildkopplingen och
// dubblettvarningen.
describe('skuColumnIndex', () => {
  it('hittar svenska och förkortade namn, inte bara sku/artikelnr', () => {
    expect(skuColumnIndex([{ name: 'Namn' }, { name: 'Artikel' }])).toBe(1);
    expect(skuColumnIndex([{ name: 'Namn' }, { name: 'Art.nr' }])).toBe(1);
    expect(skuColumnIndex([{ name: 'SKU ' }])).toBe(0);
    expect(skuColumnIndex([{ name: 'Artikelnummer' }])).toBe(0);
  });
  it('-1 utan SKU-kolumn eller rubriker', () => {
    expect(skuColumnIndex([{ name: 'Namn' }, { name: 'Pris' }])).toBe(-1);
    expect(skuColumnIndex(undefined)).toBe(-1);
    expect(skuColumnIndex([{}, null])).toBe(-1);
  });
  it('dubblettvarningen ser en "Artikel"-kolumn', async () => {
    const { findDuplicateSkus } = await import('../../src/lib/skuBuilder');
    const headers = [{ name: 'Namn' }, { name: 'Artikel' }];
    const rows = [{ cells: ['A', 'X1'] }, { cells: ['B', 'X1'] }, { cells: ['C', 'X2'] }];
    expect([...findDuplicateSkus(rows, skuColumnIndex(headers))]).toEqual(['X1']);
  });
});
