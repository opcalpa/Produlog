import { describe, it, expect } from 'vitest';
import { isNeutral, distinctColours, kitGroups } from '../../src/lib/customizer/kitColours.js';

describe('kitColours', () => {
  it('grey, near-black and near-white are neutral; a tinted beige is not', () => {
    for (const c of ['#a9a3a3', '#f6f5f5', '#111111', '#222222', '#ffffff']) expect(isNeutral(c), c).toBe(true);
    for (const c of ['#e2cfd7', '#be3b41', '#001442', '#a4843e']) expect(isNeutral(c), c).toBe(false);
  });
  it('dgk.nu: the logo keeps its red, the site adds its own red and the beige-pink', () => {
    const g = kitGroups({ logoColours: ['#a9a3a3', '#fb1f27', '#f6f5f5'], siteColours: ['#ffffff', '#222222', '#e2cfd7', '#be3b41', '#c8002a'] });
    expect(g.logo).toEqual(['#fb1f27']);
    expect(g.site).toContain('#e2cfd7');
    expect(g.site).toContain('#be3b41');
  });
  it('a site colour the logo already has is not offered twice', () => {
    const g = kitGroups({ logoColours: ['#001442', '#a4843e'], siteColours: ['#011543', '#5a7d2e'] });
    expect(g.site).toEqual(['#5a7d2e']);
  });
  it('a black-and-white crest still gives the row something', () => {
    expect(kitGroups({ logoColours: ['#000000', '#ffffff'] }).logo).toEqual(['#000000', '#ffffff']);
  });
  it('at most three per group', () => {
    expect(distinctColours(['#ff0000', '#00aa00', '#0000ff', '#aa00aa', '#ffaa00'])).toHaveLength(3);
  });
});
