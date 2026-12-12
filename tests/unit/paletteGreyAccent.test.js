import { describe, it, expect } from 'vitest';
import { classifyPalette, mapPaletteToTemplate } from '../../src/lib/paletteMapping.js';
import { luminance } from '../../src/utils/contrast.js';

const contrast = (a, b) => {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

describe('classifyPalette: en helt grå palett får en läsbar accent', () => {
  it('Tekla (#f6f6f6 först, svart, vitt) får den mörkaste tonen som accent, inte den nästan vita', () => {
    const cls = classifyPalette(['#f6f6f6', '#111111', '#ffffff']);
    expect(cls.vivid).toBe('#111111');
    const { patch } = mapPaletteToTemplate(['#f6f6f6', '#111111', '#ffffff'], { paletteStrategy: 'quiet' });
    expect(contrast(patch.accentColor, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('en grå palett där även den mörkaste är ljus mörkas tills den läses mot vitt', () => {
    const cls = classifyPalette(['#f6f6f6', '#e0e0e0']);
    expect(contrast(cls.vivid, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('en palett med en riktig färg behåller den som accent (Tonn, Editorial Red)', () => {
    expect(classifyPalette(['#f5efe8', '#3b3900', '#ffffff']).vivid).toBe('#3b3900');
    expect(classifyPalette(['#1a1a1a', '#f2ede4', '#c22a1e']).vivid).toBe('#c22a1e');
  });
});
