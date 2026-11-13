import { describe, it, expect } from 'vitest';
import { pageTextStyle } from '../../src/lib/pageTextStyle';
import { columnHeaderStyle, nameStyle, docTextScale } from '../../src/components/catalog/roleTypography';

// Kort catalog-text-size-global: ONE scale reaches product texts, column headers and page texts.
describe('Textstorlek för hela katalogen', () => {
  it('utan skala är allt byte-identiskt med förut', () => {
    const ds = { fontSize: 12, headerFontSize: 13 };
    expect(columnHeaderStyle(ds).fontSize).toBe('13px');
    expect(pageTextStyle('pageTitle', ds).fontSize).toBe(pageTextStyle('pageTitle', { ...ds, cardTextScale: null }).fontSize);
  });
  it('120 % når produktnamn, kolumnrubrik och sidtitel lika mycket', () => {
    const ds = { fontSize: 10, headerFontSize: 20, nameFontSize: 10, cardTextScale: 1.2 };
    expect(nameStyle(ds).fontSize).toBe('12px');
    expect(columnHeaderStyle(ds).fontSize).toBe('24px');
    const plain = pageTextStyle('pageTitle', { ...ds, cardTextScale: null }).fontSize;
    expect(pageTextStyle('pageTitle', ds).fontSize).toBe(Math.round(plain * 1.2));
  });
  it('S/M/L och en exakt storlek skalas också', () => {
    const ds = { cardTextScale: 1.5 };
    expect(pageTextStyle('pageDescription', ds, { fontSize: 10 }).fontSize).toBe(15);
  });
  it('skalan hålls mellan 50 och 200 %', () => {
    expect(docTextScale({ cardTextScale: 9 })).toBe(2);
    expect(docTextScale({ cardTextScale: 0.1 })).toBe(0.5);
  });
});
