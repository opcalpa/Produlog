import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  rowAnchorPageId,
  isRowAnchorPageId,
  rowIdFromAnchorPageId,
  makeRowAnchorPage,
} from '../../src/lib/rowAnchorPages';

// Fria objekt på produktsidor ankras i en RAD, inte i ett sidnummer. Sidan är
// härledd: pagineringen mäter om vid varje ändring, så "sida 3" byter innehåll.
// Testerna pinnar tre saker: att adressen är radbaserad, att sentinelsidan
// skapas av sig själv vid första objektet, och att en raderad rad städas bort.

vi.mock('../../src/lib/cloudStorage', () => ({ saveStore: () => {} }));
vi.mock('../../src/lib/workspaceKey', () => ({ catalogKey: () => 'test-catalog' }));

describe('rowAnchorPages — adressen', () => {
  it('bygger och läser tillbaka radens id', () => {
    expect(rowAnchorPageId('r7')).toBe('row::r7');
    expect(rowIdFromAnchorPageId('row::r7')).toBe('r7');
  });

  it('skiljer radankare från vanliga sidor', () => {
    expect(isRowAnchorPageId('row::r7')).toBe(true);
    expect(isRowAnchorPageId('page_front')).toBe(false);
    expect(isRowAnchorPageId(undefined)).toBe(false);
    expect(rowIdFromAnchorPageId('page_front')).toBe(null);
  });

  it('tål id:n som innehåller kolon (uuid-liknande rader)', () => {
    const id = rowAnchorPageId('a::b');
    expect(rowIdFromAnchorPageId(id)).toBe('a::b');
  });

  it('sentinelsidan har samma form som en vanlig sida', () => {
    const p = makeRowAnchorPage('row::r1');
    expect(p).toMatchObject({ id: 'row::r1', type: 'rowAnchor' });
    expect(Array.isArray(p.elements)).toBe(true);
  });
});

describe('store — sentinelsidor', () => {
  let store;
  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();
    store = (await import('../../src/store/useCatalogPageStore')).default;
  });

  it('skapar sentinelsidan vid FÖRSTA objektet — det finns ingen sidpost att skapa den från', () => {
    const s = store.getState();
    expect(s.specialPages['row::r1']).toBeUndefined();
    const id = s.addElement('row::r1', { type: 'shape', shape: 'rectangle', x: 60, y: 60, width: 10, height: 10 });
    expect(id).toBeTruthy();
    const page = store.getState().specialPages['row::r1'];
    expect(page.type).toBe('rowAnchor');
    expect(page.elements).toHaveLength(1);
  });

  it('en okänd VANLIG sida skapas fortfarande inte (oförändrat beteende)', () => {
    const id = store.getState().addElement('page_nonexistent', { type: 'shape' });
    expect(id).toBeUndefined();
    expect(store.getState().specialPages.page_nonexistent).toBeUndefined();
  });

  it('drag/uppdatering/borttagning fungerar oförändrat på en sentinel', () => {
    const s = store.getState();
    const id = s.addElement('row::r1', { type: 'shape', x: 60, y: 60, width: 10, height: 10 });
    store.getState().updateElement('row::r1', id, { x: 120 });
    expect(store.getState().specialPages['row::r1'].elements[0].x).toBe(120);
    store.getState().removeElement('row::r1', id);
    expect(store.getState().specialPages['row::r1'].elements).toHaveLength(0);
  });

  it('sentinels ligger UTANFÖR pageOrder — de får aldrig bli egna sidor i rälsen', () => {
    const before = store.getState().pageOrder.length;
    store.getState().addElement('row::r1', { type: 'shape' });
    expect(store.getState().pageOrder).toHaveLength(before);
    expect(store.getState().pageOrder.some((e) => e.id === 'row::r1')).toBe(false);
  });

  it('gcRowAnchors släpper sentinels vars rad är borta men rör inga vanliga sidor', () => {
    const s = store.getState();
    s.addElement('row::r1', { type: 'shape' });
    s.addElement('row::r2', { type: 'shape' });
    s.addElement('page_front', { type: 'shape' });
    store.getState().gcRowAnchors(new Set(['r2']));
    const pages = store.getState().specialPages;
    expect(pages['row::r1']).toBeUndefined();
    expect(pages['row::r2']).toBeDefined();
    expect(pages.page_front.elements).toHaveLength(1);
  });

  it('gcRowAnchors är en no-op när alla rader finns kvar', () => {
    store.getState().addElement('row::r1', { type: 'shape' });
    const before = store.getState().specialPages;
    store.getState().gcRowAnchors(new Set(['r1']));
    expect(store.getState().specialPages).toBe(before);
  });

  it('jämför rad-id som sträng — en numerisk rad ska inte städas bort', () => {
    store.getState().addElement(rowAnchorPageId(12), { type: 'shape' });
    store.getState().gcRowAnchors(new Set(['12']));
    expect(store.getState().specialPages['row::12']).toBeDefined();
  });
});
