import { describe, it, expect } from 'vitest';
import { spansRows } from '../../src/lib/catalogOverrides';

describe('spansRows: ett stort kort fyller två rader', () => {
  it('regeln framhävd produkt spänner två rader', () => {
    expect(spansRows(true, undefined)).toBe(true);
    expect(spansRows(false, undefined)).toBe(false);
  });
  it('kortets egen storlek vinner över regeln', () => {
    expect(spansRows(false, { gridColumn: 'span 2', gridRow: 'span 2' })).toBe(true);
    expect(spansRows(true, { gridColumn: 'auto', gridRow: 'auto' })).toBe(false);
    expect(spansRows(true, { gridColumn: '1 / -1', gridRow: 'auto' })).toBe(false);
  });
  it('andra stilnycklar på kortet ändrar inte regeln', () => {
    expect(spansRows(true, { borderRadius: 4 })).toBe(true);
  });
});
