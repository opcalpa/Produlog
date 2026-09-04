// Vad en katalog VISAR direkt efter en import (src/lib/afterImport.js).
//
// Defekten testet låser (Calle 2026-09-01, nytt varumärke + URL-import från
// Tabeller): katalogen fick BARA produktsidor. Standardsidorna föds
// `enabled: false`, och utanför demoläget tände ingenting dem — så framsidan
// saknades, och tändes den för hand var den tom (inget varumärkesnamn hade
// skrivits, ingen omslagsbild valts).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useProfileStore from '../../src/store/useProfileStore';
import {
  specialPagesForImport,
  enableImportedSpecialPages,
  seedCoverImage,
  seedChapters,
  seedBrandName,
  seedPageHeader,
  adoptSiteCoverImage,
} from '../../src/lib/afterImport';

const H = (name, extra = {}) => ({ id: name, name, type: 'text', ...extra });

function resetPages() {
  const cps = useCatalogPageStore.getState();
  const pages = {};
  for (const [id, page] of Object.entries(cps.specialPages)) {
    pages[id] = { ...page, enabled: false, heroImage: undefined };
  }
  useCatalogPageStore.setState({ specialPages: pages, documentStyles: { ...cps.documentStyles, grouping: undefined } });
}

describe('specialPagesForImport', () => {
  it('framsidan är aldrig valfri — den bär namnet även utan bild', () => {
    expect(specialPagesForImport([H('Name'), H('Price', { type: 'price' })])).toEqual(['page_front']);
  });

  it('innehållsförteckningen tänds när datat bär kategorier', () => {
    const headers = [H('Name'), H('Category Main', { type: 'category', role: 'category-1' })];
    expect(specialPagesForImport(headers)).toEqual(['page_front', 'page_toc']);
  });

  it('en rolltaggad kolumn med fritt namn räknas också ("Rum")', () => {
    const headers = [H('Name'), H('Rum', { role: 'category-1' })];
    expect(specialPagesForImport(headers)).toContain('page_toc');
  });

  it('baksidan tänds aldrig — en tom kontaktsida är värre än ingen', () => {
    const headers = [H('Category', { type: 'category' })];
    expect(specialPagesForImport(headers)).not.toContain('page_back');
  });
});

describe('enableImportedSpecialPages', () => {
  beforeEach(resetPages);

  it('tänder framsidan på en katalog som föddes med allt släckt', () => {
    expect(useCatalogPageStore.getState().specialPages.page_front.enabled).toBe(false);
    const lit = enableImportedSpecialPages([H('Name')]);
    expect(lit).toEqual(['page_front']);
    expect(useCatalogPageStore.getState().specialPages.page_front.enabled).toBe(true);
  });

  it('är idempotent — en andra import släcker aldrig det den nyss tände', () => {
    const headers = [H('Category', { type: 'category' })];
    enableImportedSpecialPages(headers);
    const second = enableImportedSpecialPages(headers);
    expect(second).toEqual([]);
    const { specialPages } = useCatalogPageStore.getState();
    expect(specialPages.page_front.enabled).toBe(true);
    expect(specialPages.page_toc.enabled).toBe(true);
  });
});

describe('seedCoverImage', () => {
  beforeEach(resetPages);

  it('sätter första bilden ur datat som omslag', () => {
    const headers = [H('Name'), H('Image', { type: 'image-library' })];
    const rows = [{ cells: ['Tee', 'https://shop.example/img/packshot-1.jpg'] }];
    expect(seedCoverImage(headers, rows)).toBe('https://shop.example/img/packshot-1.jpg');
    expect(useCatalogPageStore.getState().specialPages.page_front.heroImage)
      .toBe('https://shop.example/img/packshot-1.jpg');
  });

  it('rör aldrig ett omslag användaren redan valt', () => {
    const cps = useCatalogPageStore.getState();
    cps.setPageColors('page_front', { heroImage: 'https://shop.example/hennes.jpg' });
    const headers = [H('Name'), H('Image', { type: 'image-library' })];
    seedCoverImage(headers, [{ cells: ['Tee', 'https://shop.example/var.jpg'] }]);
    expect(useCatalogPageStore.getState().specialPages.page_front.heroImage)
      .toBe('https://shop.example/hennes.jpg');
  });
});

describe('seedChapters', () => {
  beforeEach(resetPages);

  it('grupperar på datats kategorikolumn — samma val dirigenten gör', () => {
    expect(seedChapters([H('Name'), H('Category Main', { role: 'category-1' })])).toBe(true);
    expect(useCatalogPageStore.getState().documentStyles.grouping.primary).toEqual({ role: 'category-1' });
    expect(useCatalogPageStore.getState().documentStyles.chapterOrder).toBe('source');
  });

  it('platt lista är ärligt när datat saknar kategorier', () => {
    expect(seedChapters([H('Name'), H('Price', { type: 'price' })])).toBe(false);
    expect(useCatalogPageStore.getState().documentStyles.grouping).toBeFalsy();
  });

  it('rör aldrig en gruppering användaren redan har', () => {
    useCatalogPageStore.getState().setDocumentStyle({ grouping: { primary: { name: 'Serie' } } });
    expect(seedChapters([H('Name'), H('Category Main', { role: 'category-1' })])).toBe(false);
    expect(useCatalogPageStore.getState().documentStyles.grouping.primary).toEqual({ name: 'Serie' });
  });
});

