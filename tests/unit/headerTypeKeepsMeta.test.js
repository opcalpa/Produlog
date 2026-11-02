import { describe, it, expect, beforeEach, vi } from 'vitest';

// KORTET `tbl-header-type-change-keeps-meta` (granskningen 2026-11-01).
//
// updateHeaderType byggde om rubriken som { id, name, type } och tappade tyst
// allt annat: dold, färg, kolumngrupp, språkvariant, bildmapp. Ett valutabyte
// på en grupperad kolumn upplöste alltså gruppen hon byggt.

vi.mock('../../src/lib/cloudStorage', () => ({ saveStore: vi.fn(), loadStore: vi.fn() }));

let store;

beforeEach(async () => {
  const mod = await import('../../src/store/useTableStore');
  store = mod.default;
  store.setState({
    headers: [
      { id: 'a', name: 'Pris', type: 'price', currency: 'kr', decimals: 2, hidden: true, groupOf: 'g1', color: '#c00', textDisplay: 'full' },
      { id: 'b', name: 'Bild', type: 'image-library', imageRole: 'main', imageType: 'folder-1', groupOf: 'g1' },
      { id: 'c', name: 'Beskrivning EN', type: 'text', lang: 'en', variantOf: 'x', role: 'category-1' },
    ],
    rows: [],
  });
});

const header = (i) => store.getState().headers[i];

describe('updateHeaderType behåller det som inte handlar om typen', () => {
  it('valutabyte behåller grupp, döljning, färg och textvisning', () => {
    store.getState().updateHeaderType(0, 'price', { currency: '€' });
    expect(header(0)).toMatchObject({ currency: '€', decimals: 2, hidden: true, groupOf: 'g1', color: '#c00', textDisplay: 'full', name: 'Pris', id: 'a' });
  });

  it('bildrollbyte behåller bildmappen och gruppen', () => {
    store.getState().updateHeaderType(1, 'image-library', { imageRole: 'lifestyle' });
    expect(header(1)).toMatchObject({ imageRole: 'lifestyle', imageType: 'folder-1', groupOf: 'g1' });
  });

  it('typbyte släpper bara formatet den nya typen inte kan läsa', () => {
    store.getState().updateHeaderType(0, 'text', {});
    const h = header(0);
    expect(h.currency).toBeUndefined();
    expect(h.decimals).toBeUndefined();
    expect(h).toMatchObject({ type: 'text', hidden: true, groupOf: 'g1' });
  });

  it('pris till tal behåller decimalerna', () => {
    store.getState().updateHeaderType(0, 'number', {});
    expect(header(0).decimals).toBe(2);
    expect(header(0).currency).toBeUndefined();
  });

  it('språkvarianten överlever, rollen släpps som förut (Kategori är text + roll)', () => {
    store.getState().updateHeaderType(2, 'text', {});
    expect(header(2)).toMatchObject({ lang: 'en', variantOf: 'x' });
    expect(header(2).role).toBeUndefined();
  });
});
