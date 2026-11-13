import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { draftsForOrigin, draftToContinue, draftForEdition, blankFromDesign, newDraftId, allDesigns } from '../../src/lib/customizer/drafts.js';
import { applyCustomEdition, updateCustomEdition } from '../../src/lib/customizer/edition.js';

describe('custom drafts (kort custom-many-designs-per-product)', () => {
  const drafts = {
    a: { id: 'a', originRowId: 'tour', customerName: 'Djursholm', editionRowId: 'ed1', at: 3 },
    b: { id: 'b', originRowId: 'tour', customerName: 'Saltsjöbaden', at: 2 },
    c: { id: 'c', originRowId: 'cap', customerName: 'X', at: 5 },
    d: { id: 'd', originRowId: 'tour', customerName: 'Gammal', editionRowId: 'gone', at: 1 },
  };

  it('lists the designs on one product, newest first', () => {
    expect(draftsForOrigin(drafts, 'tour').map((d) => d.id)).toEqual(['a', 'b', 'd']);
    expect(draftsForOrigin(drafts, null)).toEqual([]);
  });

  it('continues the newest design not in the catalogue; a deleted row counts as not in it', () => {
    expect(draftToContinue(drafts, 'tour', new Set(['ed1'])).id).toBe('b');
    const onlySaved = { a: drafts.a, d: drafts.d };
    expect(draftToContinue(onlySaved, 'tour', new Set(['ed1'])).id).toBe('d');
    expect(draftToContinue({ a: drafts.a }, 'tour', new Set(['ed1']))).toBeNull();
  });

  it('opens a saved edition as its draft, or builds one from the recipe saved with it', () => {
    expect(draftForEdition({ drafts, editions: {} }, 'ed1').id).toBe('a');
    const editions = { old: { originRowId: 'tour', customerName: 'Vasatorp', recipe: { zones: [1], layers: [2] }, at: 9 } };
    const d = draftForEdition({ drafts, editions }, 'old');
    expect(d).toMatchObject({ originRowId: 'tour', customerName: 'Vasatorp', editionRowId: 'old', recipe: { zones: [1], layers: [2] } });
    expect(draftForEdition({ drafts, editions }, 'tour')).toBeNull();
  });

  it('a new design keeps the areas and shape, drops logos, colours and the note', () => {
    const r = { zones: [{ id: 'z' }], layers: [{ id: 'l' }], logos: { x: {} }, surface: { depth: 'd' }, material: 'leather', polishNote: 'n', origin: { rowId: 'tour' } };
    const blank = blankFromDesign(r);
    expect(blank).toEqual({ zones: [{ id: 'z' }], layers: [], logos: {}, surface: { depth: 'd' }, material: 'leather', origin: { rowId: 'tour' } });
    expect(r.layers).toHaveLength(1);
  });

  it('ids are unique', () => {
    expect(newDraftId()).not.toBe(newDraftId());
  });
});

describe('updateCustomEdition', () => {
  let stores;
  beforeEach(() => {
    const table = create((set, get) => ({
      headers: [{ name: 'Name' }, { name: 'SKU' }, { name: 'Image', type: 'image' }],
      rows: [{ id: 'tour', cells: ['Tour Classic', 'TC-1', 'https://x/tour.jpg'] }],
      setHeaders: (headers) => set({ headers }),
      setRows: (rows) => set({ rows }),
      setCells: (updates) => set({ rows: get().rows.map((r) => {
        const u = updates.filter((x) => x.rowId === r.id); if (!u.length) return r;
        const cells = [...r.cells]; u.forEach((x) => { cells[x.colIndex] = x.value; }); return { ...r, cells };
      }) }),
    }));
    let n = 0;
    const images = create((set, get) => ({
      folders: [],
      addFolder: (_p, name) => { const id = `f${++n}`; set({ folders: [...get().folders, { id, name, images: [] }] }); return id; },
      addImage: (folderId, img) => set({ folders: get().folders.map((f) => (f.id === folderId ? { ...f, images: [...f.images, { id: `i${++n}`, ...img }] } : f)) }),
      removeImage: (id) => set({ folders: get().folders.map((f) => ({ ...f, images: f.images.filter((i) => i.id !== id) })) }),
    }));
    const prefs = create(() => ({ catalogProductImageType: null, setPref: () => {} }));
    const custom = create((set, get) => ({
      editions: {},
      saveEdition: (rowId, e) => set({ editions: { ...get().editions, [rowId]: e } }),
    }));
    stores = { table, images, prefs, custom };
  });

  it('keeps the row and its SKU, follows the new name and swaps the picture', () => {
    const recipe = { zones: [], layers: [], origin: { rowId: 'tour', name: 'Tour Classic' } };
    const first = applyCustomEdition(stores, { originRowId: 'tour', customerName: 'Djursholm', imageDataUrl: 'data:1', recipe });
    const res = updateCustomEdition(stores, { rowId: first.rowId, customerName: 'Djursholms GK', imageDataUrl: 'data:2', recipe: { ...recipe, layers: [{ id: 'l' }] } });
    expect(res).toMatchObject({ rowId: first.rowId, sku: first.sku, updated: true, name: 'Tour Classic · Djursholms GK' });
    const { rows, headers } = stores.table.getState();
    expect(rows).toHaveLength(2);
    const row = rows.find((r) => r.id === first.rowId);
    expect(row.cells[1]).toBe(first.sku);
    expect(row.cells[headers.length - 1]).toBe('Djursholms GK');
    const imgs = stores.images.getState().folders[0].images;
    expect(imgs.map((i) => i.src)).toEqual(['data:2']);
    expect(stores.custom.getState().editions[first.rowId].recipe.layers).toHaveLength(1);
  });

  it('returns null when the row is gone, so the caller saves a new one', () => {
    expect(updateCustomEdition(stores, { rowId: 'nope', customerName: 'X', imageDataUrl: 'data:1', recipe: {} })).toBeNull();
  });
});

// Calle 2026-11-13: "varför har dom döpts till No customer yet?" — a sketch without a name or
// customer is called after its product, and twins get a number in the order they were made.
describe('allDesigns titles', () => {
  const at = (t) => `draft-${t.toString(36)}-abcd`;
  const d = (t, extra = {}) => ({ id: at(t), originRowId: 'r1', at: 5000 - t, recipe: { origin: { name: 'Tour Classic' } }, ...extra });
  it('falls back to the product and numbers twins by creation order', () => {
    const list = allDesigns({ [at(1000)]: d(1000), [at(2000)]: d(2000), [at(3000)]: d(3000, { customerName: 'Klubb Ett' }) });
    const byId = Object.fromEntries(list.map((x) => [x.id, x.title]));
    expect(byId[at(1000)]).toBe('Tour Classic');
    expect(byId[at(2000)]).toBe('Tour Classic 2');
    expect(byId[at(3000)]).toBe('Klubb Ett');
  });
  it('keeps numbers stable when a later save changes the order in the list', () => {
    const list = allDesigns({ [at(1000)]: d(1000, { at: 1 }), [at(2000)]: d(2000, { at: 9999 }) });
    expect(list[0].title).toBe('Tour Classic 2');
    expect(list[1].title).toBe('Tour Classic');
  });
  it('a given name wins over customer and product', () => {
    expect(allDesigns({ x: { id: 'x', originRowId: 'r', name: 'Mässan', customerName: 'K', recipe: { origin: { name: 'P' } } } })[0].title).toBe('Mässan');
  });
});
