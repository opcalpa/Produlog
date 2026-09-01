// Avläsningen får inte SKRIVA svart på svart (Calles goatlane-fynd 2026-09-01).
//
// Mätt ur /api/capture-site mot goatlane.com i prod:
//   accentColor  #181616  → headerBg / groupHeaderBg
//   headingColor #141414  → headerColor / groupHeaderColor
// Två nästan identiska svarta, skrivna som ett par utan att någonsin jämföras.
// Tabellens kolumnrubriker och kapitelbanden blev osynliga.
//
// Renderarnas ensureReadable fångar symptomet vid uthämtning; det här testet
// vaktar ROTEN — att paret aldrig SKRIVS oläsligt, så lögnen inte följer med
// in i sparade mallar, delningslänkar och PDF-servern.

import { describe, it, expect } from 'vitest';
import { specToDocumentStyles } from '../../src/lib/vibeRefine';
import { luminance } from '../../src/utils/contrast';

const ratio = (a, b) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// Exakt det capture-site returnerade för goatlane.com.
const GOATLANE = {
  bgColor: '#ffffff',
  textColor: '#141414',
  headingColor: '#141414',
  accentColor: '#181616',
  bodyFont: 'Inter',
  headingFont: 'Inter',
};

describe('specToDocumentStyles skriver aldrig oläsliga par', () => {
  it('goatlane-fallet: kapitelbandets text är läsbar mot bandet', () => {
    const ds = specToDocumentStyles(GOATLANE);
    expect(ds.groupHeaderBg).toBe('#181616');
    expect(ratio(ds.groupHeaderColor, ds.groupHeaderBg),
      `${ds.groupHeaderColor} på ${ds.groupHeaderBg} var oläsligt`).toBeGreaterThan(2.5);
  });

  it('goatlane-fallet: tabellens kolumnrubrik är läsbar mot sin bakgrund', () => {
    const ds = specToDocumentStyles(GOATLANE);
    expect(ratio(ds.headerColor, ds.headerBg)).toBeGreaterThan(2.5);
  });

  it('produktnamnet mäts mot PAPPERET, inte mot bandet', () => {
    // Mörkt papper + mörk rubrikfärg: samma fälla, annan yta.
    const ds = specToDocumentStyles({ ...GOATLANE, bgColor: '#111111' });
    expect(ratio(ds.nameColor, '#111111')).toBeGreaterThan(2.5);
  });

  it('priset lyfts men BEHÅLLER sin kulör — en accent får inte bli grå', () => {
    // Guld på vitt är för svagt; lyftet ska höja det utan att göra det svart.
    const ds = specToDocumentStyles({ ...GOATLANE, accentColor: '#c9a227' });
    expect(ratio(ds.priceColor, '#ffffff')).toBeGreaterThan(2.5);
    expect(ds.priceColor, 'platt svart = kulören dödad').not.toBe('#111111');
    expect(ds.priceColor.toLowerCase()).not.toBe('#000000');
  });

  // A/B: vakten får inte vara en färgtvätt som slår ut handlarens smak.
  it('LÄSBARA värden lämnas orörda — hennes färger är hennes', () => {
    // Mörk rubrik på ljust band OCH på vitt papper: båda paren är redan bra.
    const readable = {
      bgColor: '#ffffff', textColor: '#333333', headingColor: '#1b2a41',
      accentColor: '#e8d5b7', bodyFont: 'Inter', headingFont: 'Inter',
    };
    const ds = specToDocumentStyles(readable);
    expect(ds.groupHeaderColor).toBe('#1b2a41');
    expect(ds.groupHeaderBg).toBe('#e8d5b7');
    expect(ds.nameColor).toBe('#1b2a41');
  });

  it('bandets text och produktnamnet mäts mot OLIKA ytor — de kan skilja sig', () => {
    // headingColor tjänar två ytor (mörkt band + vitt papper). Att de får bli
    // olika värden är hela poängen; en gemensam färg hade svikit en av dem.
    const ds = specToDocumentStyles(GOATLANE);
    expect(ratio(ds.groupHeaderColor, ds.groupHeaderBg)).toBeGreaterThan(2.5);
    expect(ratio(ds.nameColor, '#ffffff')).toBeGreaterThan(2.5);
  });

  it('utan accent skrivs ingenting om (spec utan färger kraschar inte)', () => {
    const ds = specToDocumentStyles({ bodyFont: 'Inter', headingFont: 'Inter' });
    expect(ds.groupHeaderBg).toBeUndefined();
    expect(ds.headerColor).toBeUndefined();
  });

  it('null in → null ut', () => {
    expect(specToDocumentStyles(null)).toBeNull();
  });
});
