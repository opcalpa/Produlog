// Vad en katalog VISAR direkt efter en import (src/lib/afterImport.js).
//
// Defekten testet låser (Calle 2026-09-01, nytt varumärke + URL-import från
// Tabeller): katalogen fick BARA produktsidor. Standardsidorna föds
// `enabled: false`, och utanför demoläget tände ingenting dem — så framsidan
// saknades, och tändes den för hand var den tom (inget varumärkesnamn hade
// skrivits, ingen omslagsbild valts).

import { describe, it, expect, beforeEach } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import useProfileStore from '../../src/store/useProfileStore';
import {
  specialPagesForImport,
  enableImportedSpecialPages,
  seedCoverImage,
  seedChapters,
  seedBrandName,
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
