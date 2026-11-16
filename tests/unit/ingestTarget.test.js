import { describe, it, expect, beforeEach, vi } from 'vitest';
import { needsTargetChoice, targetOptions, carriesProducts, INGEST_MODES } from '../../src/lib/ingestTarget';

// En inloggad med produkter fick tidigare tabellen utbytt UTAN att bli tillfrågad
// (kort `ingest-replace-add-new-for-members`). Frågan ska ställas när det finns
// något att förlora — och bara då.

vi.mock('../../src/lib/cloudStorage', () => ({ saveStore: () => {} }));
vi.mock('../../src/lib/workspaceKey', async (orig) => ({
  ...(await orig()),
  wsKey: (k) => k,
  catalogKey: () => 'test-catalog',
}));

describe('när frågan ska ställas', () => {
  it('frågar en inloggad som redan har produkter', () => {
    expect(needsTargetChoice({ token: 'ingestProducts', rowCount: 300, isGuest: false })).toBe(true);
    expect(needsTargetChoice({ token: 'ingestBoth', rowCount: 1, isGuest: false })).toBe(true);
  });

  it('frågar INTE när tabellen är tom — det finns inget att förlora', () => {
    expect(needsTargetChoice({ token: 'ingestProducts', rowCount: 0, isGuest: false })).toBe(false);
  });

  it('frågar INTE en gäst — hen har redan fått ett eget varumärke före skrivningen', () => {
    expect(needsTargetChoice({ token: 'ingestProducts', rowCount: 300, isGuest: true })).toBe(false);
  });

  it('frågar INTE för en ren designavläsning — den rör aldrig tabellen', () => {
    expect(carriesProducts('captureUrl')).toBe(false);
    expect(carriesProducts('applyDesign')).toBe(false);
    expect(needsTargetChoice({ token: 'applyDesign', rowCount: 300, isGuest: false })).toBe(false);
  });
});

describe('valen', () => {
  it('sätter Lägg till först och som förval — det enda som inte kan förstöra något', () => {
    const [first] = targetOptions({ rowCount: 10 });
    expect(first.mode).toBe(INGEST_MODES.APPEND);
    expect(first.primary).toBe(true);
  });

  it('Ersätt bär en bekräftelse med ANTALET rader som försvinner', () => {
    const replace = targetOptions({ rowCount: 42 }).find((o) => o.mode === INGEST_MODES.REPLACE);
    expect(replace.confirmKey).toBeTruthy();
    expect(replace.confirmArgs).toEqual([42]);
  });

  it('nytt varumärke kan stängas av där det inte går att skapa ett', () => {
    expect(targetOptions({ rowCount: 5, canCreateBrand: false }).map((o) => o.mode))
      .toEqual([INGEST_MODES.APPEND, INGEST_MODES.REPLACE]);
  });
});

describe('appendRows — Lägg till förstör ingenting', () => {
  let store;
  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();
    store = (await import('../../src/store/useTableStore')).default;
  });

  const H = (name) => ({ id: name, name, type: 'text' });

  it('behåller befintliga rader och lägger de nya efter', () => {
    store.getState().importData([H('Name'), H('Price')], [{ id: 'r1', cells: ['A', '10'] }]);
    const res = store.getState().appendRows([H('Name'), H('Price')], [{ id: 'x', cells: ['B', '20'] }]);
    const { rows } = store.getState();
    expect(res.added).toBe(1);
    expect(rows).toHaveLength(2);
    expect(rows[0].cells).toEqual(['A', '10']);
    expect(rows[1].cells).toEqual(['B', '20']);
  });

  it('matchar kolumner på NAMN och lägger okända sist', () => {
    store.getState().importData([H('Name'), H('Price')], [{ id: 'r1', cells: ['A', '10'] }]);
    store.getState().appendRows([H('Price'), H('SKU')], [{ id: 'x', cells: ['20', 'S-1'] }]);
    const { headers, rows } = store.getState();
    expect(headers.map((h) => h.name)).toEqual(['Name', 'Price', 'SKU']);
    expect(rows[0].cells).toEqual(['A', '10', '']); // gamla raden fylls ut, inte trunkeras
    expect(rows[1].cells).toEqual(['', '20', 'S-1']);
  });

  it('ger de tillagda raderna NYA id:n, så overrides inte följer med fel produkt', () => {
    store.getState().importData([H('Name')], [{ id: 'r1', cells: ['A'] }]);
    store.getState().appendRows([H('Name')], [{ id: 'r1', cells: ['B'] }]);
    const ids = store.getState().rows.map((r) => r.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('samma sortiment igen: uppdaterar i stället för att dubblera, och egna kolumner står kvar', () => {
    store.getState().importData([H('SKU'), H('Name'), H('Price'), H('Wholesale')], [
      { id: 'r1', cells: ['A1', 'Shirt', '100', '45'] },
      { id: 'r2', cells: ['A2', 'Pants', '200', '90'] },
    ]);
    const res = store.getState().appendRows([H('SKU'), H('Name'), H('Price')], [
      { id: 'x', cells: ['A1', 'Shirt', '110'] },
      { id: 'y', cells: ['A2', 'Pants', '200'] },
      { id: 'z', cells: ['A3', 'Jacket', '300'] },
    ]);
    const { rows } = store.getState();
    expect(res).toMatchObject({ added: 1, updated: 1 });
    expect(rows).toHaveLength(3);
    expect(rows[0].cells).toEqual(['A1', 'Shirt', '110', '45']);
    expect(rows[2].cells).toEqual(['A3', 'Jacket', '300', '']);
    // Hela inläsningen är ETT ångra-steg.
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().rows).toHaveLength(2);
    expect(store.getState().rows[0].cells[2]).toBe('100');
  });

  it('en tom tabell beter sig som en vanlig import', () => {
    // Storen startar med ett standard-seed, så tomheten måste sättas explicit.
    store.getState().importData([], []);
    const res = store.getState().appendRows([H('Name')], [{ id: 'x', cells: ['A'] }]);
    expect(res.added).toBe(1);
    expect(store.getState().rows).toHaveLength(1);
  });

  it('inget att lägga till → ingen ändring', () => {
    store.getState().importData([H('Name')], [{ id: 'r1', cells: ['A'] }]);
    const before = store.getState().rows;
    expect(store.getState().appendRows([H('Name')], []).added).toBe(0);
    expect(store.getState().rows).toBe(before);
  });
});
