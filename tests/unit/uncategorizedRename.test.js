import { describe, it, expect, beforeEach, vi } from 'vitest';

// KORTET `cat-rename-uncategorized-noop` (Calle 2026-09-03).
//
// Calle markerade kapitelbandet "(UNCATEGORIZED)" i katalogen, skrev "Caps" i
// DATA ▸ NAME, och ingenting hände. Två oberoende rötter, båda TYSTA:
//
//   1. "(Uncategorized)" är en påhittad etikett, inte ett värde. Raderna bär en
//      TOM cell, så jämförelsen `'' === '(Uncategorized)'` gav noll träffar.
//   2. Kategorin saknade `colIndex`, kolumnuppslaget landade på strängen
//      "(Uncategorized)", och `renameCategoryValue` gjorde `if (colIdx < 0)
//      return` — utan att säga något.
//
// Testerna nedan fäller båda, plus den tystnad som gjorde dem svåra att se.

vi.mock('../../src/lib/cloudStorage', () => ({ saveStore: vi.fn(), loadStore: vi.fn() }));

import { uncategorizedBucket, productsInCategory, deriveCategories } from '../../src/utils/deriveCategories';

const headers = [
  { name: 'Produkt', type: 'text' },
  { name: 'Kategori', type: 'category' },
];
const rows = [
  { id: 1, cells: ['Tour Edition Navy', 'Sneakers'] },
  { id: 2, cells: ['Navy Canvas Cap', ''] },
  { id: 3, cells: ['Off-White Canvas Cap', '   '] }, // bara blanksteg = fortfarande tomt
  { id: 4, cells: ['Goat Signature Socks', ''] },
  { id: '_g', _groupHeader: true, cells: ['', ''] }, // kapitelrad, aldrig en produkt
];

describe('uncategorizedBucket — tomrummet bär sin sanning, inte sin etikett', () => {
  it('räknar de rader som faktiskt saknar kategori (och hoppar över kapitelrader)', () => {
    const b = uncategorizedBucket(headers, rows, 1, '(Uncategorized)');
    expect(b.count).toBe(3);
  });

  it('bär det VERKLIGA värdet i name och etiketten i display', () => {
    const b = uncategorizedBucket(headers, rows, 1, '(Uncategorized)');
    // ROT 1: hade name varit '(Uncategorized)' hade varje jämförelse mot
    // cellerna gett noll träffar — precis den nolla Calle såg i hjälptexten.
    expect(b.name).toBe('');
    expect(b.display).toBe('(Uncategorized)');
    expect(b.isUncategorized).toBe(true);
  });

  it('bär colIndex, så kolumnen går att hitta', () => {
    // ROT 2: utan den här blev kolumnuppslaget `headers[undefined]` och
    // omdöpningen en tyst retur.
    const b = uncategorizedBucket(headers, rows, 1, '(Uncategorized)');
    expect(b.colIndex).toBe(1);
    expect(headers[b.colIndex].name).toBe('Kategori');
  });

  it('delar nyckel med kapitelraden katalogen ritar (bild/beskrivning följer med)', () => {
    const b = uncategorizedBucket(headers, rows, 1, '(Uncategorized)');
    expect(b.key).toBe('Kategori::');
  });

  it('productsInCategory hittar rätt rader via bucketen', () => {
    const b = uncategorizedBucket(headers, rows, 1, '(Uncategorized)');
    const found = productsInCategory(rows.filter((r) => !r._groupHeader), b);
    expect(found.map((r) => r.id)).toEqual([2, 3, 4]);
  });

  it('returnerar null när kolumnen inte finns — aldrig ett hopdiktat objekt', () => {
    expect(uncategorizedBucket(headers, rows, 99, 'x')).toBeNull();
  });

  it('deriveCategories listar fortfarande INTE tomrummet som en kategori', () => {
    // Medvetet: ett tomt fält är ingen kategori. Bucketen är ett komplement,
    // inte en ändring av den regeln.
    const names = deriveCategories(headers, rows).map((c) => c.name);
    expect(names).toEqual(['Sneakers']);
  });
});

describe('renameCategoryValue — namnger tomrummet, och tiger aldrig', () => {
  let store;
  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();
    const mod = await import('../../src/store/useTableStore');
    store = mod.default;
    store.setState({
      headers,
      rows: rows.map((r) => ({ ...r, cells: [...r.cells] })),
      categoryImages: { 'Kategori::': 'https://x/tomrummet.jpg' },
      categoryDescriptions: {},
    });
  });

  it('ett tomt oldValue fyller de kategorilösa cellerna', () => {
    const res = store.getState().renameCategoryValue('Kategori', '', 'Caps');
    expect(res).toEqual({ ok: true, renamed: 3 });
    const cells = store.getState().rows.filter((r) => !r._groupHeader).map((r) => r.cells[1]);
    expect(cells).toEqual(['Sneakers', 'Caps', 'Caps', 'Caps']);
  });

  it('kategoribilden följer med tomrummet in i dess nya namn', () => {
    store.getState().renameCategoryValue('Kategori', '', 'Caps');
    const imgs = store.getState().categoryImages;
    expect(imgs['Kategori::Caps']).toBe('https://x/tomrummet.jpg');
    expect(imgs['Kategori::']).toBeUndefined();
  });

  it('en okänd kolumn ger en ORSAK, inte tystnad', () => {
    // Exakt det anrop den trasiga vägen gjorde: kolumnnamnet var etiketten.
    const res = store.getState().renameCategoryValue('(Uncategorized)', '(Uncategorized)', 'Caps');
    expect(res).toEqual({ ok: false, reason: 'column-not-found' });
  });

  it('tomt nytt namn och oförändrat namn har egna orsaker', () => {
    expect(store.getState().renameCategoryValue('Kategori', '', '   ')).toEqual({ ok: false, reason: 'empty-name' });
    expect(store.getState().renameCategoryValue('Kategori', 'Sneakers', 'Sneakers')).toEqual({ ok: false, reason: 'unchanged' });
  });

  it('rör aldrig kapitelrader', () => {
    store.getState().renameCategoryValue('Kategori', '', 'Caps');
    const gh = store.getState().rows.find((r) => r._groupHeader);
    expect(gh.cells[1]).toBe('');
  });
});
