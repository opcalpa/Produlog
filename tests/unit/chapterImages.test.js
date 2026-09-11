import { describe, it, expect, beforeEach } from 'vitest';
import { pickChapterImages } from '../../src/agent/coverCandidates';
import { seedChapterImages } from '../../src/lib/afterImport';
import useTableStore from '../../src/store/useTableStore';

// Kort `chapter-image-from-chapter-products` (Calle 2026-09-11): Overlay,
// Editorial och Full page blev en helsvart ruta efter URL-import, därför att
// ingen dörr gav kapitlen en bild. Rangordningen är mätt visuellt på goatlane:
// miljöbild → bild ur en annan kolumn än hjältens (kortet under rubriken visar
// redan hjältebilden) → hjältebilden → omslagets bild allra sist.

const headers = [
  { name: 'Produktnamn', type: 'text' },
  { name: 'Kategori 1', type: 'category', role: 'category-1' },
  { name: 'Bild', type: 'image-library' },
  { name: 'Fler bilder', type: 'image-library' },
];
const row = (name, cat, hero, extra = '') => ({ cells: [name, cat, hero, extra] });
const key = (v) => `@category-1::${v}`;

describe('pickChapterImages', () => {
  it('ett kapitel per värde, nycklat som kategoritabellen', () => {
    const out = pickChapterImages(headers, [
      row('Tour Classic', 'Sneakers', 'https://x.se/shoe.jpg'),
      row('Rope Hat', 'Hats', 'https://x.se/hat.jpg'),
    ]);
    expect(Object.keys(out).sort()).toEqual([key('Hats'), key('Sneakers')].sort());
  });

  it('en bild ur "Fler bilder" går före hjältebilden — kortet visar redan den', () => {
    const out = pickChapterImages(headers, [
      row('Tour Classic', 'Sneakers', 'https://x.se/shoe-1.jpg', 'https://x.se/shoe-7.jpg, https://x.se/shoe-8.jpg'),
    ]);
    expect(out[key('Sneakers')]).toBe('https://x.se/shoe-7.jpg');
  });

  it('en miljöbild går före allt, i vilken kolumn den än ligger', () => {
    const out = pickChapterImages(headers, [
      row('Tour Classic', 'Sneakers', 'https://x.se/shoe-1.jpg', 'https://x.se/shoe-7.jpg'),
      row('Contour', 'Sneakers', 'https://x.se/contour-1.jpg', 'https://x.se/Contour-Lifestyle.jpg'),
    ]);
    expect(out[key('Sneakers')]).toBe('https://x.se/Contour-Lifestyle.jpg');
  });

  it('bara en bildkolumn → hjältebilden, hellre packshot än svart ruta', () => {
    const one = headers.slice(0, 3);
    const out = pickChapterImages(one, [{ cells: ['Rope Hat', 'Hats', 'https://x.se/hat.jpg'] }]);
    expect(out[key('Hats')]).toBe('https://x.se/hat.jpg');
  });

  it('omslagets bild väljs sist, men väljs hellre än ingenting', () => {
    const rows = [row('Orange Set', 'Bundle', 'https://x.se/cover.jpg')];
    expect(pickChapterImages(headers, rows, { exclude: ['https://x.se/cover.jpg'] })[key('Bundle')]).toBe('https://x.se/cover.jpg');
    const two = [...rows, row('Blue Set', 'Bundle', 'https://x.se/blue.jpg')];
    expect(pickChapterImages(headers, two, { exclude: ['https://x.se/cover.jpg'] })[key('Bundle')]).toBe('https://x.se/blue.jpg');
  });

  it('det namnlösa kapitlet och kapitel utan bilder får ingenting', () => {
    const out = pickChapterImages(headers, [
      row('Navy Cap', '', 'https://x.se/cap.jpg'),
      row('Gift Card', 'Gifts', ''),
    ]);
    expect(out).toEqual({});
  });

  it('utan kategori- eller bildkolumn → tomt, aldrig ett fel', () => {
    expect(pickChapterImages([{ name: 'Namn', type: 'text' }], [{ cells: ['x'] }])).toEqual({});
    expect(pickChapterImages(headers.slice(0, 2), [{ cells: ['x', 'Hats'] }])).toEqual({});
  });
});

describe('seedChapterImages', () => {
  beforeEach(() => { useTableStore.setState({ categoryImages: {} }); });

  it('skriver kapitlens bilder till kategoritabellen', () => {
    const n = seedChapterImages(headers, [row('Rope Hat', 'Hats', 'https://x.se/hat-1.jpg', 'https://x.se/hat-2.jpg')]);
    expect(n).toBe(1);
    expect(useTableStore.getState().categoryImages[key('Hats')]).toBe('https://x.se/hat-2.jpg');
  });

  it('rör ALDRIG en kapitelbild hon själv valt', () => {
    useTableStore.setState({ categoryImages: { [key('Hats')]: 'https://hennes.se/egen.jpg' } });
    const n = seedChapterImages(headers, [row('Rope Hat', 'Hats', 'https://x.se/hat-1.jpg', 'https://x.se/hat-2.jpg')]);
    expect(n).toBe(0);
    expect(useTableStore.getState().categoryImages[key('Hats')]).toBe('https://hennes.se/egen.jpg');
  });
});
