import { describe, it, expect } from 'vitest';
import { collectImageRecords } from '../../src/utils/mirrorCsvImages';

// Butikens "Fler bilder" är en kommalista. Förr blev den EN trasig bild i
// biblioteket (utan mellanslag) eller ingen alls (med mellanslag).
describe('en cell med flera adresser (lib-mirror-url-list)', () => {
  const headers = [
    { name: 'SKU', type: 'text' },
    { name: 'Fler bilder', type: 'image-library', imageRole: 'main' },
  ];
  it('blir en post per adress, inte en trasig bild med hela listan', () => {
    const rows = [{ cells: ['GL-1', 'https://cdn.x/a.jpg,https://cdn.x/b.jpg, https://cdn.x/c.jpg'] }];
    const [col] = collectImageRecords(headers, rows);
    expect(col.records.map((r) => r.src)).toEqual(['https://cdn.x/a.jpg', 'https://cdn.x/b.jpg', 'https://cdn.x/c.jpg']);
    expect(col.records.map((r) => r.tags.roles[0])).toEqual(['main', 'detail', 'detail']);
    expect(col.records.every((r) => r.tags.skus[0] === 'GL-1')).toBe(true);
  });
  it('en ensam adress är oförändrad', () => {
    const [col] = collectImageRecords(headers, [{ cells: ['GL-2', 'https://cdn.x/one.jpg'] }]);
    expect(col.records).toHaveLength(1);
    expect(col.records[0].tags.roles).toEqual(['main']);
  });
  it('en cell utan adress ger ingen post', () => {
    expect(collectImageRecords(headers, [{ cells: ['GL-3', 'saknas'] }])).toEqual([]);
  });
});
