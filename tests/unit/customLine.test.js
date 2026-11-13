import { describe, it, expect } from 'vitest';
import { findCustomLine, customHeaderId, rowsWithValue, customLineDocument, CUSTOM_LINE_KIND } from '../../src/lib/customizer/customLine.js';

const headers = [
  { id: 'h-name', name: 'Name' },
  { id: 'h-sku', name: 'SKU' },
  { id: 'h-custom', name: 'Custom', role: 'custom-edition' },
];
const rows = [
  { id: 'r1', cells: ['Tour Classic', 'TC-1', ''] },
  { id: 'r2', cells: ['Tour Classic · Pine Hollow', 'TC-1-PINE', 'Pine Hollow GC'] },
  { id: 'r3', cells: ['Contour', 'CO-1', '   '] },
  { id: 'r4', cells: ['Contour · Djursholm', 'CO-1-DGK', 'Djursholms GK'] },
];

describe('Custom-linjen (kort custom-save-points-to-catalog)', () => {
  it('hittar katalogen på kind, inte på namn', () => {
    expect(findCustomLine([{ id: 'default', name: '' }, { id: 'c1', name: 'Klubbskor', kind: CUSTOM_LINE_KIND }])?.id).toBe('c1');
    expect(findCustomLine([{ id: 'c2', name: 'Custom-linje' }])).toBeNull();
    expect(findCustomLine(undefined)).toBeNull();
  });

  it('hittar Custom-kolumnen på roll', () => {
    expect(customHeaderId(headers)).toBe('h-custom');
    expect(customHeaderId([{ id: 'x', name: 'Custom' }])).toBeNull();
  });

  it('släpper bara igenom rader där kolumnen har ett värde (blanksteg räknas som tomt)', () => {
    expect(rowsWithValue(rows, headers, ['h-custom']).map((r) => r.id)).toEqual(['r2', 'r4']);
  });

  it('en ny klubb följer med utan att filtret ändras', () => {
    const more = [...rows, { id: 'r5', cells: ['Tour · Baltusrol', 'TC-1-BAL', 'Baltusrol'] }];
    expect(rowsWithValue(more, headers, ['h-custom']).map((r) => r.id)).toEqual(['r2', 'r4', 'r5']);
  });

  it('ett filter på en borttagen kolumn tömmer aldrig katalogen', () => {
    expect(rowsWithValue(rows, headers, ['h-gone'])).toBe(rows);
    expect(rowsWithValue(rows, headers, [])).toBe(rows);
    expect(rowsWithValue(rows, headers, undefined)).toBe(rows);
  });

  it('dokumentet bär filtret och nolläget; utan kolumnen inget filter', () => {
    const doc = customLineDocument('h-custom');
    expect(doc.documentStyles.productFilter).toEqual({ categories: {}, collections: null, excluded: [], present: ['h-custom'] });
    expect(doc.specialPages.page_front).toBeTruthy();
    expect(Array.isArray(doc.pageOrder) && doc.pageOrder.length > 0).toBe(true);
    expect(customLineDocument(null).documentStyles.productFilter).toBeUndefined();
  });
});
