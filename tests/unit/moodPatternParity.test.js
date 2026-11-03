import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { looksLikeMoodImage } from '../../src/agent/coverCandidates';

// 🔑 EN MEDVETEN DUBBLETT, MED TÄNDER.
//
// `MOOD_HINT_RE` finns på TVÅ ställen: i src/agent/coverCandidates.js (klienten)
// och i supabase/functions/_shared/storeCascade.js (Deno kan inte importera ur
// src/). Det är den enda dubbletten i vägen, och den är farlig av exakt det
// skäl projektet blöder av i övrigt: två kopior av samma regel avviker alltid,
// och de gör det TYST.
//
// Kortet `ur-lifestyle-cut-by-product-cap` behövde serverkopian för att kunna
// skörda miljöbilder ur HELA sortimentet (goatlane.com: 76 produkter, 28
// Lifestyle-bilder, den första på produkt 29 — bortom taket på 24). Testet här
// är priset för den dubbletten: ändras den ena måste den andra ändras i samma
// commit, annars faller sviten.

const EDGE = 'supabase/functions/_shared/storeCascade.js';
const CLIENT = 'src/agent/coverCandidates.js';

/** Regex-litteralen som tilldelas MOOD_HINT_RE i en källfil. */
function moodPatternIn(path) {
  const src = readFileSync(path, 'utf8');
  const m = /const MOOD_HINT_RE = (\/.+\/[a-z]*);/.exec(src);
  if (!m) throw new Error(`MOOD_HINT_RE hittades inte i ${path}`);
  return m[1];
}

describe('MOOD_HINT_RE — klient och edge-funktion måste vara identiska', () => {
  it('samma mönster, tecken för tecken', () => {
    expect(moodPatternIn(EDGE)).toBe(moodPatternIn(CLIENT));
  });

  it('serverkopian matchar de filnamn den faktiskt mötte på goatlane.com', () => {
    // Riktiga filnamn ur goatlane.com/products.json, mätta 2026-09-03.
    const src = moodPatternIn(EDGE);
    const body = src.slice(1, src.lastIndexOf('/'));
    const flags = src.slice(src.lastIndexOf('/') + 1);
    const re = new RegExp(body, flags);
    for (const name of [
      'Mesh_Polo_Black_Lifestyle_1.png',
      'The_Contour_Green_Lifestyle_2-2.png',
      'The_Monogram_Contour_Beige_Lifestyle_1-2_c9accb92.png',
    ]) {
      expect(re.test(name)).toBe(true);
    }
    // Och INTE en vanlig packshot — annars vore skörden bara "alla bilder".
    for (const name of [
      'TheTourClassicnavy-Golfsneakers-1_6c527375.jpg',
      'White-Golf_sneakers-6_770x_crop_center.jpg',
    ]) {
      expect(re.test(name)).toBe(false);
    }
  });

  it('klientens looksLikeMoodImage håller samma dom', () => {
    expect(looksLikeMoodImage('https://x/Mesh_Polo_Black_Lifestyle_1.png')).toBe(true);
    expect(looksLikeMoodImage('https://x/White-Golf_sneakers-6.jpg')).toBe(false);
  });
});
