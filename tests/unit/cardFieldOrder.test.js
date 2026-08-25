import { describe, it, expect } from 'vitest';
import { resolveCardFieldOrder, reorderCardFields, resolveMinimalFieldOrder } from '../../src/utils/cardColumns';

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

// The `minimal` density renders name + price from a branch of its own in both
// renderers. That branch shipped WITHOUT the drag wiring, so on every minimal
// template — the live demo among them — the feature was invisible while every
// local test passed. These pin the shared resolution the branch now uses.
describe('resolveMinimalFieldOrder', () => {
  it('keeps the smart order: name above price', () => {
    expect(resolveMinimalFieldOrder([0, 1, 2, 3], { nameColIndex: 0, priceColIndex: 3 })).toEqual([0, 3]);
  });

  it('follows a dragged order that puts the price first', () => {
    const dragged = reorderCardFields([0, 1, 2, 3], headers, 3, 0); // price → top
    const resolved = resolveCardFieldOrder(dragged, ctx);
    expect(resolveMinimalFieldOrder(resolved, { nameColIndex: 0, priceColIndex: 3 })).toEqual([3, 0]);
  });

  it('ignores the fields minimal never draws', () => {
    expect(resolveMinimalFieldOrder([1, 2], { nameColIndex: 0, priceColIndex: 3 })).toEqual([0, 3]);
  });

  it('falls back to name+price rather than dropping one of only two fields', () => {
    // Price hidden from the resolved order — returning [0] would render a card
    // with no price at all, which reads as broken (cowork R2 fynd 3).
    expect(resolveMinimalFieldOrder([0, 1], { nameColIndex: 0, priceColIndex: 3 })).toEqual([0, 3]);
  });

  it('handles a catalog with no price column', () => {
    expect(resolveMinimalFieldOrder([0, 1], { nameColIndex: 0, priceColIndex: null })).toEqual([0]);
  });
});
