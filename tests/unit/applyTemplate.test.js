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

  it('typsnitt med källa (butikens tema) gäller som förval; utan källa behåller mallen sina (Calle 2026-12-10)', () => {
    const plain = mapTemplateToDocumentStyles(nordic);
    const sourced = { ...BRAND, fieldSources: { headingFont: 'src_1' }, headingFont: 'Jost' };
    const first = templateApplyPatch(nordic, { brand: sourced }).patch;
    expect(first.headerFontFamily).toBe('Jost');
    expect(first.brandFonts).toBe(true);
    // Mallens är ett val bort.
    expect(templateApplyPatch(nordic, { brand: sourced, useBrandFonts: false }).patch.headerFontFamily).toBe(plain.headerFontFamily);
    // Ett typsnitt utan källa (profilens förval) plattar inte ut mallen.
    const unsourced = { ...BRAND, headingFont: 'Jost' };
    expect(templateApplyPatch(nordic, { brand: unsourced }).patch.headerFontFamily).toBe(plain.headerFontFamily);
    // Katalogen minns valet till nästa mall.
    expect(templateApplyPatch(luxury, { brand: sourced, current: first }).patch.brandFonts).toBe(true);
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

// Mätt på tonnfurniture.com 2026-12-10 (spec mallen-bar-market): pappret blev vitt, bilderna
// svartvita, märkesfärgen bara pristext. På Varumärkets bär katalogen alla tre.
describe('varumärkets utseende utöver paletten', () => {
  const TONN = {
    colors: [{ name: 'Background', hex: '#f5efe8' }, { name: 'Text', hex: '#121212' }, { name: 'Accent', hex: '#3b3900' }],
    fieldSources: { paper: 's', text: 's', accent: 's' },
  };
  const minimal = CATALOG_TEMPLATES.find((t) => t.id === 'nordic-minimal');
  const lookbook = CATALOG_TEMPLATES.find((t) => t.id === 'monochrome-lookbook');

  it('bilderna behåller sina färger, butikens papper blir katalogens, märkesfärgen blir kapitelbandet', () => {
    const { patch } = templateApplyPatch(minimal, { brand: TONN });
    expect(patch.coverImageTreatment).toBe('none');
    expect(patch.catalogBgColor).toBe('#f5efe8');
    expect(patch.headerBg).toBe('#f5efe8');
    expect(patch.groupHeaderBg).toBe('#3b3900');
    expect(patch.groupHeaderColor).toBe('#ffffff');
  });

  it('Mallens ger mallen precis som förut', () => {
    const { patch } = templateApplyPatch(minimal, { brand: TONN, useBrandColours: false });
    const plain = mapTemplateToDocumentStyles(minimal);
    expect(patch.coverImageTreatment).toBe(plain.coverImageTreatment);
    expect(patch.catalogBgColor).toBe(plain.catalogBgColor);
    expect(patch.groupHeaderBg).toBe(plain.groupHeaderBg);
  });

  it('en mall där svartvitt är formen behåller sitt bildfilter', () => {
    expect(templateApplyPatch(lookbook, { brand: TONN }).patch.coverImageTreatment).toBe('mono');
  });

  it('en mörk mall behåller sin duk och sitt band', () => {
    const { patch } = templateApplyPatch(luxury, { brand: TONN });
    expect(patch.catalogBgColor).not.toBe('#f5efe8');
    expect(patch.groupHeaderBg).not.toBe('#3b3900');
  });

  it('ett mörkt papper från butiken lämnar mallens ljusa duk', () => {
    const dark = { ...TONN, colors: [{ name: 'Background', hex: '#151515' }, { name: 'Accent', hex: '#3b3900' }] };
    expect(templateApplyPatch(minimal, { brand: dark }).patch.catalogBgColor).not.toBe('#151515');
  });
});
