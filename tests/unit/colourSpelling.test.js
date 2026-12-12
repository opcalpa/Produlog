import { describe, it, expect } from 'vitest';
import { translations } from '../../src/i18n/translations';

// cowork-colors-copy-heading-off-and-spelling (c): färgvarianternas engelska
// texter blandade "Colours" och "Colors", ibland i samma mening. Den engelska
// texten är brittisk (63 mot 23 i dag), så varianterna stavas "Colours".
// Bara värden prövas: nycklarna heter fortfarande color*.
const COLOUR_VARIANT_KEYS = [
  'columnTypeColors', 'newColColors',
  'colorVariantsHeadingDefault', 'colorVariantsAvailableIn', 'colorVariantsHint',
  'colorVariantsColumnHidden', 'colorModeNamedHint',
  'inspMaxColors', 'inspMaxColorsAll',
  'roleColorVariants', 's3Colours', 'hdrColorVariantsAll',
];

describe('färgvarianternas engelska stavning', () => {
  it.each(COLOUR_VARIANT_KEYS)('%s finns och säger colour, aldrig color', (key) => {
    const value = translations.en[key];
    expect(typeof value).toBe('string');
    expect(value).not.toMatch(/\bcolor/i);
  });
});
