import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getActiveWorkspaceId, getGuestWorkspaceId, setGuestWorkspaceId,
  wsKey, catalogKey, stripWsPrefix, BASE_KEYS, GUEST_WORKSPACE_KEY,
} from '../../src/lib/workspaceKey';
import {
  startOwnStoreBrand, listGuestBrands, activeGuestBrand,
  activateGuestBrand, leaveGuestBrand, forgetGuestBrand, guestBrandLabel,
} from '../../src/lib/guestBrands';

// Kortet `ingest-url-into-own-brand-not-over-demo`: en gäst som klistrar in sin
// butiks-URL på Majas demo ska få SIN butik som ett eget varumärke bredvid
// demot — aldrig ovanpå det.
//
// 🔑 `window` är avsiktligt odefinierat i tests/unit/setup.js. Demo-kontexten
// AVGÖRS av sökvägen, så den måste shimmas här — annars testar vi
// medlemsgrenen och tror att vi testat gästgrenen.

function inDemo(path = '/demo/catalog') {
  globalThis.window = { location: { pathname: path } };
}
function inApp() {
  globalThis.window = { location: { pathname: '/catalog' } };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  inDemo();
});
afterEach(() => { delete globalThis.window; });

describe('demot är orört tills gästen läser in något eget', () => {
  it('🔑 utan eget varumärke är utrymmet EXAKT som förut — oprefixat', () => {
    expect(getGuestWorkspaceId()).toBeNull();
    expect(getActiveWorkspaceId()).toBeNull();
    expect(wsKey(BASE_KEYS.table)).toBe('produlog-data');
    expect(catalogKey()).toBe('produlog-catalog-pages');
  });

  it('en inläst butik får ett EGET utrymme', () => {
    const entry = startOwnStoreBrand('www.byredo.com');
    expect(entry).toBeTruthy();
    expect(entry.host).toBe('byredo.com'); // www strippas — det är samma butik
    expect(getActiveWorkspaceId()).toBe(entry.id);
    expect(wsKey(BASE_KEYS.table)).toBe(`ws-${entry.id}-produlog-data`);
    // …och demots nyckel är en ANNAN. Det är hela skyddsräcket.
    expect(wsKey(BASE_KEYS.table)).not.toBe('produlog-data');
  });

  it('id:t överlever stripWsPrefix och krockar inte med katalog-suffixet', () => {
    const entry = startOwnStoreBrand('shop.se');
    // cloudStorage klipper ws-<id>- av; basnyckeln måste komma ut hel.
    expect(stripWsPrefix(wsKey(BASE_KEYS.table))).toBe(BASE_KEYS.table);
    // `::` är katalogens separator — ett id som bar ett sådant hade delat nyckeln.
    expect(entry.id).not.toMatch(/[:-]/);
  });

  it('en ANDRA inläsning stannar i samma egna varumärke', () => {
    const first = startOwnStoreBrand('byredo.com');
    const second = startOwnStoreBrand('annanbutik.se');
    expect(second).toBeNull();
    expect(getActiveWorkspaceId()).toBe(first.id);
    expect(listGuestBrands()).toHaveLength(1);
  });
});

describe('väljaren: byta mellan demot och sin egen butik', () => {
  it('lämna → tillbaka till demots oprefixade utrymme, butiken finns kvar', () => {
    const entry = startOwnStoreBrand('byredo.com');
    leaveGuestBrand();
    expect(getActiveWorkspaceId()).toBeNull();
    expect(wsKey(BASE_KEYS.table)).toBe('produlog-data');
    // Butiken ligger kvar i listan — den är ett klick bort, inte borta.
    expect(listGuestBrands().map((b) => b.id)).toEqual([entry.id]);
    expect(activeGuestBrand()).toBeNull();
  });

  it('byta tillbaka ger samma utrymme igen', () => {
    const entry = startOwnStoreBrand('byredo.com');
    leaveGuestBrand();
    expect(activateGuestBrand(entry.id)).toBe(true);
    expect(getActiveWorkspaceId()).toBe(entry.id);
    expect(activeGuestBrand().host).toBe('byredo.com');
  });

  it('ett okänt id aktiverar ingenting', () => {
    expect(activateGuestBrand('guestfinnsinte')).toBe(false);
    expect(getActiveWorkspaceId()).toBeNull();
  });

  it('ångra hela inläsningen glömmer varumärket och släpper utrymmet', () => {
    const entry = startOwnStoreBrand('byredo.com');
    forgetGuestBrand(entry.id);
    expect(listGuestBrands()).toEqual([]);
    expect(getActiveWorkspaceId()).toBeNull();
  });

  it('etiketten säger vilken butik det är', () => {
    expect(guestBrandLabel({ host: 'byredo.com' }, 'Din butik')).toBe('Din butik · byredo.com');
    expect(guestBrandLabel({ host: '' }, 'Din butik')).toBe('Din butik');
  });
});

describe('gästutrymmet läcker aldrig in i appen', () => {
  it('🔑 utanför /demo ignoreras gästpekaren helt', () => {
    startOwnStoreBrand('byredo.com');
    inApp();
    // En inloggad som råkar ha en gammal gästpekare kvar ska ALDRIG hamna i
    // gästens utrymme — där ligger någon annans sandlåda.
    expect(getActiveWorkspaceId()).toBeNull();
    localStorage.setItem('produlog-active-team-id', 'team-42');
    expect(getActiveWorkspaceId()).toBe('team-42');
    expect(wsKey(BASE_KEYS.table)).toBe('ws-team-42-produlog-data');
  });

  it('setGuestWorkspaceId(null) städar nyckeln', () => {
    setGuestWorkspaceId('guestabc');
    expect(localStorage.getItem(GUEST_WORKSPACE_KEY)).toBe('guestabc');
    setGuestWorkspaceId(null);
    expect(localStorage.getItem(GUEST_WORKSPACE_KEY)).toBeNull();
  });
});
