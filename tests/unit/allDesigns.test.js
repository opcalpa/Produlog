import { describe, it, expect } from 'vitest';
import { allDesigns, designTitle } from '../../src/lib/customizer/drafts.js';

describe('allDesigns / designTitle', () => {
  const drafts = {
    a: { id: 'a', originRowId: 'r1', customerName: 'Djursholms GK', recipe: { origin: { name: 'Tour Classic' } }, at: 1 },
    b: { id: 'b', originRowId: 'r2', name: 'Mässan, förslag 2', customerName: '', recipe: { origin: { name: 'Tee' } }, at: 3, editionRowId: 'e1' },
    c: { id: 'c', originRowId: null, customerName: 'Uppladdad', at: 5 },
  };
  it('lists every design on a product, newest first; a design without product cannot be opened', () => {
    expect(allDesigns(drafts).map((d) => d.id)).toEqual(['b', 'a']);
  });
  it('knows which are in the catalogue', () => {
    expect(allDesigns(drafts, new Set(['e1']))[0].inCatalog).toBe(true);
    expect(allDesigns(drafts, new Set())[0].inCatalog).toBe(false);
  });
  it('a title: own name, then customer, then product', () => {
    expect(designTitle(drafts.b)).toBe('Mässan, förslag 2');
    expect(designTitle(drafts.a)).toBe('Djursholms GK');
    expect(designTitle({ recipe: { origin: { name: 'Tee' } } })).toBe('Tee');
    expect(designTitle({}, 'Namnlös')).toBe('Namnlös');
  });
});
