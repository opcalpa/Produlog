import { describe, it, expect, beforeEach, vi } from 'vitest';

// Kort `catalog-owns-its-columns` (2026-11-16): katalogens kolumnval bor i
// katalogens dokument som ID:n, så en annan katalog och delningslänken får sitt.

let docs, ui, table;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  docs = await import('../../src/lib/catalogColumnsDoc');
  ui = (await import('../../src/store/useUiPrefsStore')).default;
  table = (await import('../../src/store/useTableStore')).default;
  const page = (await import('../../src/store/useCatalogPageStore')).default;
  table.getState().importData(
    [{ id: 'sku', name: 'SKU' }, { id: 'name', name: 'Name' }, { id: 'sek', name: 'Pris SEK', type: 'price' }, { id: 'eur', name: 'Pris EUR', type: 'price' }, { id: 'size', name: 'Storlek' }],
    [{ id: 'r1', cells: ['A', 'Shirt', '100', '10', 'M'] }],
  );
  docs.page = page;
});

describe('ID:n och platser', () => {
  it('går fram och tillbaka, och en borttagen kolumn faller bort', () => {
    const h = table.getState().headers;
    expect(docs.idsFromIndices(h, [1, 3])).toEqual(['name', 'eur']);
    expect(docs.indicesFromIds(h, ['name', 'eur', 'gone'])).toEqual([1, 3]);
    expect(docs.idsFromIndices(h, null)).toBeNull();
  });
});

describe('hydrate och mirror', () => {
  it('en katalog utan eget val adopterar det som visas nu', () => {
    ui.getState().setPref('catalogSelectedColumns', [1, 2]);
    docs.hydrateSelectedColumns();
    expect(docs.page.getState().documentStyles.selectedColumnIds).toEqual(['name', 'sek']);
  });

  it('katalogens eget val vinner över det som låg i minnet', () => {
    ui.getState().setPref('catalogSelectedColumns', [1, 2]);
    docs.page.getState().setDocumentStyle({ selectedColumnIds: ['name', 'eur', 'size'] });
    docs.hydrateSelectedColumns();
    expect(ui.getState().catalogSelectedColumns).toEqual([1, 3, 4]);
  });

  it('en ändring av valet skrivs in i katalogen som ID:n', () => {
    docs.installSelectedColumnsMirror();
    ui.getState().setPref('catalogSelectedColumns', [1, 3]);
    expect(docs.page.getState().documentStyles.selectedColumnIds).toEqual(['name', 'eur']);
  });

  it('delningsvyn skriver aldrig: varken i katalogen eller mottagarens disk', () => {
    docs.page.getState().setDocumentStyle({ selectedColumnIds: ['name', 'eur'] });
    const before = localStorage.getItem(Object.keys(localStorage).find((k) => /ui/i.test(k)) || '') ;
    docs.hydrateSelectedColumns({ readOnly: true });
    expect(ui.getState().catalogSelectedColumns).toEqual([1, 3]);
    expect(localStorage.getItem(Object.keys(localStorage).find((k) => /ui/i.test(k)) || '')).toBe(before);
  });
});
