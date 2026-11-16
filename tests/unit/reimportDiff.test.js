import { describe, it, expect } from 'vitest';
import { findMatchKey, diffImport, defaultSelection, selectionCount, applyDiff } from '../../src/lib/reimportDiff';

let n = 0;
const genId = () => `id_${++n}`;
const H = (...names) => names.map((name, i) => ({ id: `h${i}`, name, type: 'text' }));
const R = (id, ...cells) => ({ id, cells });

const existing = {
  headers: H('SKU', 'Name', 'Price', 'Wholesale'),
  rows: [
    R('r1', 'A1', 'Linen shirt', '100', '45'),
    R('r2', 'A2', 'Linen pants', '200', '90'),
    R('r3', 'A3', 'Old scarf', '50', '20'),
  ],
};

describe('findMatchKey', () => {
  it('matchar på artikelnummer när båda sidor har ett', () => {
    const k = findMatchKey(existing.headers, existing.rows, H('sku', 'Title'), [R('x', 'A1', 'x')]);
    expect(k).toMatchObject({ existing: 0, incoming: 0, kind: 'sku' });
  });
  it('faller tillbaka på unikt produktnamn', () => {
    const k = findMatchKey(H('Name', 'Price'), [R('a', 'Shirt', '1'), R('b', 'Pants', '2')], H('Title', 'Price'), [R('x', 'Shirt', '3')]);
    expect(k).toMatchObject({ existing: 0, incoming: 0, kind: 'name' });
  });
  it('vägrar namn som inte är unikt', () => {
    const k = findMatchKey(H('Name'), [R('a', 'Shirt'), R('b', 'Shirt')], H('Name'), [R('x', 'Shirt')]);
    expect(k).toBeNull();
  });
  it('null när inget går att matcha', () => {
    expect(findMatchKey(H('Color'), [R('a', 'red')], H('Colour'), [R('x', 'red')])).toBeNull();
  });
});

describe('diffImport', () => {
  const incoming = {
    headers: H('SKU', 'Name', 'Price', 'Material'),
    rows: [
      R('i1', 'A1', 'Linen shirt', '110', 'Linen'), // pris ändrat
      R('i2', 'A2', 'Linen pants', '200', 'Linen'), // oförändrat (ny kolumn räknas inte som ändring)
      R('i3', 'A4', 'New jacket', '300', 'Wool'),   // ny
    ],
  };
  const d = diffImport(existing, incoming);

  it('hittar nya, ändrade, oförändrade, nya kolumner och saknade', () => {
    expect(d.key.kind).toBe('sku');
    expect(d.newRows).toEqual([2]);
    expect(d.changed).toHaveLength(1);
    expect(d.changed[0]).toMatchObject({ rowId: 'r1', label: 'Linen shirt' });
    expect(d.changed[0].cells).toEqual([{ col: 'Price', exIdx: 2, inIdx: 2, from: '100', to: '110' }]);
    expect(d.unchanged).toBe(1);
    expect(d.newColumns).toEqual([{ name: 'Material', inIdx: 3 }]);
    expect(d.missing).toEqual([{ rowId: 'r3', label: 'Old scarf' }]);
    expect(d.matched).toBe(2);
  });

  it('samma fil två gånger ger noll nya och noll ändrade', () => {
    const again = diffImport(existing, { headers: existing.headers, rows: existing.rows });
    expect(again.newRows).toEqual([]);
    expect(again.changed).toEqual([]);
    expect(again.unchanged).toBe(3);
  });

  it('en tom cell i filen skriver aldrig över ett värde', () => {
    const blank = diffImport(existing, { headers: H('SKU', 'Price'), rows: [R('x', 'A1', '')] });
    expect(blank.changed).toEqual([]);
  });

  it('matchar artikelnummer oavsett skiftläge och mellanslag', () => {
    const x = diffImport(existing, { headers: H('SKU', 'Price'), rows: [R('x', ' a1 ', '100')] });
    expect(x.newRows).toEqual([]);
    expect(x.unchanged).toBe(1);
  });

  it('utan nyckel är allt nytt (dagens val gäller)', () => {
    const x = diffImport(existing, { headers: H('Colour'), rows: [R('x', 'red')] });
    expect(x.key).toBeNull();
    expect(x.newRows).toEqual([0]);
  });
});

describe('applyDiff', () => {
  const incoming = {
    headers: H('SKU', 'Name', 'Price', 'Material'),
    rows: [
      R('i1', 'A1', 'Linen shirt', '110', 'Linen'),
      R('i2', 'A2', 'Linen pants', '200', 'Cotton'),
      R('i3', 'A4', 'New jacket', '300', 'Wool'),
    ],
  };
  const d = diffImport(existing, incoming);

  it('förvalet: uppdaterar, lägger till, nya kolumner, tar inte bort', () => {
    const out = applyDiff(existing, incoming, d, defaultSelection(d), genId);
    expect(out.headers.map((h) => h.name)).toEqual(['SKU', 'Name', 'Price', 'Wholesale', 'Material']);
    expect(out.rows).toHaveLength(4);
    const r1 = out.rows.find((r) => r.id === 'r1');
    expect(r1.cells).toEqual(['A1', 'Linen shirt', '110', '45', 'Linen']); // grossistpriset står kvar
    const r2 = out.rows.find((r) => r.id === 'r2');
    expect(r2.cells).toEqual(['A2', 'Linen pants', '200', '90', 'Cotton']); // oförändrad rad får nya kolumnen
    expect(out.rows.find((r) => r.id === 'r3')).toBeTruthy(); // saknad står kvar
    const added = out.rows[3];
    expect(added.cells).toEqual(['A4', 'New jacket', '300', '', 'Wool']);
    expect(out).toMatchObject({ added: 1, updated: 1, removed: 0, columnsAdded: 1 });
    expect(selectionCount(d, defaultSelection(d))).toBe(2);
  });

  it('respekterar urkryssade rader och kolumner, och tar bort bara när det valts', () => {
    const sel = { newRows: false, changedRowIds: new Set(), newColumns: false, removeMissing: true };
    const out = applyDiff(existing, incoming, d, sel, genId);
    expect(out.headers).toHaveLength(4);
    expect(out.rows.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(out.rows[0].cells[2]).toBe('100');
    expect(out).toMatchObject({ added: 0, updated: 0, removed: 1, columnsAdded: 0 });
    expect(selectionCount(d, sel)).toBe(1);
  });

  it('bara nya kolumner valda: knappen räknar de matchade raderna', () => {
    const sel = { newRows: false, changedRowIds: new Set(), newColumns: true, removeMissing: false };
    expect(selectionCount(d, sel)).toBe(2);
  });
});
