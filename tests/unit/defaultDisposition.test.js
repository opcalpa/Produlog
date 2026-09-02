import { describe, it, expect } from 'vitest';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';
import { closestDispositionId, dispositionById } from '../../src/data/dispositions';
import { normalizeLayout, pickRenderer } from '../../src/lib/layoutNormalize';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../src/data/catalogTemplates';

// default-lookbook-overlay (Calles beslut 2026-09-02).
//
// En färsk katalog mötte personan med `layout: 'table'` — rader och kolumner,
// alltså anti-WOW för en icke-teknisk lyxvarumärkes-grundare. Testet vaktar två
// saker som lätt driver isär: att defaulten FAKTISKT är lookbook-formen, och
// att den är IMPORTERAD ur upplägg-registret i stället för avskriven. En
// handkopierad form hade sett rätt ut här och ändå fått pickern att visa "inget
// upplägg aktivt" den dagen registret ändras.

const defaults = useCatalogPageStore.getState().documentStyles;

describe('en ny katalog föds som en lookbook', () => {
  it('pickern markerar Lookbook som aktivt upplägg', () => {
    // Går via samma signatur som menyn använder — inte en fältjämförelse — så
    // testet faller om registret och defaulten glider isär på någon axel.
    expect(closestDispositionId(defaults)).toBe('lookbook');
  });

  it('bär lookbookens form, axel för axel', () => {
    const form = dispositionById('lookbook').form;
    for (const [k, v] of Object.entries(form)) {
      // categoryHeaderStyle är Calles medvetna override — se nedan.
      if (k === 'categoryHeaderStyle') continue;
      expect(defaults[k], `documentStyles.${k}`).toEqual(v);
    }
  });

  it('kapitelbandet är overlay — override av lookbookens egna inline', () => {
    expect(dispositionById('lookbook').form.categoryHeaderStyle).toBe('inline');
    expect(defaults.categoryHeaderStyle).toBe('overlay');
  });

  it('är bildförst, inte tabell — det var hela poängen', () => {
    expect(defaults.layout).not.toBe('table');
    expect(normalizeLayout(defaults).layout).toBe('visual');
  });
});

// ── Läckan som lookbook-defaulten avslöjade ─────────────────────────────────
//
// Ingen mall angav `labelStyle`; alla lutade sig mot fallbacken inne i
// normalizeLayout, som BARA gäller när nyckeln är osatt i documentStyles. När
// lookbook-formen blev default kom `labelStyle: 'caps'` med — och varje
// `layout: 'cards'`-mall bytte tyst renderare till grid. Fyra e2e föll, och
// felet såg ut att sitta i fälten. Testet vaktar att en mall är
// SJÄLVFÖRSÖRJANDE: den ärver aldrig en främmande etikettstil.
describe('en mall som sätter layout bestämmer sin egen renderare', () => {
  it('varje cards-mall får inline — och renderas som cards trots caps i defaulten', () => {
    const cardTemplates = CATALOG_TEMPLATES.filter((tpl) => tpl.styles?.layout === 'cards');
    expect(cardTemplates.length).toBeGreaterThan(0);
    for (const tpl of cardTemplates) {
      const mapped = mapTemplateToDocumentStyles(tpl);
      expect(mapped.labelStyle, `${tpl.id}.labelStyle`).toBe('inline');
      // Lagret som gäller på riktigt: dokumentets default UNDER mallen.
      expect(pickRenderer({ ...defaults, ...mapped }), `${tpl.id} renderer`).toBe('cards');
    }
  });

  it('en mall utan eget layout ärver dokumentets — och rör inte labelStyle', () => {
    const tpl = { id: 'x', styles: { fontFamily: 'Arial', fontSize: 12 } };
    expect(mapTemplateToDocumentStyles(tpl).labelStyle).toBeUndefined();
  });
});
