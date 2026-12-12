import { describe, it, expect } from 'vitest';
import { matchImagesToSkus } from '../../src/lib/autoLinkImages';

const link = (names, skus) =>
  matchImagesToSkus(names.map((name, i) => ({ id: String(i), name })), skus).matches;

describe('lib-autolink-short-sku: bilder kopplas bara till hela artikelnummer', () => {
  it('ML-105_front.jpg hittar ML-105', () => {
    expect(link(['ML-105_front.jpg'], ['ML-105'])).toEqual([{ imageId: '0', sku: 'ML-105' }]);
  });
  it('ML-1 träffar inte ML-105-bilden', () => {
    expect(link(['ML-105_front.jpg'], ['ML-1'])).toEqual([]);
  });
  it('ett artikelnummer på två tecken kopplas aldrig', () => {
    expect(link(['tabletop-lab.jpg', 'AB.jpg'], ['AB'])).toEqual([]);
  });
  it('längsta hela numret vinner', () => {
    expect(link(['ABC-123_main.jpg'], ['ABC-1', 'ABC-123'])).toEqual([{ imageId: '0', sku: 'ABC-123' }]);
  });
  it('bindestreck i numret men inte i filnamnet går ändå', () => {
    expect(link(['abc123-2.png'], ['ABC-123'])).toEqual([{ imageId: '0', sku: 'ABC-123' }]);
  });
  it('mitt i ett ord räknas inte', () => {
    expect(link(['xabc123.png'], ['ABC123'])).toEqual([]);
  });
});
