import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SIZE_VARIANT_RE, variantKey, dedupeSiteImages } from '../../src/lib/siteImageCandidates';

// 🔑 DEN ANDRA MEDVETNA DUBBLETTEN, MED SAMMA TÄNDER (jfr moodPatternParity).
//
// `SIZE_VARIANT_RE` finns i src/lib/siteImageCandidates.js (klienten, testbar)
// och som en kopia inne i sidskriptet i functions/api/capture-site.js. Kopian
// är ofrånkomlig: det skriptet är en STRÄNG som körs i en headless sida och kan
// varken importera eller köras här. Priset är det här testet — ändras den ena
// litteralen måste den andra ändras i samma commit.
//
// I strängen är varje backslash dubblad (den ligger i en template literal), så
// jämförelsen görs efter avdubbling.

const EDGE = 'functions/api/capture-site.js';

function edgePattern() {
  const src = readFileSync(EDGE, 'utf8');
  const m = /const SIZE_VARIANT_RE = (\/.+\/[a-z]*);/.exec(src);
  if (!m) throw new Error(`SIZE_VARIANT_RE hittades inte i ${EDGE}`);
  return m[1].replace(/\\\\/g, '\\');
}

describe('SIZE_VARIANT_RE — klient och sidskript måste vara identiska', () => {
  it('samma mönster, tecken för tecken', () => {
    expect(edgePattern()).toBe(String(SIZE_VARIANT_RE));
  });
});

// De två adresserna är RIKTIGA: nedladdade från goatlane.com 2026-09-03 och
// mätta som byte-identiska (md5 60b42228…) trots olika adress.
describe('dedup på innehåll, inte adress', () => {
  const A = 'https://goatlane.com/cdn/shop/files/Frame-36.jpg?v=1712';
  const B = 'https://goatlane.com/cdn/shop/files/Frame-36_2669x1454_crop_center.jpg';

  it('de två riktiga Frame-36-adresserna blir EN kandidat', () => {
    const out = dedupeSiteImages([{ src: A, area: 215000 }, { src: B, area: 98000 }]);
    expect(out).toHaveLength(1);
    // Den FÖRSTA behålls — listan kommer sorterad på renderad yta.
    expect(out[0].src).toBe(A);
  });

  it('samma nyckel för Shopify-, WordPress- och retina-varianter', () => {
    const base = variantKey('https://x.com/i/hero.jpg');
    expect(variantKey('https://x.com/i/hero_1500x.jpg')).toBe(base);
    expect(variantKey('https://x.com/i/hero_1500x1500_crop_center.jpg')).toBe(base);
    expect(variantKey('https://x.com/i/hero-1024x768.jpg')).toBe(base);
    expect(variantKey('https://x.com/i/hero@2x.jpg')).toBe(base);
    expect(variantKey('https://www.x.com/i/hero.webp')).toBe(base);
  });

  it('men slår ALDRIG ihop bilder som bara har siffror i namnet', () => {
    expect(variantKey('https://x.com/i/look-2.jpg')).not.toBe(variantKey('https://x.com/i/look-3.jpg'));
    expect(variantKey('https://x.com/i/hero-2x.jpg')).not.toBe(variantKey('https://x.com/i/hero.jpg'));
    // Samma filnamn i olika mappar är olika bilder.
    expect(variantKey('https://x.com/a/hero.jpg')).not.toBe(variantKey('https://x.com/b/hero.jpg'));
    // Och olika sajter är alltid olika.
    expect(variantKey('https://x.com/i/hero.jpg')).not.toBe(variantKey('https://y.com/i/hero.jpg'));
  });

  it('tomma och trasiga adresser faller bort i stället för att slås ihop', () => {
    expect(dedupeSiteImages([{ src: '' }, { src: null }, { src: '   ' }])).toHaveLength(0);
    expect(dedupeSiteImages(null)).toHaveLength(0);
  });

  it('tar strängar lika gärna som objekt', () => {
    expect(dedupeSiteImages([A, B])).toEqual([A]);
  });
});
