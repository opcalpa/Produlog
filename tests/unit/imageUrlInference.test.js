// En URL är inte ett bevis för en bild (kortet `ingest-url-type-inference-any-url`).
//
// Mätt 2026-09-01 på goatlane.com: `Produktlänk` typades som image-library/main,
// eftersom `urlFraction >= 0.5` gav HÖG konfidens oavsett kolumnnamn. Butiks-
// dörren räddas av KNOWN_TYPES, men ett kalkylark med "Länk"/"Video" har ingen
// sådan räddning — och FÖRSTA bildkolumnen vinner hjälterollen i alla fyra
// renderare, så en länkkolumn kan knuffa undan den riktiga produktbilden.
//
// A/B åt båda håll: testet måste kunna bli rött om skyddet tas bort OCH om
// skyddet blir för strikt och tappar riktiga bild-URL:er.

import { describe, it, expect } from 'vitest';
import { inferColumnTypes } from '../../src/utils/inferColumnTypes';

const cols = (...names) => names.map((name, i) => ({ id: `c${i}`, name }));
const rowsOf = (...columns) => {
  const n = Math.max(...columns.map((c) => c.length));
  return Array.from({ length: n }, (_, r) => ({ id: r + 1, cells: columns.map((c) => c[r] ?? '') }));
};
const typeOf = (name, values) => inferColumnTypes(cols(name), rowsOf(values))[0];

const SHOPIFY_IMG = [
  'https://cdn.shopify.com/s/files/1/0399/2194/2683/files/green20069_145-1.jpg?v=1776948127',
  'https://cdn.shopify.com/s/files/1/0399/2194/2683/files/Glovewhite20069_144-1.jpg?v=1776948037',
  'https://cdn.shopify.com/s/files/1/0399/2194/2683/files/GloveGreen20069_147-1.jpg?v=1776948250',
];
const PRODUCT_LINKS = [
  'https://goatlane.com/products/goatlane-navy-tour-classic-golf-sneakers',
  'https://goatlane.com/products/tour-classic-white-navy',
  'https://goatlane.com/products/performance-rope-hat-white-black',
];

describe('bild-detektering kräver en bildsignal, inte bara en URL', () => {
  it('en produktlänk-kolumn blir INTE en bildkolumn (regressionen från goatlane)', () => {
    const s = typeOf('Produktlänk', PRODUCT_LINKS);
    expect(s.type, `"Produktlänk" typades som ${s.type} — ${s.reason}`).not.toBe('image-library');
  });

  it('samma sak för kolumnnamn KNOWN_TYPES aldrig räddar', () => {
    for (const name of ['Länk', 'Video', 'Produktsida', 'URL', 'Mer info']) {
      expect(typeOf(name, PRODUCT_LINKS).type, `${name} ska inte bli bild`).not.toBe('image-library');
    }
  });

  it('riktiga bild-URL:er blir fortfarande bild — även utan bildord i namnet', () => {
    const s = typeOf('Ref', SHOPIFY_IMG);
    expect(s.type).toBe('image-library');
    expect(s.imageRole).toBe('main');
    expect(s.confidence).toBe('high');
  });

  it('bildändelse räcker, med eller utan ?query', () => {
    expect(typeOf('X', ['https://a.se/p/1.jpg', 'https://a.se/p/2.png', 'https://a.se/p/3.webp']).type)
      .toBe('image-library');
    expect(typeOf('X', ['https://a.se/p/1.jpg?v=9', 'https://a.se/p/2.jpeg?w=800', 'https://a.se/p/3.avif#x']).type)
      .toBe('image-library');
  });

  it('en bildvärds-sökväg räcker när ändelsen saknas (Cloudinary/Unsplash-fallet)', () => {
    const s = typeOf('X', [
      'https://res.cloudinary.com/demo/image/upload/v1/prod_1',
      'https://images.unsplash.com/photo-1521572163474',
      'https://cdn.mystore.io/media/9f8a7b',
    ]);
    expect(s.type, 'sökvägen /image|images|cdn|media/ är signalen').toBe('image-library');
  });

  it('namnet får fortfarande avgöra när värdena är url:er utan bildsignal', () => {
    // "Bild" + url:er = medium: namnet säger bild, värdena är åtminstone länkar.
    const s = typeOf('Bild', PRODUCT_LINKS);
    expect(s.type).toBe('image-library');
    expect(s.confidence).toBe('medium');
  });

  it('en blandning under hälften bildlika url:er tippar inte över', () => {
    const s = typeOf('Ref', [SHOPIFY_IMG[0], PRODUCT_LINKS[0], PRODUCT_LINKS[1], PRODUCT_LINKS[2]]);
    expect(s.type).not.toBe('image-library');
  });

  it('en KOMMASEPARERAD lista bild-URL:er är också en bildkolumn ("Fler bilder")', () => {
    // Mätt 2026-09-01: butiksdörren räddades av KNOWN_TYPES, men samma data som
    // CSV typades som text — miljöbilderna fanns i filen och var ändå osynliga.
    const s = typeOf('Fler bilder', [
      `${SHOPIFY_IMG[0]}, ${SHOPIFY_IMG[1]}`,
      `${SHOPIFY_IMG[1]}, ${SHOPIFY_IMG[2]}`,
      SHOPIFY_IMG[2],
    ]);
    expect(s.type).toBe('image-library');
  });

  it('en BLANDAD cell (bild + produktlänk) är INTE en bildkolumn', () => {
    const s = typeOf('Blandat', [
      `${SHOPIFY_IMG[0]}, ${PRODUCT_LINKS[0]}`,
      `${SHOPIFY_IMG[1]}, ${PRODUCT_LINKS[1]}`,
    ]);
    expect(s.type, 'alla delar måste vara bildlika — annars smyger länkar in igen').not.toBe('image-library');
  });

  it('en lista med bara produktlänkar blir inte heller bild', () => {
    const s = typeOf('Länkar', [`${PRODUCT_LINKS[0]}, ${PRODUCT_LINKS[1]}`]);
    expect(s.type).not.toBe('image-library');
  });

  it('hela goatlane-tabellen: Bild blir bild, Produktlänk blir det inte', () => {
    const headers = cols('SKU', 'Produktnamn', 'Bild', 'Produktlänk');
    const rows = rowsOf(
      ['20069,143-01', '20069,150-01', '20069,150-02'],
      ['Performance Rope Hat', 'Navy Canvas Cap', 'Off-White Canvas Cap'],
      SHOPIFY_IMG,
      PRODUCT_LINKS,
    );
    const [, , bild, link] = inferColumnTypes(headers, rows);
    expect(bild.type).toBe('image-library');
    expect(link.type).not.toBe('image-library');
  });
});
