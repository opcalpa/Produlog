import { describe, it, expect } from 'vitest';
import { templateApplyPatch, identityKeptSummary } from '../../src/lib/applyTemplate';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../src/data/catalogTemplates';

// "Välj helhetsmall, behåll min identitet." Testerna vaktar de två halvorna:
// NOLLREGRESSION (ingen källbok = mallen som förut, byte för byte) och att ett
// ÄGT fält aldrig skrivs över av mallens egna värden.

const luxury = CATALOG_TEMPLATES.find((t) => t.id === 'luxury-noir');
const nordic = CATALOG_TEMPLATES.find((t) => t.id === 'nordic-grid');

const BRAND = {
  colors: [
    { name: 'Accent', hex: '#c46a1b' },
    { name: 'Text', hex: '#1b2a41' },
    { name: 'Background', hex: '#f4f1ea' },
  ],
};

describe('templateApplyPatch', () => {
  it('utan källbok appliceras mallen exakt som förut', () => {
    const { patch, decisions } = templateApplyPatch(nordic, {});
    expect(patch).toEqual({ ...mapTemplateToDocumentStyles(nordic), brandColours: false, brandFonts: false, tone: null });
    expect(decisions).toEqual([]);
  });

  it('en ägd accent överlever mallbytet — mallens egen hex vinner inte', () => {
    const plain = mapTemplateToDocumentStyles(luxury);
    const { patch } = templateApplyPatch(luxury, {
      brand: { ...BRAND, fieldSources: { accent: 'src_1' } },
    });
    expect(patch.accentColor).not.toBe(plain.accentColor);
    // Formen är fortfarande mallens.
    expect(patch.layout).toBe(plain.layout);
    expect(patch.cardsPerRow).toBe(plain.cardsPerRow);
    expect(patch.templateId).toBe('luxury-noir');
  });

  it('typsnitt valda för hand behålls på mallens platser utan att platta ut parformen', () => {
    const { patch } = templateApplyPatch(nordic, {
      brand: { ...BRAND, fieldSources: { headingFont: 'user', bodyFont: 'user' } },
      current: { headerFontFamily: 'Playfair Display', fontFamily: 'Karla' },
    });
    expect(patch.headerFontFamily).toBe('Playfair Display');
    expect(patch.fontFamily).toBe('Karla');
    // Nordic Grid sätter namn/pris/desc till sin EGNA familj (Helvetica) —
    // de ska följa med till varumärkets motsvarande roll, inte bli kvar.
    expect(patch.nameFontFamily).toBe('Playfair Display');
    expect(patch.priceFontFamily).toBe('Playfair Display');
  });

  it('bara rubrikfonten ägd → brödtexten förblir mallens', () => {
    const plain = mapTemplateToDocumentStyles(nordic);
    const { patch } = templateApplyPatch(nordic, {
      brand: { ...BRAND, fieldSources: { headingFont: 'user' } },
      current: { headerFontFamily: 'Playfair Display', fontFamily: 'Karla' },
    });
    expect(patch.headerFontFamily).toBe('Playfair Display');
    expect(patch.fontFamily).toBe(plain.fontFamily);
  });

  it('typsnitt en inläsning gissat: mallens typsnitt som förval, varumärkets bara när man väljer det', () => {
    const plain = mapTemplateToDocumentStyles(nordic);
    const brand = { ...BRAND, fieldSources: { headingFont: 'src_1' }, headingFont: 'Playfair Display' };
    const first = templateApplyPatch(nordic, { brand }).patch;
    expect(first.headerFontFamily).toBe(plain.headerFontFamily);
    expect(first.brandFonts).toBe(false);
    const chosen = templateApplyPatch(nordic, { brand, useBrandFonts: true }).patch;
    expect(chosen.headerFontFamily).toBe('Playfair Display');
    // The catalog remembers: the next template keeps the choice.
    expect(templateApplyPatch(luxury, { brand, current: chosen }).patch.brandFonts).toBe(true);
  });

  it('växla Varumärkets → Mallens → Varumärkets ger samma stil som första läget', () => {
    const brand = { ...BRAND, fieldSources: { accent: 'src_1', headingFont: 'user' }, headingFont: 'Playfair Display' };
    const a = templateApplyPatch(luxury, { brand, useBrandColours: true, useBrandFonts: true }).patch;
    const b = templateApplyPatch(luxury, { brand, current: a, useBrandColours: false, useBrandFonts: false }).patch;
    const c = templateApplyPatch(luxury, { brand, current: b, useBrandColours: true, useBrandFonts: true }).patch;
    expect(b.accentColor).toBe(mapTemplateToDocumentStyles(luxury).accentColor);
    expect(b.headerFontFamily).toBe(mapTemplateToDocumentStyles(luxury).headerFontFamily);
    expect(c).toEqual(a);
  });

  it('källbok utan färgfält rör inte paletten', () => {
    const plain = mapTemplateToDocumentStyles(luxury);
    const { patch } = templateApplyPatch(luxury, {
      brand: { ...BRAND, fieldSources: { logo: 'src_1' } },
    });
    expect(patch.accentColor).toBe(plain.accentColor);
    expect(patch.catalogBgColor).toBe(plain.catalogBgColor);
  });

  it('ägd färg men tom palett faller tillbaka på mallen (inget att bevara)', () => {
    const plain = mapTemplateToDocumentStyles(nordic);
    const { patch, decisions } = templateApplyPatch(nordic, {
      brand: { colors: [], fieldSources: { accent: 'src_1' } },
    });
    expect(patch.accentColor).toBe(plain.accentColor);
    expect(decisions).toEqual([]);
  });
});

describe('identityKeptSummary', () => {
  it('säger inget när inget bevarades', () => {
    expect(identityKeptSummary([])).toBe('');
  });

  it('skiljer på färger, typsnitt och båda', () => {
    expect(identityKeptSummary([{ key: 'accent' }])).toBe('colors');
    expect(identityKeptSummary([{ key: 'fonts' }])).toBe('fonts');
    expect(identityKeptSummary([{ key: 'accent' }, { key: 'fonts' }])).toBe('colorsAndFonts');
  });
});
