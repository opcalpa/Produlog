import { describe, it, expect, beforeEach } from 'vitest';
import { buildCatalogPlan } from '../../src/agent/buildCatalogPlan';
import { applyCatalogPlan } from '../../src/agent/generateCatalog';
import { buildCatalogSnapshot } from '../../src/lib/shareCatalog';
import { planToSnapshot } from '../../src/agent/planToSnapshot';
import useTableStore from '../../src/store/useTableStore';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useProfileStore from '../../src/store/useProfileStore';
import useImageStore from '../../src/store/useImageStore';
import { defaultSpecialPages, defaultPageOrder, defaultDocumentStyles } from '../../src/data/catalogDefaults';

// PARITETSTESTET ÄR KORTET (mcp-plan-to-snapshot, 2026-09-03).
//
// Från och med nu finns TVÅ producenter av samma katalogform: klientvägen
// (applyCatalogPlan → buildCatalogSnapshot, via zustand) och server-vägen
// (planToSnapshot, ren). Två producenter utan paritetsvakt är exakt den
// defektklass som gav labelStyle-läckan 2026-09-03 — en nyckel som bara den
// ena vägen satte — och de fyra "två bilder av samma data"-buggarna före den.
//
// Testet jämför inte fält för fält på måfå: det kör SAMMA plan genom båda
// vägarna och kräver samma resultat, modulo det som med rätta skiljer
// (genererade id:n och tidsstämplar).

const CSV = [
  'Name,SKU,Category,Price,Image',
  'Linen Shirt,ML-1,Tops,890,https://cdn.example.com/a.jpg',
  'Linen Trousers,ML-2,Bottoms,1290,https://cdn.example.com/b.jpg',
  'Silk Scarf,ML-3,Tops,490,https://cdn.example.com/c.jpg',
].join('\n');

// Samma butik med kapitel som BÄR sig (R0, kort `chapters-thin-pack-rules`):
// sex produkter per kategori fyller en rad i varje layout mallarna använder.
// Med CSV ovan (2 + 1 produkter) avstår importen numera från kapitel.
const CSV_CHAPTERS = [
  CSV,
  ...[4, 5, 6, 7].map((n) => `Linen Tee ${n},ML-T${n},Tops,${n}90,https://cdn.example.com/t${n}.jpg`),
  ...[3, 4, 5, 6, 7].map((n) => `Linen Shorts ${n},ML-B${n},Bottoms,${n}90,https://cdn.example.com/b${n}.jpg`),
].join('\n');

/** Nollställ de fyra katalogstorarna så klientvägen börjar från nolltillståndet. */
function resetStores() {
  useTableStore.setState({ headers: [], rows: [], categoryImages: {}, categoryDescriptions: {} });
  useCatalogPageStore.setState({
    specialPages: defaultSpecialPages(),
    pageOrder: defaultPageOrder(),
    _nextId: 1,
    documentStyles: { ...defaultDocumentStyles },
    overrides: {},
  });
  useProfileStore.setState({
    companyName: '', brandName: '', brandStory: '', brandImage: '', brandLogo: '',
    seasonTitle: '', seasonSubtitle: '', seasonImage: '', seasonDescription: '', seasonBgColor: '',
    brandColors: [], brandSources: [], brandFieldSources: {},
  });
  useImageStore.setState({ folders: [], customRoles: [] });
}

/** Bort med det som MED RÄTTA skiljer: genererade id:n och tidsstämplar. */
function normalise(snap) {
  const s = JSON.parse(JSON.stringify(snap));
  s.table.rows = (s.table.rows || []).map((r) => ({ cells: r.cells }));
  const stripFolders = (folders) => (folders || []).map((f) => ({
    name: f.name,
    images: (f.images || []).map((i) => ({ name: i.name, src: i.src, source: i.source, tags: i.tags })),
    children: stripFolders(f.children),
  }));
  s.images.folders = stripFolders(s.images.folders);
  return s;
}

beforeEach(resetStores);

