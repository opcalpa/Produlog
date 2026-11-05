import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { chaptersCarry, CHAPTERS_CARRY_SHARE } from '../../src/lib/grouping.js';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';
import { storeToTable } from '../../src/agent/sourceAdapters/storeProducts.js';

// Kort `chapters-thin-pack-rules`, R0: en färsk import grupperar bara när
// kapitlen bär det, mätt i RADER mot katalogens egen layout (Calles villkor).

const HEADERS = [{ name: 'Name' }, { name: 'Category', type: 'category', role: 'category-1' }];
const rowsOf = (sizes) => sizes.flatMap((n, c) => Array.from({ length: n }, (_, i) => ({ cells: [`P${c}-${i}`, `Kat ${c}`] })));

describe('chaptersCarry: regeln', () => {
  it('Björk-formen (7 kapitel, 14 produkter, ingen fyller en rad) bär inte', () => {
    const r = chaptersCarry(HEADERS, rowsOf([1, 1, 2, 2, 2, 3, 3]), { perRow: 4 });
    expect(r).toMatchObject({ carry: false, chapters: 7, products: 14, share: 0 });
  });

  it('eytys-formen (1,1,9,13) bär: det är produkterna som räknas, inte kapitlen', () => {
    expect(chaptersCarry(HEADERS, rowsOf([1, 1, 9, 13]), { perRow: 4 }).carry).toBe(true);
  });

  it('samma kapitel bär eller inte beroende på layoutens kort per rad', () => {
    const rows = rowsOf([3, 3, 3]);
    expect(chaptersCarry(HEADERS, rows, { perRow: 2 }).carry).toBe(true);
    expect(chaptersCarry(HEADERS, rows, { perRow: 3 }).carry).toBe(true);
    expect(chaptersCarry(HEADERS, rows, { perRow: 4 }).carry).toBe(false);
  });

  it.each([2, 3, 4, 5, 6])('matrisen: %i per rad × {1, 3, 5, perRow+1} per kapitel', (perRow) => {
    for (const size of [1, 3, 5, perRow + 1]) {
      const r = chaptersCarry(HEADERS, rowsOf([size, size, size]), { perRow });
      expect(r.carry).toBe(size >= perRow);
    }
  });

  it('tröskeln: 60 % av produkterna i fyllda kapitel bär', () => {
    expect(CHAPTERS_CARRY_SHARE).toBe(0.6);
    expect(chaptersCarry(HEADERS, rowsOf([6, 1, 1, 1, 1]), { perRow: 4 }).carry).toBe(true); // 6/10
    expect(chaptersCarry(HEADERS, rowsOf([6, 1, 1, 1, 1, 1]), { perRow: 4 }).carry).toBe(false); // 6/11
  });

  it('tabell-layouten undantas: en produkt är redan en rad', () => {
    expect(chaptersCarry(HEADERS, rowsOf([1, 1, 1]), { perRow: 4, layout: 'table' }).carry).toBe(true);
  });

  it('utan kategorikolumn eller utan rader avgör regeln ingenting', () => {
    expect(chaptersCarry([{ name: 'Name' }], rowsOf([1, 1]), { perRow: 4 }).carry).toBe(true);
    expect(chaptersCarry(HEADERS, [], { perRow: 4 }).carry).toBe(true);
  });
});

// Mätningen som satte tröskeln, låst på de frusna butikerna (4 per rad =
// startläget). En ny läsare som ändrar en butiks kategorier ska synas här.
// [butik, kort per rad, bär?]. 3 per rad = Nordic Minimal, där prodprovet
// 2026-11-05 fällde 50 %-tröskeln på toteme (54 %).
const STORES = [
  ['asket.com', 4, true],     // 8, 8
  ['eytys.com', 4, true],     // 1, 1, 9, 13
  ['goatlane.com', 4, true],  // 1, 2, 3, 4, 6, 8
  ['toteme.com', 4, false],   // 11 kapitel på 24, bara ett fyller en rad
  ['asket.com', 3, true],
  ['eytys.com', 3, true],
  ['goatlane.com', 3, true],  // 88 %
  ['toteme.com', 3, false],   // 54 %: tio sidor för 24 produkter i prod
];

describe('chaptersCarry: de frusna butikerna', () => {
  it.each(STORES)('%s vid %i per rad → bär %s', async (host, perRow, want) => {
    const fx = JSON.parse(gunzipSync(readFileSync(`tests/fixtures/shell-stores/${host}.json.gz`)).toString('utf8'));
    const fetchText = async (url) => {
      const r = fx.recording[url];
      return r ? { ok: r.ok, status: r.status, text: r.text, finalUrl: r.finalUrl || url } : { ok: false, status: 404, text: '', finalUrl: url };
    };
    const res = await runStoreCascade({ origin: fx.origin, want: 24, fetchText, now: () => 0 });
    const { headers, rows } = storeToTable(res.items, res.platform, fx.origin, { currency: res.currency });
    expect(chaptersCarry(headers, rows, { perRow }).carry).toBe(want);
  });
});
