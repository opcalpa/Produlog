import { describe, it, expect } from 'vitest';
import { normalizeColumnGroups, buildColumnGroups, effectiveColumnColor } from '../../src/utils/langVariants';

// Calle 2026-11-26: en ny kolumn mitt i en grupp bröt gruppen, och kolumnerna
// efter luckan behöll gruppfärgen utan någon flik att nollställa den från.
// Gruppen är en obruten följd: dras in = går med, dras ut = lämnar.
const P = { id: 'p', name: 'Price SEK', groupName: 'Prices', groupColor: '#9ec9a8' };
const A = { id: 'a', name: 'Price EUR', groupOf: 'p' };
const B = { id: 'b', name: 'Price USD', groupOf: 'p' };
const X = { id: 'x', name: 'Ny kolumn' };
const ids = (hs) => hs.map((h) => `${h.id}${h.groupOf ? `>${h.groupOf}` : ''}`).join(' ');

describe('kolumngruppen är en obruten följd', () => {
  it('oförändrad grupp ger samma array', () => {
    const hs = [P, A, B, X];
    expect(normalizeColumnGroups(hs)).toBe(hs);
  });

  it('en kolumn som dras in mitt i gruppen går med i gruppen', () => {
    const out = normalizeColumnGroups([P, A, X, B], ['x']);
    expect(ids(out)).toBe('p a>p x>p b>p');
    expect(buildColumnGroups(out)[0].span).toBe(4);
  });

  it('en medlem som dragits ut lämnar gruppen och tappar tonen', () => {
    const out = normalizeColumnGroups([P, A, X, { id: 'y' }, B]);
    expect(ids(out)).toBe('p a>p x y b');
    expect(effectiveColumnColor(out, out[4])).toBe(null);
    expect(effectiveColumnColor(out, out[1])).toBe('#9ec9a8');
  });

  it('föräldern dragen bort: första kvarvarande medlem leder, namn och färg följer med', () => {
    const out = normalizeColumnGroups([A, B, X, P]);
    expect(ids(out)).toBe('a b>a x p');
    expect(out[0].groupName).toBe('Prices');
    expect(out[0].groupColor).toBe('#9ec9a8');
    expect(out[3].groupName).toBeUndefined();
    expect(out[3].groupColor).toBeUndefined();
  });

  it('en kolumn som dras in i en tvåkolumnsgrupp går med', () => {
    expect(ids(normalizeColumnGroups([P, X, A], ['x']))).toBe('p x>p a>p');
  });

  it('en ensam kvarvarande medlem är ingen grupp, och föräldern tappar gruppfärgen', () => {
    // a drogs ut förbi x: x stod still och går inte med
    const out = normalizeColumnGroups([P, X, A], ['a']);
    expect(ids(out)).toBe('p x a');
    expect(out[0].groupColor).toBeUndefined();
    expect(out.map((h) => effectiveColumnColor(out, h))).toEqual([null, null, null]);
  });

  it('gammal trasig data tonas inte: medlem efter en lucka saknar färg redan vid läsning', () => {
    // data sparad före regeln: b står efter två kolumner som inte är med
    const stale = [P, A, { id: 'z', name: 'Annan' }, { id: 'q', name: 'Q' }, B];
    expect(effectiveColumnColor(stale, stale[4])).toBe(null);
  });

  it('en kolumn som stod still går aldrig med av sig själv', () => {
    const hs = [P, X, A];
    expect(ids(normalizeColumnGroups(hs))).toBe('p x a');
  });

  it('en flyttad följd av två kolumner går med tillsammans', () => {
    expect(ids(normalizeColumnGroups([P, A, X, { id: 'y' }, B], ['x', 'y']))).toBe('p a>p x>p y>p b>p');
  });

  it('språkvarianter behåller sin relation', () => {
    const V = { id: 'v', name: 'Beskrivning (ES)', variantOf: 'd', lang: 'es' };
    const D = { id: 'd', name: 'Beskrivning' };
    const out = normalizeColumnGroups([D, V, X]);
    expect(out[1]).toBe(V);
  });
});