describe('planToSnapshot ⟷ klientvägen: samma plan, samma katalog', () => {
  const plan = (csv = CSV) => buildCatalogPlan({
    csv,
    vibe: 'calm nordic linen',
    brandProfile: { brandName: 'Maja Linen Studio', logo: 'https://cdn.example.com/logo.svg' },
  });

  it('ger identisk snapshot — hela formen, inte utvalda fält', () => {
    const p = plan();
    applyCatalogPlan(p);
    const fromClient = normalise(buildCatalogSnapshot());
    const fromServer = normalise(planToSnapshot({ plan: p, rootFolderName: 'CSV Import' }));
    expect(fromServer).toEqual(fromClient);
  });

  // Paritet på tomma kartor bevisar ingenting. Fixturen har två kapitel och en
  // bildkolumn, så båda vägarna MÅSTE ha skrivit kapitelbilder
  // (`chapter-image-from-chapter-products`).
  it('kapitelbilderna följer med i båda vägarna — inte bara tomma kartor', () => {
    const p = plan(CSV_CHAPTERS);
    applyCatalogPlan(p);
    const fromClient = buildCatalogSnapshot().table.categoryImages;
    const fromServer = planToSnapshot({ plan: p }).table.categoryImages;
    expect(Object.keys(fromServer)).toHaveLength(2);
    expect(fromServer).toEqual(fromClient);
    // Omslaget tog a.jpg, så Tops-kapitlet tar kapitlets andra bild.
    expect(Object.values(fromServer)).toContain('https://cdn.example.com/c.jpg');
  });

  it('tänder samma sidor — framsidan alltid, TOC när datat bär kategorier', () => {
    const p = plan(CSV_CHAPTERS);
    const s = planToSnapshot({ plan: p });
    expect(s.catalog.specialPages.page_front.enabled).toBe(true);
    expect(s.catalog.specialPages.page_toc.enabled).toBe(true);
    // Baksidan tänds ALDRIG av en import: den renderar kontaktuppgifter, och en
    // färsk profil har inga. Tomt är ärligare än en tänd tom sida.
    expect(s.catalog.specialPages.page_back.enabled).toBe(false);
  });

  it('tunna kapitel (R0): ingen gruppering, ingen TOC, och beslutet säger varför — i båda vägarna', () => {
    const p = plan(); // 3 produkter på 2 kategorier
    expect(p.groupBy).toEqual([]);
    expect(p.thinChapters).toBe(true);
    expect(p.decisions.find((d) => d.key === 'group').reason).toMatch(/2 kategorier på 3 produkter/);
    applyCatalogPlan(p);
    const fromClient = buildCatalogSnapshot().catalog;
    const s = planToSnapshot({ plan: p });
    expect(s.catalog.documentStyles.grouping).toBeUndefined();
    expect(fromClient.documentStyles.grouping).toBeUndefined();
    expect(s.catalog.specialPages.page_toc.enabled).toBe(false);
    expect(fromClient.specialPages.page_toc.enabled).toBe(false);
  });

  it('kapitel som bär sig grupperas som förut', () => {
    const p = plan(CSV_CHAPTERS);
    expect(p.thinChapters).toBe(false);
    expect(planToSnapshot({ plan: p }).catalog.documentStyles.grouping?.primary).toBeTruthy();
  });

  it('utan kategorikolumn tänds ingen innehållsförteckning', () => {
    const p = buildCatalogPlan({ csv: 'Name,Price\nA,10\nB,20', vibe: 'calm' });
    const s = planToSnapshot({ plan: p });
    expect(s.catalog.specialPages.page_front.enabled).toBe(true);
    expect(s.catalog.specialPages.page_toc.enabled).toBe(false);
  });

  it('bilderna förblir URL:er — servern bäddar ALDRIG in base64 (regel 2)', () => {
    const s = planToSnapshot({ plan: plan() });
    const imgs = s.images.folders.flatMap((f) => f.children.flatMap((c) => c.images));
    expect(imgs.length).toBe(3);
    for (const i of imgs) {
      expect(i.src.startsWith('https://')).toBe(true);
      expect(i.source).toBe('url');
    }
    expect(JSON.stringify(s)).not.toContain('base64');
  });

  it('är deterministisk: samma plan två gånger ger byte-identiskt resultat', () => {
    // Utan detta går paritetstestet inte att skriva, och en omkörning i MCP:n
    // hade sett ut som en ändring av katalogen.
    const p = plan();
    expect(JSON.stringify(planToSnapshot({ plan: p })))
      .toBe(JSON.stringify(planToSnapshot({ plan: p })));
  });

  it('bär snapshot-versionen så drift går att upptäcka', () => {
    expect(planToSnapshot({ plan: plan() }).v).toBe(1);
  });

  it('en tom plan ger null, inte en trasig katalog', () => {
    expect(planToSnapshot({ plan: null })).toBeNull();
    expect(planToSnapshot()).toBeNull();
  });
});
