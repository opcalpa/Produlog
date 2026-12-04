// The example the empty studio offers: a white golf sneaker (Goatlane's Tour
// Classic, our pilot customer's own product photo) with a made-up club mark.
// Seeds are measured on the 1638×2048 photo.

const CLUB_MARK = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<circle cx="300" cy="300" r="290" fill="#1f3a5f"/>
<circle cx="300" cy="300" r="250" fill="none" stroke="#c9a227" stroke-width="16"/>
<path d="M270 150 L270 460" stroke="#c9a227" stroke-width="22" stroke-linecap="round"/>
<path d="M281 150 L420 205 L281 260 Z" fill="#c9a227"/>
<ellipse cx="300" cy="462" rx="90" ry="20" fill="#c9a227"/>
</svg>`;

export const EXAMPLE_LOGO_ID = 'logo-example-club';

export const EXAMPLE_RECIPE = {
  photo: 'https://cdn.shopify.com/s/files/1/0399/2194/2683/files/20250314-TheTourClassicwhite-20069_070-Golfsneakers-1_a0dfef64-f9eb-4a00-8215-b58f0cec7da7.jpg?v=1753809477',
  logos: {
    [EXAMPLE_LOGO_ID]: {
      name: 'Pine Hollow GC (exempel)',
      dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(CLUB_MARK)}`,
      palette: ['#1f3a5f', '#c9a227'],
      w: 600, h: 600,
    },
  },
  zones: [
    { id: 'zone-heel', name: 'Hälflik', kind: 'poly', pts: [[316, 805], [337, 808], [353, 819], [369, 835], [375, 849], [384, 870], [389, 886], [388, 900], [360, 913], [337, 925], [328, 939], [309, 939], [286, 937], [265, 928], [262, 923], [272, 895], [282, 872], [293, 849], [302, 826], [308, 815]], feather: 2, edge: 'seam' },
    { id: 'zone-back', name: 'Hälkappa bak', kind: 'poly', pts: [[262, 918], [274, 922], [270, 960], [266, 1000], [260, 1080], [257, 1132], [245, 1132], [247, 1080], [251, 1000]], feather: 1 },
    // Kort custom-pattern-as-instruction (Calle 2026-12-04, val a): Hela delen, så ett mönster på
    // sidan blir tryckt i lädret ut till sömmarna efter Gör den riktig, inte en platt lapp.
    { id: 'zone-side', name: 'Sidan', kind: 'poly', pts: [[300, 940], [560, 930], [900, 940], [1150, 990], [1150, 1110], [300, 1115]], feather: 2, edge: 'seam' },
  ],
  layers: [
    { id: 'layer-heel', kind: 'color', zone: 'zone-heel', color: '#1f3a5f', opacity: 1, gloss: 0.6, contrast: 1.6 },
    { id: 'layer-back', kind: 'color', zone: 'zone-back', color: '#1f3a5f', opacity: 1, gloss: 0.6, contrast: 1.4 },
    { id: 'layer-logo', kind: 'logo', zone: 'zone-side', logo: EXAMPLE_LOGO_ID, x: 430, y: 1030, width: 120, rotation: 0, opacity: 1, contrast: 1.8 },
  ],
};

// Startsidans exempel (kort `landing-custom-row`, Calle 2026-11-18): Majas
// förkläde med Hotell Strands monogram, samma som raden på startsidan visar.
// Länken "Prova på ett foto" öppnar /demo/custom?example=apron, så besökaren
// landar i exakt det hon just såg. Fotot är mätt i 1024×1280.
const STRAND_MARK = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
<g fill="none" stroke="#1f3a4d">
<circle cx="200" cy="200" r="186" stroke-width="7"/>
<circle cx="200" cy="200" r="168" stroke-width="2.5"/>
</g>
<g fill="#1f3a4d" font-family="Didot, 'Bodoni 72', Georgia, serif" text-anchor="middle">
<text x="200" y="116" font-size="30" letter-spacing="12">HOTEL</text>
<text x="200" y="262" font-size="170" font-style="italic">S</text>
<text x="200" y="318" font-size="34" letter-spacing="10">STRAND</text>
<text x="200" y="352" font-size="16" letter-spacing="8">EST · 1912</text>
</g>
<g stroke="#1f3a4d" stroke-width="2.5"><line x1="150" y1="136" x2="250" y2="136"/><line x1="150" y1="282" x2="250" y2="282"/></g>
</svg>`;

export const APRON_LOGO_ID = 'logo-example-strand';

export const APRON_RECIPE = {
  photo: '/demo-assets/maja/custom/apron-base.jpg',
  // Majas produkt: en sparad skiss heter "Hanna Apron · <kund>", inte bara kundens namn.
  origin: { name: 'Hanna Apron', sku: 'ML-103' },
  logos: {
    [APRON_LOGO_ID]: {
      name: 'Hotel Strand (exempel)',
      dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(STRAND_MARK)}`,
      palette: ['#1f3a4d'],
      w: 400, h: 400,
    },
  },
  zones: [
    { id: 'zone-chest', name: 'Bröstet', kind: 'poly', pts: [[380, 430], [670, 430], [690, 820], [350, 820]], feather: 2, edge: 'print' },
  ],
  layers: [
    { id: 'layer-logo', kind: 'logo', zone: 'zone-chest', logo: APRON_LOGO_ID, x: 520, y: 620, width: 190, rotation: 0, opacity: 1, contrast: 1.6 },
  ],
};

/**
 * ux-rond 2026-11-12b: the parts were Swedish in an English studio. Their names also go to the AI
 * as the part to change, where the English word is the clearer one. Swedish stays as written above.
 */
export const EXAMPLE_PART_NAMES = Object.freeze({
  en: { 'zone-heel': 'Heel tab', 'zone-back': 'Heel counter', 'zone-side': 'Side', 'zone-chest': 'Chest' },
});

/** The example in the studio's language: the shoe, or `which === 'apron'` for the landing page's. */
export function exampleRecipe(lang, which = 'shoe') {
  const r = structuredClone(which === 'apron' ? APRON_RECIPE : EXAMPLE_RECIPE);
  const names = EXAMPLE_PART_NAMES[lang];
  if (names) for (const z of r.zones) if (names[z.id]) z.name = names[z.id];
  return r;
}
