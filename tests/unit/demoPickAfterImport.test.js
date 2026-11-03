import { describe, it, expect } from 'vitest';

// Kort `demo-pick-after-import-skips-the-seed` (Calle 2026-11-03, mätt i prod):
// en gäst läser in sin butik, byter sedan till ett demovarumärke i bannern.
// Demot ska se ut som sin mall, med sina produkter, inte som importens rester.
//
// Läget på disk efter importen, exakt som prod lämnade det:
//   • claimen pekar på det egna varumärkets prefix, med rader där
//   • pekaren till det egna varumärket är nollad (leaveGuestBrand)
//   • demots oprefixade utrymme bär importens design (sidhuvudet) och källa

const OWN = 'guestabc123';
localStorage.clear();
localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now(), kind: 'import', workspaceId: OWN, rows: 2 }));
localStorage.setItem(`ws-${OWN}-produlog-data`, JSON.stringify({
  headers: [{ id: 'h1', name: 'Name' }, { id: 'h2', name: 'SKU' }],
  rows: [{ id: 'r1', cells: ['Gypsy Water', 'BY-1'] }, { id: 'r2', cells: ["Bal d'Afrique", 'BY-2'] }],
}));
localStorage.setItem('produlog-catalog-pages', JSON.stringify({
  // specialPages + pageOrder krävs, annars läser storen inte disken alls.
  specialPages: { page_front: { heroImage: 'https://images.eu.ctfassets.net/byredo-hero.jpg' } },
  pageOrder: ['page_front'],
  documentStyles: { showHeader: true, headerContent: 'byredo.com', templateId: 'tokyo-precision' },
  guestSeedId: null,
}));
localStorage.setItem('produlog-profile', JSON.stringify({
  brandSources: [{ id: 's1', kind: 'url', ref: 'https://byredo.com', at: 1, gave: ['logo'] }],
}));

const { default: useWorkspaceStore } = await import('../../src/store/useWorkspaceStore.js');
const { default: useTableStore } = await import('../../src/store/useTableStore.js');
const { default: useCatalogPageStore } = await import('../../src/store/useCatalogPageStore.js');
const { default: useProfileStore } = await import('../../src/store/useProfileStore.js');
const { default: useImageStore } = await import('../../src/store/useImageStore.js');

describe('demovarumärke efter en butiksimport', () => {
  it('🔑 Maja seedas: hennes produkter, hennes mall, hennes bilder, ingen butiksrest', async () => {
    await useWorkspaceStore.getState().enterGuestMode('maja', { keepExistingWork: true });

    const rows = useTableStore.getState().rows;
    expect(rows).toHaveLength(8);
    expect(rows[0].cells[1]).toBe('ML-101');

    const ds = useCatalogPageStore.getState().documentStyles;
    expect(ds.templateId).toBe('warm-sand');
    expect(ds.headerContent || '').not.toContain('byredo');
    const hero = useCatalogPageStore.getState().specialPages.page_front?.heroImage || '';
    expect(hero).not.toContain('byredo');

    expect(useProfileStore.getState().brandName).toBe('Maja Linen Studio');
    expect(JSON.stringify(useProfileStore.getState().brandSources)).not.toContain('byredo');

    const folderIds = useImageStore.getState().folders.map((f) => f.id);
    expect(folderIds).toContain('maja-products');
  });

  it('det egna varumärkets import ligger orörd under sitt prefix', () => {
    const own = JSON.parse(localStorage.getItem(`ws-${OWN}-produlog-data`));
    expect(own.rows).toHaveLength(2);
  });
});
