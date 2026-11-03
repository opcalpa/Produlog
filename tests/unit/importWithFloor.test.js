// importWithFloor — golvet EN gång för alla importdörrar (Calle 2026-11-03:
// "samma förbättrade import för inloggade … paritet mellan alla versioner").
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const prefs = { setPref: vi.fn(), setPrefs: vi.fn() };
vi.mock('../../src/store/useProfileStore.js', () => ({ default: { getState: () => ({}) } }));
vi.mock('../../src/store/useCatalogPageStore.js', () => ({ default: { getState: () => ({}) } }));
vi.mock('../../src/store/useTableStore.js', () => ({ default: { getState: () => ({}) } }));
vi.mock('../../src/store/useImageStore.js', () => ({ default: { getState: () => ({}) } }));
vi.mock('../../src/store/useWorkspaceStore.js', () => ({ default: { getState: () => ({ isGuest: true }) } }));
vi.mock('../../src/store/useUiPrefsStore.js', () => ({ default: { getState: () => prefs } }));
vi.mock('../../src/lib/supabase.js', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));

const LISTING = {
  siteName: 'Vanbruun', chapter: 'Alla Förlovningsringar', from: 'nav', url: 'https://vanbruun.com/sv-se/f%C3%B6rlovningsringar', total: 60, images: 'upgraded:0',
  products: ['Celeste', 'Celine', 'Angelica'].map((n) => ({
    '@type': 'Product', name: n, image: [`https://vanbruun.com/__media-service/img/product/1600/${n}.jpg`],
    offers: { price: '9900', priceCurrency: 'SEK' }, category: 'Alla Förlovningsringar',
  })),
};
const CLIENT_RENDERED = { error: 'x', reason: 'client-rendered' };

let captureCalls;
beforeEach(() => {
  captureCalls = [];
  prefs.setPref.mockClear();
  globalThis.fetch = vi.fn(async (url, init) => {
    if (String(url).includes('/api/capture-site')) {
      captureCalls.push(JSON.parse(init.body));
      return { ok: true, status: 200, json: async () => ({ domStyles: { headingFont: 'Inter' }, listing: LISTING }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
});
afterEach(() => { delete globalThis.fetch; });

async function load() {
  vi.resetModules();
  return import('../../src/lib/brandIngest.js');
}

describe('importWithFloor', () => {
  it('dörren föll för att butiken ritas i webbläsaren → golvet läser produktkorten', async () => {
    const { importWithFloor } = await load();
    const phases = [];
    const out = await importWithFloor('vanbruun.com', async () => CLIENT_RENDERED, { onPhase: (p) => phases.push(p) });
    expect(out.error).toBeUndefined();
    expect(out.rows).toHaveLength(3);
    expect(out.shopName).toBe('Vanbruun');
    expect(out.listing).toMatchObject({ chapter: 'Alla Förlovningsringar', total: 60 });
    expect(out.floorDesign?.listing).toBeTruthy(); // avläsningen återanvänds för logga/färger
    expect(phases).toEqual(['render']);
    expect(captureCalls).toEqual([{ url: 'https://vanbruun.com', listing: true }]);
  });

  it('granskningsdörrarna (inloggad onboarding, tabellens dialog) får kolumndoktorns förslag', async () => {
    const { importWithFloor } = await load();
    const out = await importWithFloor('vanbruun.com', async () => CLIENT_RENDERED, { review: true });
    expect(Array.isArray(out.suggestions)).toBe(true);
    expect(out.suggestions.length).toBe(out.headers.length);
  });

  it('lyckad dörr, gästtak eller okänd orsak → golvet rörs aldrig', async () => {
    const { importWithFloor } = await load();
    const ok = { headers: [{ name: 'Produktnamn' }], rows: [['a']] };
    expect(await importWithFloor('x.com', async () => ok)).toBe(ok);
    const gate = { needsSignup: true, error: 'tak', reason: 'client-rendered' };
    expect(await importWithFloor('x.com', async () => gate)).toBe(gate);
    const other = { error: 'feed trasig' };
    expect(await importWithFloor('x.com', async () => other)).toBe(other);
    expect(captureCalls).toHaveLength(0);
  });

  it('golvet hittade för lite → dörrens ärliga felsvar står kvar', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ domStyles: {}, listing: { ...LISTING, products: LISTING.products.slice(0, 2) } }) }));
    const { importWithFloor } = await load();
    expect(await importWithFloor('x.com', async () => CLIENT_RENDERED)).toBe(CLIENT_RENDERED);
  });
});

describe('noteImportSource', () => {
  it('golvets import minns, en vanlig import nollar minnet', async () => {
    const { noteImportSource } = await load();
    noteImportSource({ rows: [1, 2, 3], host: 'vanbruun.com', listing: { count: 3, total: 60, chapter: 'Ringar' } });
    expect(prefs.setPref).toHaveBeenLastCalledWith('floorImport', { count: 3, total: 60, chapter: 'Ringar', host: 'vanbruun.com' });
    noteImportSource({ rows: [1] });
    expect(prefs.setPref).toHaveBeenLastCalledWith('floorImport', null);
  });
});
