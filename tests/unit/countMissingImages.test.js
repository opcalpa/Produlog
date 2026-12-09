import { describe, it, expect } from 'vitest';
import { countMissingImages } from '../../src/lib/feedImport.js';

// Telemetrin för butiksimporten (guest_import.imagesMissing) rapporterade varje bild
// som saknad, för att räknaren läste raden som en array. Raderna är { id, cells }.
describe('countMissingImages', () => {
  const headers = [{ name: 'Namn', type: 'text' }, { name: 'Bild', type: 'image-library' }];
  it('räknar bara rader utan bild, i radformen { cells }', () => {
    const rows = [
      { id: '1', cells: ['A', 'https://cdn.example.com/a.jpg'] },
      { id: '2', cells: ['B', ''] },
    ];
    expect(countMissingImages({ headers, rows })).toBe(1);
  });
  it('tål också rader som arrayer', () => {
    expect(countMissingImages({ headers, rows: [['A', 'https://x/a.jpg'], ['B', '']] })).toBe(1);
  });
  it('ingen bildkolumn = alla saknar bild', () => {
    expect(countMissingImages({ headers: [headers[0]], rows: [{ cells: ['A'] }] })).toBe(1);
  });
});
