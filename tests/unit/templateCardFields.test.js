import { describe, it, expect } from 'vitest';
import { resolveTemplateCardFields } from '../../src/lib/templateCardFields';

// Mallen SKRIVER kryssrutorna, den simulerar dem inte (kort
// `card-fields-checkbox-truth` skiva 2, Calles beslut 2026-08-28). Det som
// testas är exakt det löftet: efter ett mallbyte förklarar Product info-panelen
// det man ser på kortet, och inget annat har rörts.

const headers = [
  { id: 'img', name: 'Bilder', type: 'image-library' },
  { id: 'h1', name: 'Produktnamn', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Material', type: 'text' },
  { id: 'h4', name: 'Utpris', type: 'text' },
  { id: 'h5', name: 'Inpris', type: 'text' },
  { id: 'h6', name: 'Colors', type: 'colors' },
];
const ALL = [0, 1, 2, 3, 4, 5, 6];

describe('resolveTemplateCardFields', () => {
  it('behåller bara mallens textfält — resten av texten bockas ur', () => {
    const next = resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, ALL);
    // Bild (0) och färger (6) är egna objektslag och rörs inte. SKU (2),
    // Material (3) och Inpris (5) är text mallen inte bad om.
    expect(next).toEqual([0, 1, 4, 6]);
  });

  it('svenska rubriker går genom kanonen — inte en egen namnlista', () => {
    // "Produktnamn" och "Utpris" är precis de som en fjärde handrullad lista
    // missade en gång och gjorde varje kort till "NB-201".
    const next = resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, ALL);
    expect(next).toContain(1); // Produktnamn
    expect(next).toContain(4); // Utpris
  });

  it('väljer ALDRIG ett inköpspris när ett utpris finns', () => {
    const next = resolveTemplateCardFields({ cardFields: ['price'] }, headers, ALL);
    expect(next).toContain(4);   // Utpris
    expect(next).not.toContain(5); // Inpris
  });

  it('en mall utan åsikt rör ingenting', () => {
    expect(resolveTemplateCardFields({}, headers, ALL)).toBeNull();
    expect(resolveTemplateCardFields({ cardFields: null }, headers, ALL)).toBeNull();
    expect(resolveTemplateCardFields(undefined, headers, ALL)).toBeNull();
  });

  it('samma val som redan gäller ger null — ingen tom ångra-punkt', () => {
    expect(resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, [0, 1, 4, 6])).toBeNull();
  });

  it('bildkolumnen behålls även när mallen bara vill ha namnet — annars tappar kortet sin bild', () => {
    const next = resolveTemplateCardFields({ cardFields: ['name'] }, headers, ALL);
    expect(next).toContain(0);
    expect(next).toEqual([0, 1, 6]);
  });

  it('en bild som INTE var vald förblir ovald — mallen lägger inte till egna kolumner', () => {
    const next = resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, [1, 2, 3, 4]);
    expect(next).not.toContain(0);
    expect(next).toEqual([1, 4]);
  });

  it('behåller användarens ordning, och lägger nytillkomna fält på sin tabellplats', () => {
    // Priset först i användarens ordning ska ligga kvar först.
    const next = resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, [4, 1, 2, 0]);
    expect(next).toEqual([4, 1, 0]);
  });

  it('lägger till ett fält mallen vill ha som inte var ibockat', () => {
    const next = resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, [1]);
    expect(next).toEqual([1, 4]);
  });

  it('en mall vars fält inte finns i katalogen rör ingenting hellre än att tömma kortet', () => {
    const noText = [{ id: 'img', name: 'Bilder', type: 'image-library' }];
    expect(resolveTemplateCardFields({ cardFields: ['name'] }, noText, [0])).toBeNull();
  });

  // Mätt 2026-12-11 (sandqvist, tonn, goatlane via butiksimport): direkt efter en import är
  // inget kolumnval sparat (null = "appen väljer"). Galleriet "Ny katalog" skickade null hit,
  // mallen svarade [namn, pris], och alla 24 produktbilder blev grå rutor.
  it('inget sparat val (null): hjältebilden och färgprickarna följer med, mallen rör dem aldrig', () => {
    expect(resolveTemplateCardFields({ cardFields: ['name', 'price'] }, headers, null)).toEqual([0, 1, 4, 6]);
    const feed = [
      { name: 'Produktnamn', type: 'text' },
      { name: 'Fler bilder', type: 'image-library', imageRole: 'angle' },
      { name: 'Bild', type: 'image-library', imageRole: 'main' },
    ];
    expect(resolveTemplateCardFields({ cardFields: ['name'] }, feed, null)).toEqual([2, 0]);
    expect(resolveTemplateCardFields({ cardFields: ['name'] }, feed, undefined)).toEqual([2, 0]);
  });

  it('tål tom eller trasig indata', () => {
    expect(resolveTemplateCardFields({ cardFields: ['name'] }, [], [0])).toBeNull();
    expect(resolveTemplateCardFields({ cardFields: ['name'] }, headers, [99])).toEqual([1]);
  });
});
