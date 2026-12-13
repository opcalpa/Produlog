import { describe, it, expect } from 'vitest';
import { colorVariantsPrefix } from '../../src/components/catalog/ColorVariants';

const t = (k) => ({ colorVariantsAvailableIn: 'Färger:' }[k]);

describe('colorVariantsPrefix', () => {
  it('inget satt värde ger förvalet på katalogens språk', () => {
    expect(colorVariantsPrefix({}, t)).toBe('Färger:');
  });
  it('ett eget ord vinner', () => {
    expect(colorVariantsPrefix({ colorVariantsPrefix: 'Finns i' }, t)).toBe('Finns i');
  });
  it('ett tömt fält betyder inget ord alls', () => {
    expect(colorVariantsPrefix({ colorVariantsPrefix: '' }, t)).toBe('');
    expect(colorVariantsPrefix({ colorVariantsPrefix: '   ' }, t)).toBe('');
  });
});
