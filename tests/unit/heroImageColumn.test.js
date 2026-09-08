import { describe, it, expect } from 'vitest';

// Kortets hjältebild tas ur den FÖRSTA VALDA bildkolumnen (PreviewCards:113,
// hård regel). Vilken kolumn som väljs in som standard avgörs i CatalogPage —
// och den valde efter POSITION, inte efter roll.
//
// Mätt 2026-09-07 (Calle, goatlane via URL-import): fel bildkolumn var aktiv
// från start, bilderna uteblev, och att bocka i den andra löste det. Roten:
// `Fler bilder` (roll `angle`, ofta flera URL:er i en cell eller tom) kunde
// vinna hjälterollen över `Bild` (roll `main`) — trots att feed-adaptern satt
// rollerna korrekt vid importen. Svaret fanns; ingen läste det.
//
// Regeln, kopierad ur CatalogPage så den går att testa utan att montera
// katalogen. Ändras den ena måste den andra följa med.
const pickHeroColumn = (headers) => {
  const all = headers.map((_, i) => i);
  const imageIndices = all.filter((i) => headers[i]?.type === 'image-library');
  return imageIndices.find((i) => (headers[i]?.imageRole || 'main') === 'main') ?? imageIndices[0];
};

const IMG = (name, role) => ({ name, type: 'image-library', imageRole: role });
const TXT = (name) => ({ name, type: 'text' });

describe('hjältebildens kolumn', () => {
  it('väljer `main` även när extrabilderna står först', () => {
    const headers = [TXT('SKU'), IMG('Fler bilder', 'angle'), IMG('Bild', 'main')];
    expect(pickHeroColumn(headers)).toBe(2);
  });

  it('väljer `Bild` när den står först — oförändrat i normalfallet', () => {
    const headers = [TXT('SKU'), IMG('Bild', 'main'), IMG('Fler bilder', 'angle')];
    expect(pickHeroColumn(headers)).toBe(1);
  });

  it('en kolumn utan roll räknas som main (gamla tabeller ändrar sig inte)', () => {
    const headers = [TXT('SKU'), { name: 'Bild', type: 'image-library' }];
    expect(pickHeroColumn(headers)).toBe(1);
  });

  it('finns ingen main-kolumn tas den första bildkolumnen — hellre en bild än ingen', () => {
    const headers = [TXT('SKU'), IMG('Fler bilder', 'angle'), IMG('Detaljbild', 'detail')];
    expect(pickHeroColumn(headers)).toBe(1);
  });

  it('utan bildkolumner finns ingen hjälte', () => {
    expect(pickHeroColumn([TXT('SKU'), TXT('Pris')])).toBe(undefined);
  });
});
