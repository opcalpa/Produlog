import { describe, it, expect } from 'vitest';
import { contactFieldTargets } from '../../src/components/catalog/inspector/helpers.js';

// Kort `story-cut-midword-and-contact-all`: "Alla 2" på kontaktraden ändrade
// bara framsidan (mätt i Drakenberg 2026-11-06).
const both = { page_front: {}, page_back: {} };

describe('contactFieldTargets', () => {
  it('räckvidden Alla skriver på både framsida och baksida', () => {
    expect(contactFieldTargets('global', 'page_front', both)).toEqual(['page_front', 'page_back']);
    expect(contactFieldTargets('global', 'page_back', both)).toEqual(['page_front', 'page_back']);
  });
  it('Bara den här skriver bara på det markerade omslaget', () => {
    expect(contactFieldTargets('override', 'page_back', both)).toEqual(['page_back']);
  });
  it('finns bara framsidan skrivs bara där', () => {
    expect(contactFieldTargets('global', 'page_front', { page_front: {} })).toEqual(['page_front']);
  });
});
