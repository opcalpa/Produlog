import { describe, it, expect } from 'vitest';
import { scopeOfStylePatch, pickRevealTarget } from '../../src/lib/previewReveal.js';
import { CHAPTER_STYLE_KEYS } from '../../src/lib/chapters.js';

// "Ta mig till det jag just ändrade" (kort `preview-reveals-first-affected-page`).
//
// Calle 2026-08-26: byter man Table→Visual står katalogen kvar på framsidan och
// man ser inte ändringen.
//
// Två beslut bär funktionen, och båda kan bara gå fel på ETT sätt: att flytta
// vyn till fel sida, eller att flytta någon som redan tittade på rätt sak.

const P = [
  { index: 0, kind: 'special', id: 'page_front' },
  { index: 1, kind: 'special', id: 'page_toc' },
  { index: 2, kind: 'data' },
  { index: 3, kind: 'data' },
  { index: 4, kind: 'special', id: 'page_back' },
];
const nothingVisible = () => 0;

describe('vad påverkas av en ändring?', () => {
  it('layout och antal per rad formar PRODUKTSIDORNA', () => {
    expect(scopeOfStylePatch(['layout'])).toBe('product-pages');
    expect(scopeOfStylePatch(['cardsPerRow'])).toBe('product-pages');
  });

  it('varje nyckel som får avvika per kapitel formar en produktsida', () => {
    // Listan ÄR definitionen av vad som formar en produktsida. Skrev vi av den
    // skulle de två glida isär vid nästa tillägg — därför läses den, inte kopieras.
    for (const k of CHAPTER_STYLE_KEYS) expect(scopeOfStylePatch([k]), k).toBe('product-pages');
  });

  it('en specialsidenyckel pekar ut SIN sida', () => {
    expect(scopeOfStylePatch(['coverLayout'])).toBe('special:page_front');
    expect(scopeOfStylePatch(['backLayout'])).toBe('special:page_back');
    expect(scopeOfStylePatch(['tocLayout'])).toBe('special:page_toc');
  });

  it('typsnitt och palett rör allt — alltså ingen sida att hoppa till', () => {
    expect(scopeOfStylePatch(['fontFamily'])).toBe('document');
    expect(scopeOfStylePatch(['headerColor', 'accentColor'])).toBe('document');
  });

  it('en okänd nyckel ger ingen scroll — hellre stilla än fel sida', () => {
    expect(scopeOfStylePatch(['nyNyckelIngenTänktPå'])).toBe('document');
    expect(scopeOfStylePatch([])).toBe('document');
    expect(scopeOfStylePatch()).toBe('document');
  });

  it('bokföringsnycklar räknas inte — uppläggs-korten skriver dispositionId bredvid formen', () => {
    // Utan undantaget blir varje uppläggsval "blandat" och därmed
    // dokumentbrett — och just uppläggs-korten är ett av de två fall Calle
    // pekade ut. Regeln hittades genom att LÄSA vad knappen faktiskt skriver.
    expect(scopeOfStylePatch(['layout', 'cardsPerRow', 'dispositionId'])).toBe('product-pages');
    expect(scopeOfStylePatch(['dispositionId'])).toBe('document');
  });

  it('en BLANDAD patch (mallbyte) rör hela dokumentet, inte omslaget', () => {
    // Ett mallbyte skriver typografi + omslag + layout i ett svep. Att hoppa
    // till omslaget då vore att peka ut en av tjugo ändringar som "den".
    expect(scopeOfStylePatch(['coverLayout', 'fontFamily', 'layout'])).toBe('document');
  });
});

describe('vilken sida ska fram?', () => {
  it('produktsidor → den FÖRSTA, inte den närmaste', () => {
    expect(pickRevealTarget(P, 'product-pages', nothingVisible)).toBe(2);
  });

  it('specialsida → just den sidan', () => {
    expect(pickRevealTarget(P, 'special:page_back', nothingVisible)).toBe(4);
  });

  it('🔑 syns en påverkad sida redan → stå still', () => {
    // "Alltid" betyder "alltid när jag inte redan ser den". Står man på
    // produktsida 4 och ändrar antal per rad ska vyn inte kastas till sida 3.
    const seeingPage3 = (i) => (i === 3 ? 0.9 : 0);
    expect(pickRevealTarget(P, 'product-pages', seeingPage3)).toBeNull();
  });

  it('en nästan osynlig sida räknas inte som sedd', () => {
    const barelyThere = (i) => (i === 2 ? 0.2 : 0);
    expect(pickRevealTarget(P, 'product-pages', barelyThere)).toBe(2);
  });

  it('document scrollar aldrig', () => {
    expect(pickRevealTarget(P, 'document', nothingVisible)).toBeNull();
  });

  it('finns ingen påverkad sida händer ingenting', () => {
    expect(pickRevealTarget(P, 'special:page_brand', nothingVisible)).toBeNull();
    expect(pickRevealTarget([], 'product-pages', nothingVisible)).toBeNull();
  });
});
