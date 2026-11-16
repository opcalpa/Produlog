import { describe, it, expect } from 'vitest';
import { tableHealth, rowNames, namesPhrase } from '../../src/lib/tableHealth';
import { listGaps } from '../../src/lib/catalogGaps';

const H = [
  { id: 'h1', name: 'SKU', type: 'text' },
  { id: 'h2', name: 'Name', type: 'text' },
  { id: 'h3', name: 'Price', type: 'price' },
];
const rows = [
  { id: 'r1', cells: ['A-1', 'Astrid Tablecloth', ''] },
  { id: 'r2', cells: ['A-2', 'Hanna Apron', ''] },
  { id: 'r3', cells: ['A-3', '', '50'] },
  { id: 'r4', cells: ['', '', ''] }, // tom rad räknas inte
];

describe('tableHealth med rader', () => {
  it('lämnar de berörda raderna, inte bara antalet', () => {
    const h = tableHealth(H, rows);
    expect(h.find((x) => x.id === 'missingPrice')).toMatchObject({ count: 2, rowIds: ['r1', 'r2'] });
    expect(h.find((x) => x.id === 'missingName')).toMatchObject({ count: 1, rowIds: ['r3'] });
  });
});

describe('rowNames', () => {
  it('namn, annars artikelnummer, annars radnummer', () => {
    const rs = [...rows, { id: 'r5', cells: ['', '', '9'] }];
    expect(rowNames(H, rs, ['r1', 'r3', 'r5'])).toEqual(['Astrid Tablecloth', 'A-3', '#5']);
  });
});

describe('namesPhrase', () => {
  it('ett, två och fler namn', () => {
    expect(namesPhrase(['A'])).toBe('A');
    expect(namesPhrase(['A', 'B'])).toBe('A och B');
    expect(namesPhrase(['A', 'B', 'C', 'D'])).toBe('A, B och 2 till');
    expect(namesPhrase(['A', 'B', 'C'], { and: 'and', more: (n) => `${n} more` })).toBe('A, B and 1 more');
  });
});

describe('listGaps', () => {
  it('namnger raderna och säger vad knappen gör', () => {
    const g = listGaps({ headers: H, rows, brandName: 'Maja' });
    const price = g.find((x) => x.id === 'missingPrice');
    expect(price.names).toEqual(['Astrid Tablecloth', 'Hanna Apron']);
    expect(price.action).toEqual({ kind: 'filter', id: 'missingPrice' });
  });
  it('varumärke utan namn blir en egen rad som öppnar Varumärke', () => {
    const g = listGaps({ headers: H, rows, brandName: '' });
    expect(g.find((x) => x.id === 'brand')?.action).toEqual({ kind: 'nav', to: '/profile' });
  });
  it('en komplett tabell ger inga rader om tabellen', () => {
    const full = [{ id: 'r1', cells: ['A-1', 'Astrid', '100'] }];
    const g = listGaps({ headers: H, rows: full, brandName: 'Maja', companyName: 'Maja AB' });
    expect(g.filter((x) => x.rowIds)).toEqual([]);
  });
});
