import { describe, it, expect } from 'vitest';
import { swatchRingColor } from '../../src/components/catalog/ColorVariants';

describe('cowork-swatch-ring-invisible-on-dark: ringen följer textfärgen', () => {
  it('ljus text på mörkt papper ger ljus ring', () => {
    expect(swatchRingColor({ cellColor: '#f2ece4', borderColor: '#000' })).toBe('color-mix(in srgb, #f2ece4 35%, transparent)');
  });
  it('metafärgen går före cellfärgen', () => {
    expect(swatchRingColor({ metaColor: '#222', cellColor: '#fff' })).toContain('#222');
  });
  it('utan textfärg blir det den gamla svaga ringen', () => {
    expect(swatchRingColor({})).toBe('rgba(0,0,0,0.18)');
  });
});
