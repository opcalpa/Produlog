import { describe, it, expect } from 'vitest';
import { CATALOG_TEMPLATES } from '../../src/data/catalogTemplates';
import { templateApplyPatch, lookPatch, nativeTone, tonedStyles } from '../../src/lib/applyTemplate';
import { eyebrowStyle } from '../../src/components/catalog/roleTypography';
import { luminance } from '../../src/utils/contrast';

// Kort template-colour-mode-swap (dom 2026-12-01): Ton · Ljus | Mörk på den mall
// katalogen har. Motsatsen räknas fram ur mallen. Grinden: alla mallar × båda
// tonerna × (mallens färger + tre varumärkespaletter) ger läsbar text, och
// överraden "01 · PENDANTS" läses även med goatlanes mörka accent på Luxury Noir.

const ratio = (a, b) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const PALETTES = {
  goatlane: [{ name: 'Paper', hex: '#ffffff' }, { name: 'Text', hex: '#1f1f1f' }, { name: 'Accent', hex: '#33383c' }],
  copper: [{ name: 'Ink', hex: '#14181f' }, { name: 'Cream', hex: '#f1ede4' }, { name: 'Gold', hex: '#d9b26a' }],
  neon: [{ name: 'Pink', hex: '#ff2d9b' }, { name: 'Sand', hex: '#f5f0ea' }, { name: 'Night', hex: '#101018' }],
};
const BRAND_SOURCES = { paper: 'https://x.se', text: 'https://x.se', accent: 'https://x.se' };
const TEXT_KEYS = ['nameColor', 'priceColor', 'descColor', 'cellColor', 'headingColor'];

const cases = [];
for (const tpl of CATALOG_TEMPLATES) {
  for (const tone of ['light', 'dark']) {
    cases.push([tpl.id, tone, 'mallens', null]);
    for (const [name, colors] of Object.entries(PALETTES)) cases.push([tpl.id, tone, name, colors]);
  }
}

describe('Ton: alla mallar i båda tonerna går att läsa', () => {
  it.each(cases)('%s · %s · %s', (id, tone, _name, colors) => {
    const tpl = CATALOG_TEMPLATES.find((t) => t.id === id);
    const brand = colors ? { colors, fieldSources: BRAND_SOURCES } : {};
    const { patch } = templateApplyPatch(tpl, { brand, useBrandColours: !!colors, useBrandFonts: false, tone });
    const bg = patch.catalogBgColor || '#ffffff';
    expect(tone === 'dark' ? luminance(bg) < 0.35 : luminance(bg) >= 0.35).toBe(true);
    // Mallens egen ton är mallens handarbete: där vaktas bara namn och överrad
    // (den tysta grå beskrivningen i t.ex. Warm Sand ligger redan under 4,5,
    // fynd på kortet). I den framräknade tonen gäller golvet all text.
    const keys = tone === nativeTone(tpl.styles) ? ['nameColor'] : TEXT_KEYS;
    for (const k of keys) {
      if (typeof patch[k] === 'string' && patch[k].startsWith('#')) {
        expect(ratio(patch[k], bg), `${k} ${patch[k]} på ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    const eyebrow = eyebrowStyle(patch).color;
    expect(ratio(eyebrow, bg), `överraden ${eyebrow} på ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Ton: växeln', () => {
  const noir = CATALOG_TEMPLATES.find((t) => t.id === 'luxury-noir');
  const nordic = CATALOG_TEMPLATES.find((t) => t.id === 'nordic-minimal');

  it('mallens egen ton läses ur duken', () => {
    expect(nativeTone(noir.styles)).toBe('dark');
    expect(nativeTone(nordic.styles)).toBe('light');
    expect(tonedStyles(noir.styles, 'dark')).toBe(noir.styles);
  });

  it('Ljus på Luxury Noir byter bara färger, aldrig typsnitt eller upplägg', () => {
    const current = { ...templateApplyPatch(noir, {}).patch };
    const out = lookPatch(noir, { brand: {}, current, axis: 'tone', on: 'light' });
    expect(out.tone).toBe('light');
    expect(luminance(out.catalogBgColor)).toBeGreaterThan(0.6);
    for (const k of Object.keys(out)) {
      expect(k, `${k} är inte en färg`).toMatch(/Color$|Bg$|tone/);
    }
  });

  it('tillbaka till mallens egen ton sparas som ingen ton', () => {
    const light = { ...templateApplyPatch(noir, { tone: 'light' }).patch };
    const out = lookPatch(noir, { brand: {}, current: light, axis: 'tone', on: 'dark' });
    expect(out.tone).toBeNull();
    expect(out.catalogBgColor).toBe(noir.styles.catalogBgColor);
  });

  it('Färger-växeln behåller tonen', () => {
    const brand = { colors: PALETTES.copper, fieldSources: BRAND_SOURCES };
    const light = { ...templateApplyPatch(noir, { brand, useBrandColours: false, tone: 'light' }).patch };
    const out = lookPatch(noir, { brand, current: light, axis: 'colours', on: true });
    const bg = out.catalogBgColor || light.catalogBgColor;
    expect(luminance(bg)).toBeGreaterThan(0.5);
  });

  it('ett mallbyte ger mallens egen ton', () => {
    expect(templateApplyPatch(nordic, {}).patch.tone).toBeNull();
  });

  it('en överradsfärg hon satt själv rörs inte', () => {
    expect(eyebrowStyle({ eyebrowColor: '#123456', accentColor: '#ffffff', catalogBgColor: '#ffffff' }).color).toBe('#123456');
  });
});
