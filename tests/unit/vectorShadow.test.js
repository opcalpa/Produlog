import { describe, it, expect } from 'vitest';
import { vectorShadow } from '../../src/utils/vectorShadow';

// Chrome rastrerar en box-shadow MED oskärpa i PDF:en (kantiga linjer i
// vanbruun-exporten). Varje lager här måste ha blur 0 för att bli vektor.
describe('vectorShadow', () => {
  it('ger bara lager utan oskärpa (offset-x offset-y BLUR=0 spread färg)', () => {
    const layers = vectorShadow(4, 14, [0, 0, 0], 0.08).split(/,\s*(?=0 )/);
    expect(layers).toHaveLength(8);
    for (const l of layers) expect(l).toMatch(/^0 \d+px 0 \d+px rgba\(0,0,0,0\.\d+\)$/);
  });
  it('total täckning ungefär som originalets alfa', () => {
    const sum = [...vectorShadow(4, 14, [0, 0, 0], 0.08).matchAll(/rgba\(0,0,0,([\d.]+)\)/g)].reduce((n, m) => n + Number(m[1]), 0);
    expect(sum).toBeGreaterThan(0.06);
    expect(sum).toBeLessThan(0.1);
  });
});
