import { describe, it, expect } from 'vitest';
import { clampNumber } from '../../src/lib/numberField.js';

// Kort cat-text-size-field-bounds: textstorleken blev 1 eller 818 i rondens test.
describe('clampNumber', () => {
  it('håller värdet inom gränserna', () => {
    expect(clampNumber('818', 6, 72, 18)).toBe(72);
    expect(clampNumber('1', 6, 72, 18)).toBe(6);
    expect(clampNumber('18', 6, 72, 12)).toBe(18);
  });
  it('tomt eller skräp ger förra värdet', () => {
    expect(clampNumber('', 6, 72, 18)).toBe(18);
    expect(clampNumber('abc', 6, 72, 18)).toBe(18);
  });
  it('läser komma och avrundar', () => {
    expect(clampNumber('14,6', 6, 72, 18)).toBe(15);
  });
});
