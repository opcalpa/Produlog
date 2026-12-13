import { describe, it, expect } from 'vitest';
import { uniqueCatalogName } from '../../src/store/useCatalogsStore';

describe('uniqueCatalogName', () => {
  const cats = [{ name: 'Vår 2027' }, { name: 'Vår 2027 kopia' }];
  it('ett ledigt namn lämnas', () => expect(uniqueCatalogName('Höst', cats)).toBe('Höst'));
  it('en andra kopia får en siffra', () => expect(uniqueCatalogName('Vår 2027 kopia', cats)).toBe('Vår 2027 kopia 2'));
  it('räknar vidare', () => expect(uniqueCatalogName('Vår 2027 kopia', [...cats, { name: 'vår 2027 kopia 2' }])).toBe('Vår 2027 kopia 3'));
});
