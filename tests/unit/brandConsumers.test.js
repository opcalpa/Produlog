import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND_CONSUMER_FILES } from '../../src/lib/brandConsumers.js';
import { storeMayWriteColours, isPlaceholderPalette, fieldOfPaletteName, PLACEHOLDER_PALETTE, USER, SEED } from '../../src/lib/brandSources.js';
import { pageLook } from '../../src/lib/customizer/presentation.js';

const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : /\.(js|jsx)$/.test(f) ? [p] : []; });

describe('the brand is the memory (kort brand-identity-from-store-url)', () => {
  it('no surface reads the palette\'s first entry as the brand colour (it is a placeholder until someone chooses)', () => {
    const hits = walk('src').filter((f) => /brandColors\??\.?\[0\]/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
  it('the consumer files exist', () => {
    for (const f of BRAND_CONSUMER_FILES) expect(existsSync(f)).toBe(true);
  });
  it('a store may write its colours over the placeholder, never over a colour she set', () => {
    const placeholder = PLACEHOLDER_PALETTE.map((hex, i) => ({ name: ['Primary', 'Secondary', 'Accent'][i], hex }));
    expect(isPlaceholderPalette(placeholder)).toBe(true);
    expect(storeMayWriteColours(placeholder, {})).toBe(true);
    expect(storeMayWriteColours([{ name: 'Primary', hex: '#123456' }], {})).toBe(false); // she typed one
    expect(storeMayWriteColours(placeholder, { paper: USER })).toBe(false);
    expect(storeMayWriteColours([{ name: 'Background', hex: '#ffffff' }], { paper: 'src_1', text: 'src_1', accent: 'src_1' })).toBe(true); // re-import
    expect(storeMayWriteColours([{ name: 'Background', hex: '#ffffff' }], { paper: SEED, text: SEED, accent: SEED })).toBe(false);
    expect(fieldOfPaletteName('Background')).toBe('paper');
    expect(fieldOfPaletteName('Primary')).toBe(null);
  });
});

describe('the sales page wears the brand (kort share-page-wears-the-brand)', () => {
  it('nobody styled it: white paper, the catalog\'s black text (Goatlane, mätt 2026-11-12)', () => {
    expect(pageLook({ catalogBgColor: '#ffffff', cellColor: '#000000', headerFontFamily: 'Arial' }, { brandColors: PLACEHOLDER_PALETTE.map((hex) => ({ name: 'Primary', hex })) }))
      .toEqual({ paper: '#ffffff', ink: '#000000', font: '' });
  });
  it('a store-given paper and text win over the catalog default', () => {
    const look = pageLook({ catalogBgColor: '#ffffff', cellColor: '#000000' }, { brandColors: [{ name: 'Background', hex: '#F4EFE6' }, { name: 'Text', hex: '#2b2b2b' }], brandFieldSources: { paper: 'src_1', text: 'src_1' } });
    expect(look.paper).toBe('#f4efe6');
    expect(look.ink).toBe('#2b2b2b');
  });
  it('unreadable text on the paper falls back to black or white', () => {
    expect(pageLook({ catalogBgColor: '#1a1a1a', cellColor: '#222222' }).ink).toBe('#ffffff');
    expect(pageLook({ catalogBgColor: '#f4efe6', cellColor: '#eeeeee' }).ink).toBe('#111111');
  });
});
