import { describe, it, expect, beforeEach, vi } from 'vitest';

// Kort `lib-claim-carries-library`. Mätt 2026-11-03: claimen läste tabell,
// katalog och profil ur localStorage, men biblioteket ligger i IndexedDB och
// lästes aldrig. Och speglingen URL→bibliotek körs bara vid cellredigering,
// inte vid importData, så inte ens butiksbilderna kom tillbaka. Alla gästens
// bilder var borta efter registreringen.

const table = { importData: vi.fn() };
const idb = new Map();
vi.mock('../../src/store/useTableStore.js', () => ({ default: { getState: () => table } }));
vi.mock('../../src/store/useCatalogPageStore.js', () => ({ default: { getState: () => ({ loadCatalogState: vi.fn() }) } }));
vi.mock('../../src/store/useProfileStore.js', () => ({ default: { getState: () => ({ brandLogo: '', setField: vi.fn(), setBrandColors: vi.fn(), setBrandLogo: vi.fn() }) } }));
vi.mock('../../src/lib/idbStorage.js', () => ({
  read: async (k) => idb.get(k) ?? null,
  write: async (k, v) => { idb.set(k, v); return true; },
  remove: async (k) => { idb.delete(k); },
}));
vi.mock('../../src/lib/cloudStorage.js', () => ({ saveStore: () => {}, loadStore: async () => null }));

const { markGuestWork, claimGuestWorkspace } = await import('../../src/lib/guestClaim.js');
const { setGuestWorkspaceId } = await import('../../src/lib/workspaceKey.js');
const { default: useImageStore } = await import('../../src/store/useImageStore.js');

const OWN_TABLE = { headers: [{ name: 'Name' }], rows: [{ id: 1, cells: ['Gypsy Water'] }] };
const img = (id, extra = {}) => ({ id, name: `${id}.jpg`, src: `https://shop.example/${id}.jpg`, tags: { skus: [], roles: ['main'] }, ...extra });
const GUEST_LIB = {
  schemaVersion: 2,
  folders: [{
    id: 'shop', name: 'Byredo', defaults: {}, children: [
      { id: 'sub', name: 'Detaljer', defaults: {}, children: [], images: [img('b')] },
    ],
    images: [img('a'), img('trashed', { deletedAt: 1 })],
  }],
  customRoles: [{ id: 'flacon', label: 'Flacon' }],
  imageSelections: { 'product|BY-1|main': 'a' },
};

function asGuestWithOwnBrand() {
  setGuestWorkspaceId('g1');
  markGuestWork('import', { rows: 1 });
  localStorage.setItem('ws-g1-produlog-data', JSON.stringify(OWN_TABLE));
  idb.set('ws-g1-produlog-images', GUEST_LIB);
  setGuestWorkspaceId(null);
}

beforeEach(() => {
  localStorage.clear();
  idb.clear();
  vi.clearAllMocks();
  setGuestWorkspaceId(null);
  useImageStore.setState({ folders: [{ id: '_templates', name: 'Templates', children: [], images: [] }], customRoles: [], imageSelections: {}, hydrated: false });
});

describe('registreringen tar med bildbiblioteket', () => {
  it('bilderna följer med, papperskorgen stannar, och kvittot räknar dem', async () => {
    asGuestWithOwnBrand();
    const receipt = await claimGuestWorkspace();
    expect(receipt.rows).toBe(1);
    expect(receipt.images).toBe(2);
    const { folders, customRoles, imageSelections } = useImageStore.getState();
    expect(folders.map((f) => f.name)).toEqual(['Byredo']); // tomma mallmappar ersatta
    const ids = JSON.stringify(folders);
    expect(ids).toContain('"a"');
    expect(ids).toContain('"b"');
    expect(ids).not.toContain('trashed');
    expect(customRoles.map((r) => r.id)).toEqual(['flacon']);
    expect(imageSelections['product|BY-1|main']).toBe('a');
  });

  it('ett konto som redan har bilder behåller dem och får gästens mappar efter', async () => {
    useImageStore.setState({ folders: [{ id: 'mine', name: 'Mina', children: [], images: [img('m')] }] });
    asGuestWithOwnBrand();
    const receipt = await claimGuestWorkspace();
    expect(receipt.images).toBe(2);
    expect(useImageStore.getState().folders.map((f) => f.name)).toEqual(['Mina', 'Byredo']);
  });

  it('en gäst utan eget varumärke (demo) har inget bibliotek att ta med', async () => {
    markGuestWork('import', { rows: 1 });
    localStorage.setItem('produlog-data', JSON.stringify(OWN_TABLE));
    const receipt = await claimGuestWorkspace();
    expect(receipt.images).toBe(0);
    expect(useImageStore.getState().folders.map((f) => f.name)).toEqual(['Templates']);
  });

  it('ett trasigt bibliotek stoppar inte raderna', async () => {
    asGuestWithOwnBrand();
    idb.set('ws-g1-produlog-images', { folders: 'nonsense' });
    const receipt = await claimGuestWorkspace();
    expect(receipt.rows).toBe(1);
    expect(table.importData).toHaveBeenCalled();
  });
});