describe('seedBrandName', () => {
  beforeEach(() => { useProfileStore.setState({ brandName: '' }); });

  it('förifyller en tom ruta med butikens eget namn', () => {
    expect(seedBrandName('Goatlane')).toBe(true);
    expect(useProfileStore.getState().brandName).toBe('Goatlane');
  });

  it('rör aldrig ett namn hon själv skrivit', () => {
    useProfileStore.setState({ brandName: 'Aurora Ceramics' });
    expect(seedBrandName('Goatlane')).toBe(false);
    expect(useProfileStore.getState().brandName).toBe('Aurora Ceramics');
  });
});

// KORTET `page-header-off-by-default` (Calle 2026-09-03: "många kataloger brukar
// väl ha sidhuvud med logga och kanske URL, fixar vi det?").
//
// Förmågan var HELT byggd men avstängd — Calle byggde produkten och trodde inte
// att den fanns. Testerna nedan låser de tre reglerna som gör att den kan tändas
// utan att någonsin skriva över ett val användaren gjort.
describe('seedPageHeader', () => {
  beforeEach(() => {
    const cps = useCatalogPageStore.getState();
    useCatalogPageStore.setState({
      documentStyles: { ...cps.documentStyles, showHeader: false, headerContent: '', headerLogoEnabled: false },
    });
  });

  it('tänder sidhuvudet med loggan och butikens värdnamn', () => {
    expect(seedPageHeader('https://goatlane.com/collections/all')).toBe(true);
    const ds = useCatalogPageStore.getState().documentStyles;
    expect(ds.showHeader).toBe(true);
    expect(ds.headerLogoEnabled).toBe(true);
    expect(ds.headerContent).toBe('goatlane.com');
    expect(ds.headerLayout).toBe('space-between');
  });

  it('www strippas — adressen ska läsas, inte kopieras', () => {
    seedPageHeader('www.goatlane.com');
    expect(useCatalogPageStore.getState().documentStyles.headerContent).toBe('goatlane.com');
  });

  it('en andra körning rör ingenting — hennes text överlever en omgenerering', () => {
    seedPageHeader('https://goatlane.com');
    useCatalogPageStore.getState().setDocumentStyle({ headerContent: 'AW26 · Goatlane' });
    expect(seedPageHeader('https://goatlane.com')).toBe(false);
    expect(useCatalogPageStore.getState().documentStyles.headerContent).toBe('AW26 · Goatlane');
  });

  it('ett släckt sidhuvud med skriven text väcks inte igen', () => {
    useCatalogPageStore.getState().setDocumentStyle({ showHeader: false, headerContent: 'Mitt eget' });
    expect(seedPageHeader('https://goatlane.com')).toBe(false);
  });

  it('utan adress händer ingenting (CSV-importen har ingen)', () => {
    expect(seedPageHeader('')).toBe(false);
    expect(seedPageHeader('   ')).toBe(false);
    expect(useCatalogPageStore.getState().documentStyles.showHeader).toBe(false);
  });

  it('en oläsbar adress fäller aldrig importen', () => {
    expect(seedPageHeader('http://')).toBe(false);
  });
});

