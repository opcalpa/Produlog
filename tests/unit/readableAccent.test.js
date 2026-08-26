import { describe, it, expect } from 'vitest';
import { readableAccent, luminance } from '../../src/utils/contrast';

// Priset är katalogens minsta text och bär ofta varumärkets accent. Den ska nå
// AA UTAN att tappa kulören — annars är "din färg följde med" en tom formulering.

function ratio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Grov nyans (0–360) — bara för att visa att kulören överlever, inte exakt HSL.
function hue(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

describe('readableAccent', () => {
  it('lyfter en för svag accent till AA', () => {
    const bg = '#1b2a41'; // Luxury Noir med varumärkets mörka duk
    const raw = '#a66b38'; // gav 3.29:1 i mätningen 2026-08-26
    expect(ratio(raw, bg)).toBeLessThan(4.5);
    const fixed = readableAccent(raw, bg);
    expect(ratio(fixed, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('behåller kulören — en accent får inte bli grå', () => {
    const fixed = readableAccent('#a66b38', '#1b2a41');
    expect(Math.abs(hue(fixed) - hue('#a66b38'))).toBeLessThan(12);
  });

  it('rör inte en accent som redan klarar kravet', () => {
    const bg = '#ffffff';
    const strong = '#8a3a12';
    expect(ratio(strong, bg)).toBeGreaterThanOrEqual(4.5);
    expect(readableAccent(strong, bg)).toBe(strong);
  });

  it('fungerar åt båda hållen — ljust papper mörkar accenten', () => {
    const bg = '#fbfbfa';
    const pale = '#e8c46a';
    const fixed = readableAccent(pale, bg);
    expect(ratio(fixed, bg)).toBeGreaterThanOrEqual(4.5);
    expect(luminance(fixed)).toBeLessThan(luminance(pale));
  });

  it('ogiltig indata returneras oförändrad i stället för att kasta', () => {
    expect(readableAccent('inte-en-färg', '#fff')).toBe('inte-en-färg');
    expect(readableAccent('#c46a1b', 'inte-en-färg')).toBe('#c46a1b');
  });
});

describe('quietReadable — polvalet', () => {
  it('en MELLANTON får den pol som faktiskt når kravet', async () => {
    const { quietReadable, luminance: lum } = await import('../../src/utils/contrast');
    const band = '#c4814f'; // kapitelrubrikens accentband, luminans ~0.28
    const c = quietReadable(band, { target: 4.5 });
    const la = lum(c), lb = lum(band);
    const r = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    expect(r).toBeGreaterThanOrEqual(4.5);
    // Vitt når bara 3.18 där — funktionen får inte "ge upp" och returnera det.
    expect(c.toLowerCase()).not.toBe('#ffffff');
  });

  it('mörkt papper får fortfarande en ljus ton', async () => {
    const { quietReadable, luminance: lum } = await import('../../src/utils/contrast');
    const c = quietReadable('#0e0e0e', { target: 4.5 });
    expect(lum(c)).toBeGreaterThan(lum('#0e0e0e'));
  });

  it('ljust papper får fortfarande en mörk ton', async () => {
    const { quietReadable, luminance: lum } = await import('../../src/utils/contrast');
    const c = quietReadable('#fbfbfa', { target: 4.5 });
    expect(lum(c)).toBeLessThan(lum('#fbfbfa'));
  });
});
