import { describe, it, expect } from 'vitest';
import { solidBackdrop } from '../../src/lib/backdropColor.js';

const clear = { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none' };

describe('solidBackdrop: färgen bakom en genomskinlig produktbild', () => {
  it('bildrutans färg vinner över sidans', () => {
    expect(solidBackdrop([clear, { backgroundColor: 'rgb(243, 244, 246)', backgroundImage: 'none' }, { backgroundColor: 'rgb(255, 255, 255)' }]))
      .toBe('rgb(243, 244, 246)');
  });
  it('ingen nivå målar: papperet (vitt)', () => {
    expect(solidBackdrop([clear, clear])).toBe('#ffffff');
  });
  it('en bakgrundsbild eller toning bakom: ingen tät färg, bilden lämnas orörd', () => {
    expect(solidBackdrop([clear, { backgroundColor: 'rgb(255,255,255)', backgroundImage: 'linear-gradient(red, blue)' }])).toBe(null);
    expect(solidBackdrop([clear, { backgroundImage: 'url(x.jpg)' }])).toBe(null);
  });
  it('halvgenomskinlig färg över något annat: null', () => {
    expect(solidBackdrop([{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }])).toBe(null);
    expect(solidBackdrop([{ backgroundColor: 'rgb(255 255 255 / 50%)' }])).toBe(null);
  });
  it('transparent och hex', () => {
    expect(solidBackdrop([{ backgroundColor: 'transparent' }, { backgroundColor: '#f3f4f6' }])).toBe('#f3f4f6');
  });
});