// KORTET `ur-site-images-never-harvested` — sajtens egen kampanjbild på omslaget.
//
// Ordningsfällan som gör vakten icke-trivial: `seedCoverImage` sätter en
// packshot SYNKRONT när produkterna landar; sajtavläsningen kommer 10–40 s
// senare. En "bara om tomt"-vakt hade därför alltid sagt nej och skörden blivit
// en gren ingen läser. Vakten frågar i stället om bilden som sitter där är VÅRT
// eget val eller HENNES.
describe('adoptSiteCoverImage', () => {
  const IMG = 'https://cdn.example.com/product-1.jpg';
  const SITE = 'https://cdn.example.com/LOOKBOOK_NAVY_2_1500x.jpg';
  const headers = [
    { id: 'n', name: 'Name', type: 'text' },
    { id: 'i', name: 'Bild', type: 'image' },
  ];
  const rows = [{ id: 1, cells: ['Tour Edition', IMG] }];

  beforeEach(() => {
    const cps = useCatalogPageStore.getState();
    useCatalogPageStore.setState({
      specialPages: { ...cps.specialPages, page_front: { ...cps.specialPages.page_front, heroImage: undefined } },
    });
  });

  const hero = () => useCatalogPageStore.getState().specialPages.page_front.heroImage;

  it('skriver sajtens bild på ett tomt omslag', () => {
    expect(adoptSiteCoverImage([{ src: SITE }], headers, rows)).toBe(true);
    expect(hero()).toBe(SITE);
  });

  it('BYTER UT packshoten vi själva seedade — annars vore skörden en död gren', () => {
    seedCoverImage(headers, rows);
    expect(hero()).toBe(IMG);
    expect(adoptSiteCoverImage([{ src: SITE }], headers, rows)).toBe(true);
    expect(hero()).toBe(SITE);
  });

  it('rör ALDRIG en bild hon själv valt', () => {
    useCatalogPageStore.getState().setPageColors('page_front', { heroImage: 'https://hennes.se/egen.jpg' });
    expect(adoptSiteCoverImage([{ src: SITE }], headers, rows)).toBe(false);
    expect(hero()).toBe('https://hennes.se/egen.jpg');
  });

  it('tom lista är ett giltigt svar — datats val står kvar', () => {
    seedCoverImage(headers, rows);
    expect(adoptSiteCoverImage([], headers, rows)).toBe(false);
    expect(adoptSiteCoverImage(undefined, headers, rows)).toBe(false);
    expect(hero()).toBe(IMG);
  });

  it('bara http(s) — en data:-URL eller en relativ sökväg släpps aldrig igenom', () => {
    expect(adoptSiteCoverImage([{ src: 'data:image/png;base64,AAA' }, { src: '/rel.jpg' }], headers, rows)).toBe(false);
    expect(hero()).toBeFalsy();
  });

  it('accepterar både strängar och objekt (serverns form kan ändras)', () => {
    expect(adoptSiteCoverImage([SITE], headers, rows)).toBe(true);
    expect(hero()).toBe(SITE);
  });

  it('en andra körning med samma bild skriver inte om', () => {
    adoptSiteCoverImage([{ src: SITE }], headers, rows);
    expect(adoptSiteCoverImage([{ src: SITE }], headers, rows)).toBe(false);
  });
});

// ── DEN TYSTA AVLÄSNINGEN ───────────────────────────────────────────────────
//
// Calles goatlane-katalog 2026-09-04 saknade sin logotyp, och ingenting i
// appen eller i datat kunde säga varför: `adoptSiteIdentity` är
// fire-and-forget och hade fyra `return`-vägar som alla lämnade exakt samma
// spår efter sig — inget. Servern friades med curl (200, `domStyles.logo` =
// 136 638 tecken), lagringskvoten föll på mätning (hela hans workspace = 44 kB),
// och kvar stod svarets andra utgång: 503 "upptagen".
//
// Två regler låses här: ett övergående "upptagen" ska försökas OM, och varje
// utgång ska lämna ett läsbart utfall efter sig.
describe('adoptSiteIdentity lämnar alltid ett spår — och ger upptagen en chans till', () => {
  const target = 'https://goatlane.com';

  async function runWith(responses) {
    const calls = [];
    vi.resetModules();
    vi.doMock('../../src/lib/brandIngest', () => ({
      captureSiteDesign: async (url) => { calls.push(url); return responses[calls.length - 1] ?? responses[responses.length - 1]; },
    }));
    const { adoptSiteIdentity } = await import('../../src/lib/afterImport');
    const out = await adoptSiteIdentity(target, { headers: [], rows: [] });
    return { out, calls };
  }

  afterEach(() => { vi.doUnmock('../../src/lib/brandIngest'); vi.useRealTimers(); });

  it('"upptagen" hämtas om — och lyckas andra försöket får loggan landa', async () => {
    const { out, calls } = await runWith([
      { error: 'busy', busy: true },
      { spec: { logo: 'data:image/png;base64,AAAA', bgColor: '#fff', textColor: '#111', accentColor: '#c00' } },
    ]);
    expect(calls).toHaveLength(2);
    expect(out.reason).toBe('written');
  }, 15_000);

  it('ett riktigt nej hämtas ALDRIG två gånger', async () => {
    const { calls, out } = await runWith([{ error: 'capture-site 500' }]);
    expect(calls).toHaveLength(1);
    expect(out.reason).toBe('capture-failed');
  });

  it('varje utgång skriver ett läsbart utfall — tystnaden är borta', async () => {
    // Sviten kör i node (ingen `window`) — att den utgången ändå inte kastar är
    // halva poängen: diagnostik får aldrig fälla en import. Här ges den ett
    // fönster att skriva i, så att SJÄLVA utfallet också blir låst.
    globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {} };
    await runWith([{ error: 'busy', busy: true }, { error: 'busy', busy: true }]);
    expect(globalThis.window.__produlogLogoRead?.reason).toBe('busy');
    expect(globalThis.window.__produlogLogoRead?.logo).toBe(false);
  }, 15_000);
});
