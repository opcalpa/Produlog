import { describe, it, expect } from 'vitest';
import { menuTargetOf } from '../../src/lib/selectionToMenu.js';
import {
  cellElementId, nameElementId, imageElementId, cardElementId,
  columnHeaderElementId, categoryElementId,
} from '../../src/lib/catalogOverrides.js';

// Klick i katalogen → menyn visar var saken styrs (kort
// `selection-reveals-left-menu-row`).
//
// Hela funktionen är att LÄSA selektionens id. Testerna använder därför de
// riktiga id-byggarna ur catalogOverrides — skrev de av formatet som strängar
// skulle de fortsätta vara gröna dagen någon ändrar formatet, och det är precis
// den sortens test som ger falsk trygghet.

const HEADERS = [
  { id: 'h1', name: 'Name' },
  { id: 'h2', name: 'SKU' },
  { id: 'h3', name: 'Price' },
];
const ctx = { headers: HEADERS, nameColumnIndex: 0 };

describe('selektion → vänstermenyn', () => {
  it('en kolumnrubrik pekar ut SIN kolumn', () => {
    const t = menuTargetOf({ id: columnHeaderElementId('h3'), role: 'tableColumnHeader' }, ctx);
    expect(t.columnIndex).toBe(2);
    expect(t.section).toBe('content');
    expect(t.open).toContain('productInfo');
  });

  it('en cell pekar ut både kolumnen och produkten', () => {
    const t = menuTargetOf({ id: cellElementId('r7', 'h2'), role: 'productMeta' }, ctx);
    expect(t.columnIndex).toBe(1);
    expect(t.productRowId).toBe('r7');
  });

  it('produktnamnet pekar ut namnkolumnen', () => {
    const t = menuTargetOf({ id: nameElementId('r3'), role: 'productName' }, ctx);
    expect(t.columnIndex).toBe(0);
    expect(t.productRowId).toBe('r3');
  });

  it('bild och kort pekar ut produkten — de har ingen egen kolumn', () => {
    for (const id of [imageElementId('r9'), cardElementId('r9')]) {
      const t = menuTargetOf({ id }, ctx);
      expect(t.productRowId).toBe('r9');
      expect(t.columnIndex).toBeNull();
    }
  });

  it('en kategori öppnar filterträdet, inte fältlistan', () => {
    const t = menuTargetOf({ id: categoryElementId('category-1', 'Outdoor') }, ctx);
    expect(t.category).toBe('Outdoor');
    expect(t.open).not.toContain('productInfo');
  });

  it('🔑 sidobjekt rör INTE menyn — att öppna Innehåll då vore brus', () => {
    for (const id of ['page::page', 'front-logo', 'back-divider', 'toc-title', 'free-12']) {
      expect(menuTargetOf({ id }, ctx), id).toBeNull();
    }
    expect(menuTargetOf(null, ctx)).toBeNull();
    expect(menuTargetOf({}, ctx)).toBeNull();
  });

  it('en kolumn som inte längre finns ger ingen markering, men pekar ändå ut produkten', () => {
    // Overrides GC:as lazily, så ett id kan peka på en raderad kolumn. Att då
    // markera fel rad i listan vore värre än att inte markera någon.
    const t = menuTargetOf({ id: cellElementId('r1', 'BORTA') }, ctx);
    expect(t.columnIndex).toBeNull();
    expect(t.productRowId).toBe('r1');
  });

  it('rad-id med bindestreck överlever tolkningen', () => {
    // Riktiga rad-id:n kan innehålla bindestreck (uuid). En girig regex hade
    // klippt dem på fel ställe.
    const t = menuTargetOf({ id: cellElementId('9f2a-4c1b-8d', 'h3') }, ctx);
    expect(t.productRowId).toBe('9f2a-4c1b-8d');
    expect(t.columnIndex).toBe(2);
  });
});
