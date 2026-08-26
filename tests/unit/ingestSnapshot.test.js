import { describe, it, expect, beforeEach, vi } from 'vitest';

// Att ångra en inläsning är den enda vägen tillbaka från en dålig import, och
// den saknades helt fram till 2026-08-27 (mätt live i en investerardemo: en
// gäst läste in en butiks-URL på demot och kunde inte komma tillbaka).
//
// Tre regler bär funktionen, och alla tre har en tidigare bugg bakom sig:
//   1. Snapshotten måste överleva en OMLADDNING — gästens import gör det, så en
//      ångra-kopia som bara finns i minnet hade varit borta precis när den
//      behövdes.
//   2. Återställningen får aldrig räknas som en IMPORT i aktiveringstratten
//      (loadSeedTable, inte importData) — tratten är en mätt tillgång.
//   3. Gästens bilder ligger ALDRIG på disk (useImageStore.persist returnerar
//      tidigt på guestMode), så för en gäst är demo-seeden bildernas sanning:
//      återställningen måste köra seed-vägen, inte lägga tillbaka blobbar.

const table = { headers: [{ name: 'A' }], rows: [{ id: 1, cells: ['x'] }], loadSeedTable: vi.fn(), importData: vi.fn() };
const profile = { brandName: 'Maja', brandColors: [{ hex: '#111' }], brandFieldSources: { accent: { kind: 'user' } }, setField: vi.fn() };
const page = { documentStyles: { pageMargin: 20 }, specialPages: {}, pageOrder: [], overrides: {}, _undoStack: ['skräp'], loadCatalogState: vi.fn() };
const prefs = { catalogProductImageType: ['f1'], setPrefs: vi.fn() };
const images = { folders: [{ id: 'f1', images: [] }], loadSeedFolders: vi.fn() };
const ws = { isGuest: true, enterGuestMode: vi.fn(async () => {}) };

vi.mock('../../src/store/useTableStore.js', () => ({ default: { getState: () => table } }));
vi.mock('../../src/store/useProfileStore.js', () => ({ default: { getState: () => profile } }));
vi.mock('../../src/store/useCatalogPageStore.js', () => ({ default: { getState: () => page } }));
vi.mock('../../src/store/useUiPrefsStore.js', () => ({ default: { getState: () => prefs } }));
vi.mock('../../src/store/useImageStore.js', () => ({ default: { getState: () => images } }));
vi.mock('../../src/store/useWorkspaceStore.js', () => ({ default: { getState: () => ws } }));
const clearGuestClaim = vi.fn();
vi.mock('../../src/lib/guestClaim.js', () => ({ clearGuestClaim: () => clearGuestClaim() }));

const {
  captureIngestSnapshot, readIngestSnapshot, restoreIngestSnapshot, clearIngestSnapshot,
} = await import('../../src/lib/ingestSnapshot.js');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  ws.isGuest = true;
});

describe('ångra en hel inläsning', () => {
  it('snapshotten hamnar på DISK, så den överlever en omladdning', () => {
    sessionStorage.setItem('produlog-demo-brand', 'maja');
    captureIngestSnapshot({ kind: 'ingestBoth', host: 'butik.se' });

    // Läses ur localStorage av en HELT fristående läsare — samma väg en ny
    // sidladdning tar.
    const snap = readIngestSnapshot();
    expect(snap.host).toBe('butik.se');
    expect(snap.demoBrandId).toBe('maja');
    expect(snap.table.rows).toHaveLength(1);
  });

  it('bär KÄLLBOKEN, så fält importen tog ägarskap över lämnar tillbaka det', () => {
    captureIngestSnapshot({ kind: 'ingestProducts', host: 'b.se' });
    expect(readIngestSnapshot().profile.brandFieldSources).toEqual({ accent: { kind: 'user' } });
  });

  it('snapshottar bara det loadCatalogState kan skriva tillbaka', () => {
    captureIngestSnapshot({});
    const c = readIngestSnapshot().catalog;
    expect(c.documentStyles).toEqual({ pageMargin: 20 });
    expect(c._undoStack).toBeUndefined();
  });

  it('en gäst bär INGA bild-blobbar — seeden är bildernas sanning', () => {
    ws.isGuest = true;
    captureIngestSnapshot({});
    expect(readIngestSnapshot().images).toBeNull();
  });

  it('en inloggad bär biblioteket, för där finns ingen seed att falla tillbaka på', () => {
    ws.isGuest = false;
    captureIngestSnapshot({});
    expect(readIngestSnapshot().images.folders).toHaveLength(1);
  });

  it('återställer via loadSeedTable — ALDRIG via importData (tratten)', async () => {
    captureIngestSnapshot({});
    await restoreIngestSnapshot();
    expect(table.loadSeedTable).toHaveBeenCalledOnce();
    expect(table.importData).not.toHaveBeenCalled();
  });

  it('en gäst får demo-seeden körd FÖRE snapshotten läggs ovanpå', async () => {
    sessionStorage.setItem('produlog-demo-brand', 'maja');
    captureIngestSnapshot({});
    const receipt = await restoreIngestSnapshot();
    expect(ws.enterGuestMode).toHaveBeenCalledWith('maja');
    expect(receipt.reseeded).toBe(true);
    // Snapshotten vinner över seeden: gästens egna ändringar FÖRE importen
    // ska inte kastas av återställningen.
    expect(table.loadSeedTable).toHaveBeenCalledWith(expect.objectContaining({ rows: expect.any(Array) }));
  });

  it('rör inte bildbiblioteket i gästläge (loadSeedFolders slår av guestMode)', async () => {
    ws.isGuest = true;
    captureIngestSnapshot({});
    await restoreIngestSnapshot();
    expect(images.loadSeedFolders).not.toHaveBeenCalled();
  });

  it('rensar gäst-claimen — den övergivna importen får inte adopteras vid signup', async () => {
    captureIngestSnapshot({});
    await restoreIngestSnapshot();
    expect(clearGuestClaim).toHaveBeenCalled();
  });

  it('snapshotten är förbrukad efter en återställning', async () => {
    captureIngestSnapshot({});
    await restoreIngestSnapshot();
    expect(readIngestSnapshot()).toBeNull();
  });

  it('en dygnsgammal snapshot erbjuds inte — det är inte längre "det jag just gjorde"', () => {
    captureIngestSnapshot({});
    const raw = JSON.parse(localStorage.getItem('pl-ingest-undo'));
    raw.at = Date.now() - 25 * 60 * 60 * 1000;
    localStorage.setItem('pl-ingest-undo', JSON.stringify(raw));
    expect(readIngestSnapshot()).toBeNull();
  });

  it('utan snapshot händer ingenting — ingen halv återställning', async () => {
    clearIngestSnapshot();
    const receipt = await restoreIngestSnapshot();
    expect(receipt.ok).toBe(false);
    expect(table.loadSeedTable).not.toHaveBeenCalled();
  });

  it('ett för stort bildbibliotek offras — produkterna får aldrig falla med det', () => {
    ws.isGuest = false;
    const big = 'x'.repeat(1_600_000);
    images.folders = [{ id: 'f1', images: [{ src: big }] }];
    const written = captureIngestSnapshot({});
    images.folders = [{ id: 'f1', images: [] }]; // återställ fixturen
    expect(written.imagesOmitted).toBe(true);
    const snap = readIngestSnapshot();
    expect(snap.images).toBeNull();
    expect(snap.table.rows).toHaveLength(1); // produkterna kvar — hela poängen
  });
});
