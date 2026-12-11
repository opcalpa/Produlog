// Det första ögonkastet efter en import (goatlane-testet 2026-09-01).
//
// Tre fynd, en gemensam rot: dirigenten hämtade datat men SPENDERADE det inte.
// Omslaget blev vitt fast feeden bar 76 produkter med upp till tio bilder var,
// och kapitlen sorterades alfabetiskt så huvudprodukten hamnade sist och det
// namnlösa kapitlet först.
//
// Alla tre är KÄLLNEUTRALA: funktionerna nedan läser en typad tabell, aldrig en
// plattform. En framtida Drive-, Shopify-app- eller CSV-väg får samma beteende
// gratis — det är hela poängen med bevis-kontraktet.

import { describe, it, expect } from 'vitest';
import { coverCandidates, pickCoverImage, heroColumnIndex } from '../../src/agent/coverCandidates';
import { chapterComparator } from '../../src/lib/grouping';

const H = (...specs) => specs.map(([name, type], i) => ({ id: `c${i}`, name, type: type || 'text' }));
const R = (...cellRows) => cellRows.map((cells, i) => ({ id: i + 1, cells }));

const IMG = (n) => `https://cdn.shopify.com/s/files/1/0399/img${n}.jpg?v=1`;

describe('omslagsbilden hämtas ur datat (ur-goatlane-cover-void)', () => {
  const headers = H(['SKU'], ['Produktnamn'], ['Bild', 'image-library'], ['Produktlänk']);

  it('tar första produktbilden i KÄLLANS ordning — handlarens egen kuratering', () => {
    const rows = R(
      ['A1', 'Tour Edition Navy', IMG(1), 'https://goatlane.com/products/a'],
      ['A2', 'Tour Classic', IMG(2), 'https://goatlane.com/products/b'],
    );
    expect(pickCoverImage(headers, rows)).toBe(IMG(1));
  });

  it('hoppar över tomma celler utan att ge upp', () => {
    const rows = R(['A1', 'Utan bild', '', ''], ['A2', 'Med bild', IMG(7), '']);
    expect(pickCoverImage(headers, rows)).toBe(IMG(7));
  });

  it('tomt är ett giltigt svar — hellre typografiskt omslag än en påhittad bild', () => {
    const rows = R(['A1', 'Utan bild', '', ''], ['A2', 'Också utan', '', '']);
    expect(pickCoverImage(headers, rows)).toBe('');
    expect(pickCoverImage(H(['SKU'], ['Namn']), R(['A1', 'X']))).toBe('');
  });

  it('tar aldrig något som inte är en bildadress', () => {
    const rows = R(['A1', 'X', 'inte-en-url', ''], ['A2', 'Y', IMG(3), '']);
    expect(pickCoverImage(headers, rows)).toBe(IMG(3));
  });

  it('dubbletter räknas en gång (samma bild på flera varianter)', () => {
    const rows = R(['A1', 'X', IMG(1), ''], ['A2', 'Y', IMG(1), ''], ['A3', 'Z', IMG(2), '']);
    expect(coverCandidates(headers, rows, 5)).toEqual([IMG(1), IMG(2)]);
  });

  it('hjältekolumnen är fortfarande den första — renderarnas regel är orörd', () => {
    const two = H(['SKU'], ['Bild', 'image-library'], ['Fler bilder', 'image-library']);
    expect(heroColumnIndex(two)).toBe(1);
    expect(pickCoverImage(two, R(['A1', IMG(1), IMG(2)]))).toBe(IMG(1));
  });

  // ── Miljöbild före packshot (Calles fråga 2026-09-01) ──────────────────────
  describe('miljöbilden vinner över packshoten', () => {
    const LIFE = 'https://cdn.shopify.com/s/files/1/0399/Mesh_Polo_Black_Lifestyle_1.png?v=1';
    const two = H(['SKU'], ['Bild', 'image-library'], ['Fler bilder', 'image-library']);

    it('en Lifestyle-namngiven bild i "Fler bilder" slår första packshoten', () => {
      const rows = R(
        ['A1', IMG(1), `${IMG(2)}, ${LIFE}`],
        ['A2', IMG(3), ''],
      );
      expect(pickCoverImage(two, rows)).toBe(LIFE);
    });

    it('utan miljöbild gäller precis som förut: första produktbilden', () => {
      const rows = R(['A1', IMG(1), IMG(2)], ['A2', IMG(3), '']);
      expect(pickCoverImage(two, rows)).toBe(IMG(1));
    });

    it('flera miljöbilder: källans ordning avgör inom gruppen', () => {
      const L2 = 'https://a.se/cdn/Campaign_Hero_2.jpg';
      const rows = R(['A1', IMG(1), L2], ['A2', IMG(2), LIFE]);
      expect(coverCandidates(two, rows, 3)).toEqual([L2, LIFE, IMG(1)]);
    });

    it('hinten läser bara FILNAMNET — en butik som heter lifestyle.se smittar inte', () => {
      const shop = 'https://lifestyle.se/cdn/products/plain-packshot-01.jpg';
      const rows = R(['A1', shop, IMG(1)]);
      expect(pickCoverImage(two, rows)).toBe(shop); // först i källordningen, INTE mood-rankad
      const rows2 = R(['A1', IMG(1), shop]);
      expect(pickCoverImage(two, rows2)).toBe(IMG(1)); // shop-URL:en hoppar inte kön
    });
  });
});

