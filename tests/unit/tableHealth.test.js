import { describe, it, expect } from 'vitest';
import { tableHealth, LONG_DESCRIPTION_CHARS } from '../../src/lib/tableHealth';

const H = [
  { name: 'SKU', type: 'text' },
  { name: 'Produktnamn', type: 'text' },
  { name: 'Beskrivning', type: 'text' },
  { name: 'Pris', type: 'price' },
  { name: 'Bild', type: 'image-library', imageRole: 'main' },
];
const row = (id, desc, price, img) => ({ id, cells: [`S-${id}`, `Produkt ${id}`, desc, price, img] });
const LONG = 'x'.repeat(LONG_DESCRIPTION_CHARS + 1);

describe('tabellens hälsa', () => {
  it('räknar saknade priser, saknade bilder och för långa beskrivningar', () => {
    const rows = [
      row(1, 'kort', '100', 'https://a.se/1.jpg'),
      row(2, LONG, '', ''),
      row(3, LONG, '', 'https://a.se/3.jpg'),
    ];
    const byId = Object.fromEntries(tableHealth(H, rows).map((x) => [x.id, x]));
    expect(byId.missingPrice).toMatchObject({ count: 2, colIndex: 3 });
    expect(byId.missingImage).toMatchObject({ count: 1, colIndex: 4 });
    expect(byId.longDescription).toMatchObject({ count: 2, colIndex: 2 });
  });

  it('säger ingenting om en frisk tabell', () => {
    expect(tableHealth(H, [row(1, 'kort', '100', 'https://a.se/1.jpg')])).toEqual([]);
  });

  it('en bild i biblioteket med radens SKU räknas som bild', () => {
    const lib = [{ id: 'i', tags: { skus: ['S-1'], roles: ['main'] } }];
    const out = tableHealth(H, [row(1, 'kort', '100', '')], { imagesForImageColumn: lib, skuColumnIndex: 0 });
    expect(out.find((x) => x.id === 'missingImage')).toBeUndefined();
  });

  it('räknar inte dolda eller helt tomma rader', () => {
    const rows = [{ id: 9, hidden: true, cells: ['S-9', 'Dold', LONG, '', ''] }, { id: 8, cells: ['', '', '', '', ''] }];
    expect(tableHealth(H, rows)).toEqual([]);
  });
});
