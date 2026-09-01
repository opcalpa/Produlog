// Ett nytt varumärke måste öppna en katalog som RENDERAR (Calles fynd 2026-09-01).
//
// Buggen: seeden skrev `{ specialPages: {}, pageOrder: [] }` för katalognyckeln.
// `loadFromStorage` gör `stored?.pageOrder ?? defaults` — och ett tomt objekt är
// inte nullish, så defaulterna hoppades över. Följden: varje nytt varumärke fick
// en katalog UTAN `__data_pages__` i sidordningen, alltså noll produktsidor hur
// många produkter tabellen än hade, och utan en enda specialsida att tända.
//
// Calle trodde först att URL-importen var boven. Den var oskyldig — den fyllde
// tabellen korrekt. Testet vaktar därför BÅDA halvorna: att katalognyckeln inte
// seedas, och att tabellen fortfarande seedas (den behöver sina kolumner).

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { seedEmptyWorkspace } from '../../src/components/workspace/emptyWorkspaceSeed';
import { BASE_KEYS } from '../../src/lib/workspaceKey';

const store = new Map();

beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    setItem: (k, v) => store.set(k, v),
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    removeItem: (k) => store.delete(k),
  });
});

const TEAM = 'team-abc';
const key = (base) => `ws-${TEAM}-${base}`;

describe('seedEmptyWorkspace', () => {
  it('rör ALDRIG katalognyckeln — storen ska hydrera sina defaults', () => {
    seedEmptyWorkspace(TEAM);
    expect(
      store.has(key(BASE_KEYS.catalog)),
      'en seedad katalognyckel hoppar över defaulterna → tom katalog',
    ).toBe(false);
  });

  it('seedar fortfarande tabellen med kolumner men noll rader', () => {
    seedEmptyWorkspace(TEAM);
    const table = JSON.parse(store.get(key(BASE_KEYS.table)));
    expect(table.rows).toEqual([]);
    expect(table.headers.length, 'utan kolumner blir tabellen oanvändbar').toBeGreaterThan(0);
  });

  it('seedar de övriga tomma formerna', () => {
    seedEmptyWorkspace(TEAM);
    expect(JSON.parse(store.get(key(BASE_KEYS.images)))).toEqual({ folders: [] });
    expect(JSON.parse(store.get(key(BASE_KEYS.profile)))).toEqual({});
    expect(JSON.parse(store.get(key(BASE_KEYS.brandKits)))).toEqual([]);
  });

  it('utan teamId skrivs ingenting alls', () => {
    seedEmptyWorkspace('');
    expect(store.size).toBe(0);
  });

  // A/B: beviset att den GAMLA formen verkligen var trasig. `??` faller bara
  // på null/undefined, så ett tomt objekt vinner över defaulterna.
  it('den gamla seed-formen hade slagit ut defaulterna (regressionsbeviset)', () => {
    const gammal = { specialPages: {}, pageOrder: [] };
    expect(gammal.pageOrder ?? ['__data_pages__']).toEqual([]);
    expect(Object.keys(gammal.specialPages ?? { page_front: {} })).toEqual([]);
    // Utan nyckeln alls faller den tillbaka som den ska:
    const ingen = undefined;
    expect(ingen?.pageOrder ?? ['__data_pages__']).toEqual(['__data_pages__']);
  });
});

// Reparationen av REDAN skapade varumärken. Seed-fixen räddar bara nya; de som
// hann skapas bär kvar den tomma formen på disk, och utan det här hade enda
// vägen ut varit att radera varumärket och börja om.
describe('tomt sparat läge repareras vid inläsning', () => {
  const DEFAULT_ORDER = [{ id: 'page_front' }, { id: '__data_pages__' }];
  const DEFAULT_PAGES = { page_front: {}, page_toc: {} };
  // Exakt uttrycket i useCatalogPageStore.
  const repairOrder = (st) => (Array.isArray(st?.pageOrder) && st.pageOrder.length ? st.pageOrder : DEFAULT_ORDER);
  const repairPages = (st) => (st?.specialPages && Object.keys(st.specialPages).length ? st.specialPages : DEFAULT_PAGES);

  it('ett skadat varumärke får tillbaka produktsidorna', () => {
    const skadat = { specialPages: {}, pageOrder: [] };
    expect(repairOrder(skadat).some((e) => e.id === '__data_pages__')).toBe(true);
    expect(Object.keys(repairPages(skadat))).toContain('page_front');
  });

  it('en RIKTIG sparad ordning rörs aldrig — användarens sidor är hennes', () => {
    const egen = { specialPages: { page_front: { enabled: false } }, pageOrder: [{ id: '__data_pages__' }] };
    expect(repairOrder(egen)).toEqual([{ id: '__data_pages__' }]);
    expect(repairPages(egen)).toEqual({ page_front: { enabled: false } });
  });

  it('saknad nyckel beter sig som förut', () => {
    expect(repairOrder(undefined)).toBe(DEFAULT_ORDER);
    expect(repairPages(undefined)).toBe(DEFAULT_PAGES);
  });
});
