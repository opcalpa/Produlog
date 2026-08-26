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
    expect(patch).toEqual(mapTemplateToDocumentStyles(nordic));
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

  it('ägda typsnitt behålls på mallens platser utan att platta ut parformen', () => {
    const { patch } = templateApplyPatch(nordic, {
      brand: { ...BRAND, fieldSources: { headingFont: 'src_1', bodyFont: 'src_1' } },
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
