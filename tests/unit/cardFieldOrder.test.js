import { describe, it, expect } from 'vitest';
import { resolveCardFieldOrder, reorderCardFields, resolveMinimalFieldSlots } from '../../src/utils/cardColumns';

// The card order is a CATALOG rule with three forms (smart / table / explicit).
// The explicit form stores column IDs rather than indexes, because the table is
// itself reorderable and renameable — an index-based order would silently
// reshuffle every card the next time a column moved. These tests pin exactly
// that, plus the two behaviours that decide whether a user trusts the feature:
// a column that is added later must APPEAR, and a dropped column must not
// take its neighbours with it.

const headers = [
  { id: 'h-name', name: 'Namn' },
  { id: 'h-desc', name: 'Beskrivning' },
  { id: 'h-mat', name: 'Material' },
  { id: 'h-price', name: 'Pris' },
];
// Every text column rendered on the card, in table order.
const ctx = {
  headers,
  textColumns: [0, 1, 2, 3],
  nameColIndex: 0,
  descColIndex: 1,
  priceColIndex: 3,
};

describe('resolveCardFieldOrder', () => {
  it('smart (default) reads name → description → rest → price', () => {
    expect(resolveCardFieldOrder(undefined, ctx)).toEqual([0, 1, 2, 3]);
    expect(resolveCardFieldOrder('smart', ctx)).toEqual([0, 1, 2, 3]);
  });

  it('smart keeps the price last even when the table puts it first', () => {
    const priceFirst = {
      headers: [headers[3], headers[0], headers[1]],
      textColumns: [0, 1, 2],
      nameColIndex: 1,
      descColIndex: 2,
      priceColIndex: 0,
    };
    expect(resolveCardFieldOrder('smart', priceFirst)).toEqual([1, 2, 0]);
  });

  it('table follows the data table order verbatim', () => {
    expect(resolveCardFieldOrder('table', ctx)).toEqual([0, 1, 2, 3]);
  });

  it('an explicit id order wins — price first is exactly price first', () => {
    expect(resolveCardFieldOrder(['h-price', 'h-name', 'h-desc', 'h-mat'], ctx)).toEqual([3, 0, 1, 2]);
  });

  it('appends a column added AFTER the order was saved instead of hiding it', () => {
    const withNew = {
      ...ctx,
      headers: [...headers, { id: 'h-new', name: 'Färg' }],
      textColumns: [0, 1, 2, 3, 4],
    };
    expect(resolveCardFieldOrder(['h-price', 'h-name'], withNew)).toEqual([3, 0, 1, 2, 4]);
  });

  it('drops ids of deleted columns without disturbing the rest', () => {
    expect(resolveCardFieldOrder(['h-gone', 'h-price', 'h-name'], ctx)).toEqual([3, 0, 1, 2]);
  });

  it('ignores duplicates so a corrupt order cannot render a field twice', () => {
    expect(resolveCardFieldOrder(['h-name', 'h-name', 'h-price'], ctx)).toEqual([0, 3, 1, 2]);
  });

  it('ignores ids for columns that are not rendered on the card', () => {
    const noPrice = { ...ctx, textColumns: [0, 1, 2] };
    expect(resolveCardFieldOrder(['h-price', 'h-name'], noPrice)).toEqual([0, 1, 2]);
  });

  it('an empty explicit order falls back to table order rather than an empty card', () => {
    expect(resolveCardFieldOrder([], ctx)).toEqual([0, 1, 2, 3]);
  });
});

