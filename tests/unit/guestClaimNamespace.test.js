import { describe, it, expect, beforeEach, vi } from 'vitest';

// Sedan `ingest-url-into-own-brand-not-over-demo` kan gästens EGNA butik ligga i
// ett prefixat utrymme (`ws-<guestId>-…`) medan demo-varumärkena fortfarande
// ligger oprefixat. Registreringen måste då adoptera KUNDENS butik, inte demots
// åtta exempelrader.
//
// 🔑 DET HÄR ÄR KORTETS FARLIGASTE VÄG. "SIGN UP TO SAVE YOUR DATA" är ett
// löfte; att uppfylla det med fel data är värre än att inte uppfylla det alls,
// eftersom användaren tror att hon har sitt och upptäcker det långt senare.

const table = { importData: vi.fn() };
const page = { loadCatalogState: vi.fn() };
const profile = { brandLogo: '', setField: vi.fn(), setBrandColors: vi.fn(), setBrandLogo: vi.fn() };

vi.mock('../../src/store/useTableStore.js', () => ({ default: { getState: () => table } }));
vi.mock('../../src/store/useCatalogPageStore.js', () => ({ default: { getState: () => page } }));
vi.mock('../../src/store/useProfileStore.js', () => ({ default: { getState: () => profile } }));

const { markGuestWork, hasClaimableGuestWork, claimGuestWorkspace, clearGuestClaim, claimGuardsActiveSpace } =
  await import('../../src/lib/guestClaim.js');
const { setGuestWorkspaceId } = await import('../../src/lib/workspaceKey.js');

const DEMO_TABLE = { headers: [{ name: 'Demo' }], rows: [{ id: 1, cells: ['Maja-rad'] }] };
const OWN_TABLE = {
  headers: [{ name: 'Produktnamn' }, { name: 'Pris' }],
  rows: [{ id: 9, cells: ["Bal d'Afrique", '330 USD'] }, { id: 10, cells: ['Gypsy Water', '330 USD'] }],
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  delete globalThis.window;
  // Demots data ligger alltid kvar på basnycklarna — det är poängen med kortet.
  localStorage.setItem('produlog-data', JSON.stringify(DEMO_TABLE));
});

describe('registreringen adopterar rätt utrymme', () => {
  it('utan eget varumärke: basnycklarna, precis som förut', async () => {
    markGuestWork('ingestProducts');
    expect(hasClaimableGuestWork()).toBe(true);
    const receipt = (await claimGuestWorkspace());
    expect(receipt.rows).toBe(1);
    expect(table.importData).toHaveBeenCalledWith(DEMO_TABLE.headers, DEMO_TABLE.rows);
  });

  it('🔑 med eget varumärke: KUNDENS butik, inte demots rader', async () => {
    globalThis.window = { location: { pathname: '/demo/catalog' } };
    setGuestWorkspaceId('guestabc123');
    localStorage.setItem('ws-guestabc123-produlog-data', JSON.stringify(OWN_TABLE));
    markGuestWork('ingestProducts');

    expect(hasClaimableGuestWork()).toBe(true);
    const receipt = (await claimGuestWorkspace());
    expect(receipt.rows).toBe(2);
    expect(table.importData).toHaveBeenCalledWith(OWN_TABLE.headers, OWN_TABLE.rows);
    // Demots rad får ALDRIG följa med.
    expect(JSON.stringify(table.importData.mock.calls)).not.toContain('Maja-rad');
  });

  it('🔑 claimen läser utrymmet ur MARKÖREN, inte ur pekaren', async () => {
    // Efter registreringen är sökvägen inte /demo längre och den aktiva
    // pekaren visar det nya kontot. Hade claimen frågat getGuestWorkspaceId()
    // just då hade den fått null och adopterat demot.
    globalThis.window = { location: { pathname: '/demo/catalog' } };
    setGuestWorkspaceId('guestabc123');
    localStorage.setItem('ws-guestabc123-produlog-data', JSON.stringify(OWN_TABLE));
    markGuestWork('ingestProducts');

    // …registreringen sker: ny kontext, ny pekare.
    globalThis.window = { location: { pathname: '/catalog' } };
    localStorage.setItem('produlog-active-team-id', 'team-nytt');

    const receipt = (await claimGuestWorkspace());
    expect(receipt.rows).toBe(2);
    expect(table.importData).toHaveBeenCalledWith(OWN_TABLE.headers, OWN_TABLE.rows);
  });

  it('tomt eget utrymme claimas inte — en tom import är ingen gåva', async () => {
    globalThis.window = { location: { pathname: '/demo/catalog' } };
    setGuestWorkspaceId('guesttom');
    markGuestWork('ingestProducts');
    // Demots rader finns, men INTE i gästens utrymme → ingenting att adoptera.
    expect(hasClaimableGuestWork()).toBe(false);
    expect((await claimGuestWorkspace())).toBeNull();
    expect(table.importData).not.toHaveBeenCalled();
  });

  it('utan markör claimas ingenting alls', async () => {
    clearGuestClaim();
    expect(hasClaimableGuestWork()).toBe(false);
    expect((await claimGuestWorkspace())).toBeNull();
  });
});

describe('claimen skyddar sitt eget utrymme, inte demots (demo-pick-after-import-skips-the-seed)', () => {
  it('🔑 import i eget varumärke, sedan byte till ett demo: demot ska seedas', () => {
    setGuestWorkspaceId('guestabc123');
    localStorage.setItem('ws-guestabc123-produlog-data', JSON.stringify(OWN_TABLE));
    markGuestWork('import');
    // Bannerns demobyte: leaveGuestBrand() nollar pekaren, claimen ligger kvar.
    setGuestWorkspaceId(null);
    expect(hasClaimableGuestWork()).toBe(true);
    expect(claimGuardsActiveSpace()).toBe(false);
  });

  it('står gästen kvar i sitt eget varumärke skyddas importen', () => {
    setGuestWorkspaceId('guestabc123');
    localStorage.setItem('ws-guestabc123-produlog-data', JSON.stringify(OWN_TABLE));
    markGuestWork('import');
    expect(claimGuardsActiveSpace()).toBe(true);
  });

  it('äldre claim utan eget utrymme (import i demots utrymme) skyddas som förut', () => {
    markGuestWork('import');
    expect(claimGuardsActiveSpace()).toBe(true);
  });

  it('ingen claim: inget skydd', () => {
    expect(claimGuardsActiveSpace()).toBe(false);
  });
});
