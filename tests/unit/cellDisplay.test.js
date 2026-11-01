import { describe, it, expect } from 'vitest';
import { isClamped, imageUrlsOf } from '../../src/components/table/cellDisplay';

// Kort `tbl-import-first-view`: textkolumner klipps efter två rader som
// standard; satt bredd och "Visa hela texten" vinner. Bildcellen kan bära en
// kommaseparerad lista.
describe('cellens visning', () => {
  it('klipper en textkolumn utan satt bredd', () => {
    expect(isClamped({ type: 'text' }, undefined)).toBe(true);
    expect(isClamped({}, undefined)).toBe(true);
  });
  it('klipper inte när kolumnen har bredd, är numerisk eller ska visa allt', () => {
    expect(isClamped({ type: 'text' }, 240)).toBe(false);
    expect(isClamped({ type: 'price' }, undefined)).toBe(false);
    expect(isClamped({ type: 'text', textDisplay: 'full' }, undefined)).toBe(false);
  });
  it('läser ut adresserna ur en kommaseparerad bildcell', () => {
    expect(imageUrlsOf('https://a.se/1.jpg, https://a.se/2.jpg,https://a.se/3.jpg')).toEqual([
      'https://a.se/1.jpg', 'https://a.se/2.jpg', 'https://a.se/3.jpg',
    ]);
    expect(imageUrlsOf('TS-1')).toEqual([]);
    expect(imageUrlsOf(null)).toEqual([]);
  });
});
