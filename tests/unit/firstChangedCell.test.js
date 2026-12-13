import { describe, it, expect } from 'vitest';
import { firstChangedCell } from '../../src/lib/firstChangedCell';

const a = { id: 'a', cells: ['Mössa', '399'] };
const b = { id: 'b', cells: ['Vante', '299'] };

describe('firstChangedCell', () => {
  it('hittar cellen som ändrades', () => {
    expect(firstChangedCell([a, b], [a, { id: 'b', cells: ['Vante', '349'] }])).toEqual({ rowId: 'b', ci: 1 });
  });
  it('en rad som kom tillbaka markeras i sin första cell', () => {
    expect(firstChangedCell([a], [a, b])).toEqual({ rowId: 'b', ci: 0 });
  });
  it('dolda kolumner hoppas över', () => {
    expect(firstChangedCell([a], [b], (i) => i === 0)).toEqual({ rowId: 'b', ci: 1 });
  });
  it('ingen skillnad i cellerna ger null', () => {
    expect(firstChangedCell([a, b], [a, b])).toBe(null);
    expect(firstChangedCell([a, b], [a])).toBe(null);
  });
});
