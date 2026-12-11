import { describe, it, expect } from 'vitest';
import { imageRolesNotCoveredByData } from '../../src/lib/imageRoleColumns';

// Mätt 2026-12-11: efter en butiksimport ritade tabellen produktbilden två gånger,
// en gång för rollen "main" och en gång för datakolumnen "Bild" med samma roll.
describe('imageRolesNotCoveredByData', () => {
  const headers = [
    { name: 'SKU', type: 'text' },
    { name: 'Bild', type: 'image-library', imageRole: 'main' },
    { name: 'Fler bilder', type: 'image-library', imageRole: 'angle' },
  ];

  it('en vald bildkolumn med rollen main bär rollen: ingen extra kolumn', () => {
    expect(imageRolesNotCoveredByData(['main'], headers, [0, 1])).toEqual([]);
  });

  it('en dold bildkolumn bär ingenting: rollen ritas som förut', () => {
    expect(imageRolesNotCoveredByData(['main', 'angle'], headers, [0, 1])).toEqual(['angle']);
  });

  it('utan bildkolumner i datat står rollerna kvar (katalog med bara biblioteket)', () => {
    expect(imageRolesNotCoveredByData(['main'], [{ name: 'SKU', type: 'text' }], [0])).toEqual(['main']);
  });
});
