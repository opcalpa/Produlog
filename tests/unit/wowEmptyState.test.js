import { describe, it, expect } from 'vitest';
import { emptyOnrampVisible, catalogGapList } from '../../src/lib/firstViewRules';

// WOW-grinden, mätt (wow-empty-state-single-door + wow-checklist-reads-the-import).
//
// Vad testet vaktar är inte utseende utan SUMMAN: att exakt ett system äger
// tomvyn, och att listan som följer efter en import aldrig ber om något som
// redan är gjort. Fyra sessioner löste var sitt upptäcktsproblem korrekt och
// skapade tillsammans 12 CTA:er på förstavyn — reglerna nedan är den grind som
// saknades.

const H = [
  { name: 'Name' },
  { name: 'Image', type: 'image-library' },
  { name: 'Category', type: 'category' },
];
const row = (cells) => ({ id: String(Math.random()), cells });

describe('tomvyns enda dörr — onrampens synlighet', () => {
  const base = { isGuest: false, synced: true, dismissed: false, rowCount: 0 };

  it('syns för en inloggad med tom tabell', () => {
    expect(emptyOnrampVisible(base)).toBe(true);
  });

  it('är osynlig så fort en enda rad finns — tabellen tar över', () => {
    expect(emptyOnrampVisible({ ...base, rowCount: 1 })).toBe(false);
  });

  it('väntar på synk: en ohydrerad tabell läser 0 rader ett ögonblick', () => {
    // Utan den här vakten blinkar onrampen förbi under molnladdning.
    expect(emptyOnrampVisible({ ...base, synced: false })).toBe(false);
  });

  it('visas aldrig för en gäst — gästens väg börjar i /demo, inte här', () => {
    expect(emptyOnrampVisible({ ...base, isGuest: true })).toBe(false);
  });

  it('respekterar avfärdande (då kommer tabellens eget tomläge tillbaka)', () => {
    expect(emptyOnrampVisible({ ...base, dismissed: true })).toBe(false);
  });
});

describe('lucklistan läser tillståndet i stället för att anta', () => {
  it('RADVAKT: en tom tabell får inga läxor alls', () => {
    // Regressionen som fanns: listan hade INGEN radvakt och mötte varje ny
    // användare med "0 of 3 done — Do it ×3" på en tom skärm.
    expect(catalogGapList({ headers: H, rows: [], brandName: '', coverEnabled: true })).toEqual([]);
  });

  it('en katalog utan luckor visar ingenting — aldrig avbockade rader', () => {
    const gaps = catalogGapList({
      headers: H,
      rows: [row(['Silk shirt', 'img.jpg', 'Tops'])],
      brandName: 'Vanessa',
      coverEnabled: true,
      coverImage: 'hero.jpg',
    });
    expect(gaps).toEqual([]);
  });

  it('räknar bilderna som FAKTISKT saknas, inte antalet steg', () => {
    const gaps = catalogGapList({
      headers: H,
      rows: [row(['A', '', 'Tops']), row(['B', 'b.jpg', 'Tops']), row(['C', '', 'Tops'])],
      brandName: 'Vanessa',
      coverEnabled: true,
      coverImage: 'hero.jpg',
    });
    expect(gaps).toEqual([{ key: 'photos', count: 2 }]);
  });

  it('omslagsbilden nämns bara när framsidan är TÄND', () => {
    const state = {
      headers: H,
      rows: [row(['A', 'a.jpg', 'Tops'])],
      brandName: 'Vanessa',
      coverImage: '',
    };
    expect(catalogGapList({ ...state, coverEnabled: false })).toEqual([]);
    expect(catalogGapList({ ...state, coverEnabled: true })).toEqual([{ key: 'cover' }]);
  });

  it('ordningen är foto → omslag → namn, och bara det som saknas', () => {
    const gaps = catalogGapList({
      headers: H,
      rows: [row(['A', '', 'Tops'])],
      brandName: '',
      coverEnabled: true,
      coverImage: '',
    });
    expect(gaps.map((g) => g.key)).toEqual(['photos', 'cover', 'brand']);
  });

  it('ett namn på företaget räknas som varumärkesnamn — samma regel som gaugen', () => {
    const gaps = catalogGapList({
      headers: H,
      rows: [row(['A', 'a.jpg', 'Tops'])],
      brandName: '',
      companyName: 'Vanessa AB',
      coverEnabled: true,
      coverImage: 'hero.jpg',
    });
    expect(gaps).toEqual([]);
  });
});