describe('kapitlens ordning (ur-goatlane-chapter-order)', () => {
  // Goatlanes verkliga ordning: butiken leder med Sneakers, och två produkter
  // saknar helt produkttyp.
  const rows = R(
    ['Tour Edition Navy', 'Sneakers'],
    ['Navy Canvas Cap', ''],
    ['White Signature Socks', 'Accessories'],
    ['Performance Rope Hat', 'Hats'],
    ['Tour Classic', 'Sneakers'],
    ['Glove', 'Gloves'],
  );
  const CAT = 1;
  const order = (mode) => [...rows].sort(chapterComparator(rows, CAT, null, mode))
    .map((r) => r.cells[CAT] || '(utan)');

  it('KÄLLÄGE: butikens egen ordning, huvudprodukten först', () => {
    expect(order('source')).toEqual([
      'Sneakers', 'Sneakers', 'Accessories', 'Hats', 'Gloves', '(utan)',
    ]);
  });

  it('ALFA-LÄGE: bokstavsordning — ett register är ett riktigt val', () => {
    expect(order('alpha')).toEqual([
      'Accessories', 'Gloves', 'Hats', 'Sneakers', 'Sneakers', '(utan)',
    ]);
  });

  it('det NAMNLÖSA kapitlet hamnar sist i BÅDA lägena — aldrig först', () => {
    for (const mode of ['size', 'source', 'alpha']) {
      expect(order(mode).at(-1), mode).toBe('(utan)');
      expect(order(mode)[0], mode).not.toBe('(utan)');
    }
  });

  // Mätt 2026-12-11: Tônn öppnade med en ensam takskruv (Shopify listar i
  // publiceringsordning). Störst först: flest produkter leder, lika = källans ordning.
  it('STÖRST FÖRST: kapitlet med flest produkter leder, en ensam reservdel öppnar inte katalogen', () => {
    const tonn = R(
      ['Takskruv', 'Spare parts'],
      ['Extraskruv vit', 'Tillbehör'],
      ['Zara hylla', 'Hyllor'],
      ['Extraskruv svart', 'Tillbehör'],
      ['Babbes hylla', 'Hyllor'],
      ['Frida hylla', 'Hyllor'],
      ['Skåp', ''],
      ['Skåp 2', ''],
      ['Skåp 3', ''],
      ['Skåp 4', ''],
    );
    const sorted = [...tonn].sort(chapterComparator(tonn, CAT, null, 'size')).map((r) => r.cells[CAT] || '(utan)');
    expect([...new Set(sorted)]).toEqual(['Hyllor', 'Tillbehör', 'Spare parts', '(utan)']);
    expect(order('size')).toEqual(['Sneakers', 'Sneakers', 'Accessories', 'Hats', 'Gloves', '(utan)']);
  });

  it('saknad nyckel beter sig som alfa — nollregression för befintliga kataloger', () => {
    expect(order(undefined)).toEqual(order('alpha'));
  });

  it('underkapitel sorteras inom sitt kapitel, namnlösa sist', () => {
    const r2 = R(
      ['a', 'Sneakers', 'Tour'],
      ['b', 'Sneakers', ''],
      ['c', 'Sneakers', 'Classic'],
    );
    const sorted = [...r2].sort(chapterComparator(r2, 1, 2, 'source')).map((r) => r.cells[2] || '(utan)');
    expect(sorted).toEqual(['Classic', 'Tour', '(utan)']);
  });

  // A/B: comparatorn måste kunna ge OLIKA svar, annars bevisar testet ingenting.
  it('de två lägena ger faktiskt olika ordning på samma data', () => {
    expect(order('source')).not.toEqual(order('alpha'));
  });
});
