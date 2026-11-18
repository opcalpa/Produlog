import { describe, it, expect } from 'vitest';
import { findCustomLine, customHeaderId, rowsWithValue, customLineDocument, CUSTOM_LINE_KIND, PROPOSAL_KIND, findProposal, proposalStyles, proposalDocument } from '../../src/lib/customizer/customLine.js';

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

describe('Förslaget (kort custom-last-step-two-outcomes)', () => {
  const SPREAD = { layout: 'editorial', cardsPerRow: 1 };

  it('hittar förslaget till kunden oavsett skiftläge, och bara förslag', () => {
    const cats = [
      { id: 'a', kind: CUSTOM_LINE_KIND, customer: 'Hotell Strand' },
      { id: 'b', kind: PROPOSAL_KIND, customer: 'Hotell Strand ' },
      { id: 'c', kind: PROPOSAL_KIND, customer: 'Café Ek' },
    ];
    expect(findProposal(cats, 'hotell strand')?.id).toBe('b');
    expect(findProposal(cats, 'Solvik')).toBe(null);
    expect(findProposal(cats, '  ')).toBe(null);
  });

  it('sätter Uppslagets form och filtret Custom = kunden, och behåller andra filter', () => {
    const cur = { productFilter: { categories: { col1: ['Kök'] }, collections: ['Höst'], excluded: ['r9'], present: ['hdr-custom'] } };
    const out = proposalStyles(cur, 'hdr-custom', 'Hotell Strand', SPREAD);
    expect(out.layout).toBe('editorial');
    expect(out.dispositionId).toBe('spread');
    expect(out.productFilter.categories).toEqual({ col1: ['Kök'], 'hdr-custom': ['Hotell Strand'] });
    expect(out.productFilter.collections).toEqual(['Höst']);
    expect(out.productFilter.excluded).toEqual(['r9']);
    // "Custom har ett värde" ersätts av filtret på just kunden.
    expect(out.productFilter.present).toEqual([]);
  });

  it('utan kolumnen Custom eller utan kund: bara formen, inget filter som tömmer katalogen', () => {
    expect(proposalStyles({}, null, 'Hotell Strand', SPREAD).productFilter).toBeUndefined();
    expect(proposalStyles({}, 'hdr', '', SPREAD).productFilter).toBeUndefined();
  });

  it('ett nytt förslag är varumärkets nolläge plus formen och filtret', () => {
    const doc = proposalDocument('hdr-custom', 'Café Ek', SPREAD);
    expect(doc.pageOrder).toBeTruthy();
    expect(doc.documentStyles.dispositionId).toBe('spread');
    expect(doc.documentStyles.productFilter.categories).toEqual({ 'hdr-custom': ['Café Ek'] });
  });
});
