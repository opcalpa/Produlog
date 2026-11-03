import { describe, it, expect } from 'vitest';
import { groupingToGroupBy, groupByToGrouping, groupingFromHeaders } from '../../src/lib/grouping';

// Kapitelindelningen som dokumentdata. Testerna vaktar tre saker:
// NOLLREGRESSION (ingen grouping = av, exakt som före), ROLL-nyckeln (index
// flyttar när kolumner dras om, rollen gör inte det), och att en försvunnen
// kolumn ger AV i stället för en tyst omgruppering på fel kolumn.

const H = (name, role) => ({ id: name, name, ...(role ? { role } : {}) });

const tagged = [H('Namn'), H('Rum', 'category-1'), H('Serie', 'category-2'), H('Pris')];
const legacy = [H('Namn'), H('Category'), H('Subcategory'), H('Pris')];

describe('grouping — sparad form ↔ panelens index', () => {
  it('ingen grouping = av (nollregression för varje befintlig katalog)', () => {
    expect(groupingToGroupBy(undefined, tagged).enabled).toBe(false);
    expect(groupingToGroupBy(null, tagged).columnIndex).toBeNull();
  });

  it('roll → index, båda nivåerna', () => {
    const g = groupingToGroupBy(
      { primary: { role: 'category-1' }, secondary: { role: 'category-2' } },
      tagged,
    );
    expect(g).toMatchObject({ enabled: true, columnIndex: 1, secondaryColumnIndex: 2 });
  });

  it('rollen överlever att kolumnerna dras om — index gör det inte', () => {
    const reordered = [H('Pris'), H('Serie', 'category-2'), H('Namn'), H('Rum', 'category-1')];
    const g = groupingToGroupBy({ primary: { role: 'category-1' } }, reordered);
    expect(g.columnIndex).toBe(3); // följde rollen, inte platsen
  });

  it('borttagen kolumn ger AV, aldrig en gissad ersättare', () => {
    const g = groupingToGroupBy({ primary: { role: 'category-3' } }, tagged);
    expect(g.enabled).toBe(false);
  });

  it('legacy utan rolltagg nycklas på namn', () => {
    const saved = groupByToGrouping(
      { enabled: true, columnIndex: 1, secondaryColumnIndex: null, showPrimaryImage: true, showSecondaryImage: true },
      legacy,
    );
    expect(saved.primary).toEqual({ name: 'Category' });
    expect(groupingToGroupBy(saved, legacy).columnIndex).toBe(1);
  });

  it('rundtur index → sparad → index är stabil', () => {
    // `showDescription` tillkom 2026-09-02 (kategoribandets innehållsväxlar) och
    // rider med i rundturen som bildflaggorna. Default PÅ — en katalog som redan
    // visar sina kategoribeskrivningar får inte tappa dem för att nyckeln kom.
    const before = { enabled: true, columnIndex: 1, secondaryColumnIndex: 2, showPrimaryImage: false, showSecondaryImage: true, showDescription: true, showPrimaryHeader: false, showSecondaryHeader: true };
    const after = groupingToGroupBy(groupByToGrouping(before, tagged), tagged);
    expect(after).toEqual(before);
  });

  it('dolda kapitelrubriker överlever rundturen och är PÅ som default', () => {
    // Calle 2026-11-03: "kunna Hide hela category-indelningen". Dölja är ett val
    // på grupperingen, och en katalog utan nyckeln visar sina rubriker som förut.
    const off = groupingToGroupBy(groupByToGrouping({ enabled: true, columnIndex: 1, secondaryColumnIndex: null }, tagged), tagged);
    expect(off.showPrimaryHeader).toBe(true);
    expect(off.showSecondaryHeader).toBe(true);
    const hidden = groupingToGroupBy({ ...groupByToGrouping({ enabled: true, columnIndex: 1 }, tagged), showPrimaryHeader: false }, tagged);
    expect(hidden.showPrimaryHeader).toBe(false);
    expect(hidden.enabled).toBe(true);
  });

  it('beskrivningsflaggan överlever rundturen även avstängd', () => {
    const before = { enabled: true, columnIndex: 1, secondaryColumnIndex: null, showPrimaryImage: true, showSecondaryImage: true, showDescription: false, showPrimaryHeader: true, showSecondaryHeader: true };
    expect(groupingToGroupBy(groupByToGrouping(before, tagged), tagged)).toEqual(before);
  });

  it('avstängd gruppering sparas som null, inte som ett tomt objekt', () => {
    expect(groupByToGrouping({ enabled: false, columnIndex: null }, tagged)).toBeNull();
    expect(groupByToGrouping({ enabled: true, columnIndex: null }, tagged)).toBeNull();
  });
});

describe('groupingFromHeaders — dirigentens default', () => {
  it('grupperar på de kategorikolumner datan faktiskt har', () => {
    const g = groupingFromHeaders(tagged);
    expect(g.primary).toEqual({ role: 'category-1' });
    expect(g.secondary).toEqual({ role: 'category-2' });
  });

  it('ingen kategorikolumn → null, så "platt lista" är ärligt', () => {
    expect(groupingFromHeaders([H('Namn'), H('Pris')])).toBeNull();
  });

  it('legacy-namn fungerar också (kataloger som aldrig taggats)', () => {
    expect(groupingFromHeaders(legacy).primary).toEqual({ name: 'Category' });
  });
});