describe('reorderCardFields', () => {
  it('turns a drag from the SMART order into an explicit id order', () => {
    const resolved = resolveCardFieldOrder('smart', ctx); // [0,1,2,3]
    // Drag the price (index 3) onto the name's position (index 0).
    expect(reorderCardFields(resolved, headers, 3, 0)).toEqual(['h-price', 'h-name', 'h-desc', 'h-mat']);
  });

  it('moves downward as well as upward', () => {
    const resolved = [0, 1, 2, 3];
    expect(reorderCardFields(resolved, headers, 0, 2)).toEqual(['h-desc', 'h-mat', 'h-name', 'h-price']);
  });

  it('a no-op drag returns the current order unchanged', () => {
    const resolved = [0, 1, 2, 3];
    expect(reorderCardFields(resolved, headers, 1, 1)).toEqual(['h-name', 'h-desc', 'h-mat', 'h-price']);
  });

  it('an unknown target leaves the order intact instead of scrambling it', () => {
    const resolved = [0, 1, 2, 3];
    expect(reorderCardFields(resolved, headers, 0, 99)).toEqual(['h-name', 'h-desc', 'h-mat', 'h-price']);
  });

  it('round-trips: the result of a drag resolves back to what the user saw', () => {
    const resolved = resolveCardFieldOrder('smart', ctx);
    const next = reorderCardFields(resolved, headers, 3, 0);
    expect(resolveCardFieldOrder(next, ctx)).toEqual([3, 0, 1, 2]);
  });
});

// 🔑 DEN HÄR RESOLVERN VAR ETT FILTER, OCH DET VAR BUGGEN (kort
// `card-fields-checkbox-truth`, Calle 2026-08-27). Den returnerade
// [namn, pris] och KASTADE allt annat användaren bockat i — på sex av elva
// mallar. Kryssrutan sa "SKU är på", kortet visade den inte.
//
// Regeln som testas nu: ibockat = renderat. Mallen formar (namn och pris får
// egna rader, resten en sammanfogad meta-rad), den väljer aldrig bort.
describe('resolveMinimalFieldSlots', () => {
  const kinds = (slots) => slots.map((s) => s.kind);
  const metaOf = (slots) => slots.find((s) => s.kind === 'meta')?.cis ?? [];

  it('nollregression: bara namn och pris ibockat ger exakt samma två rader', () => {
    const slots = resolveMinimalFieldSlots([0, 3], { nameColIndex: 0, priceColIndex: 3 });
    expect(kinds(slots)).toEqual(['name', 'price']);
    expect(slots.map((s) => s.ci)).toEqual([0, 3]);
  });

  it('TAPPAR ALDRIG ett ibockat fält — det var hela buggen', () => {
    const slots = resolveMinimalFieldSlots([0, 1, 2, 3], { nameColIndex: 0, priceColIndex: 3 });
    expect(kinds(slots)).toEqual(['name', 'meta', 'price']);
    expect(metaOf(slots)).toEqual([1, 2]);
  });

  it('följer en dragen ordning som lägger priset först', () => {
    const dragged = reorderCardFields([0, 1, 2, 3], headers, 3, 0); // price → top
    const resolved = resolveCardFieldOrder(dragged, ctx);
    const slots = resolveMinimalFieldSlots(resolved, { nameColIndex: 0, priceColIndex: 3 });
    expect(kinds(slots)).toEqual(['price', 'name', 'meta']);
  });

  it('meta-raden hamnar där dess FÖRSTA fält låg, inte sist', () => {
    const slots = resolveMinimalFieldSlots([1, 0, 2, 3], { nameColIndex: 0, priceColIndex: 3 });
    expect(kinds(slots)).toEqual(['meta', 'name', 'price']);
    expect(metaOf(slots)).toEqual([1, 2]);
  });

  it('ryggraden renderas även när den saknas i ordningen (wholesale-bytet)', () => {
    // priceColIndex kan peka på en retail-kolumn användaren aldrig valde.
    const slots = resolveMinimalFieldSlots([0, 1], { nameColIndex: 0, priceColIndex: 3 });
    expect(kinds(slots)).toEqual(['name', 'meta', 'price']);
    expect(metaOf(slots)).toEqual([1]);
  });

  it('katalog utan priskolumn', () => {
    const slots = resolveMinimalFieldSlots([0, 1], { nameColIndex: 0, priceColIndex: null });
    expect(kinds(slots)).toEqual(['name', 'meta']);
    expect(metaOf(slots)).toEqual([1]);
  });

  it('dubbletter i ordningen renderas en gång', () => {
    const slots = resolveMinimalFieldSlots([0, 1, 1, 3], { nameColIndex: 0, priceColIndex: 3 });
    expect(metaOf(slots)).toEqual([1]);
  });
});
