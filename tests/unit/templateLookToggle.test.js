import { describe, it, expect } from 'vitest';
import { lookPatch } from '../../src/lib/applyTemplate';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../src/data/catalogTemplates';

const luxury = CATALOG_TEMPLATES.find((t) => t.id === 'luxury-noir');
const brand = {
  colors: [{ name: 'Accent', hex: '#c22a1e' }, { name: 'Text', hex: '#1b2a41' }, { name: 'Background', hex: '#f4f1ea' }],
  fieldSources: { accent: 'src_1', headingFont: 'user' }, headingFont: 'Playfair Display',
};

describe('växlarna Mallens · Varumärkets', () => {
  it('typsnittsväxeln skriver bara typsnittsnycklar, inte layout eller färger', () => {
    const current = { ...mapTemplateToDocumentStyles(luxury), brandColours: true, brandFonts: false, cardsPerRow: 7 };
    const p = lookPatch(luxury, { brand, current, axis: 'fonts', on: true });
    expect(p.brandFonts).toBe(true);
    expect(p.headerFontFamily).toBe('Playfair Display');
    expect(Object.keys(p).every((k) => /Font|brandFonts/.test(k))).toBe(true);
    expect(p.cardsPerRow).toBeUndefined();
  });

  it('färgväxeln tillbaka ger mallens egna färger', () => {
    const plain = mapTemplateToDocumentStyles(luxury);
    const p = lookPatch(luxury, { brand, current: { ...plain, brandColours: true }, axis: 'colours', on: false });
    expect(p.brandColours).toBe(false);
    expect(p.accentColor).toBe(plain.accentColor);
  });
});
