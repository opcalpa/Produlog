import { describe, it, expect } from 'vitest';
import { specialPageHasContent } from '../../src/lib/specialPageContent';

// Calle 2026-11-03: sida 3 i vanbruun-PDF:en var en helgrå, tom Collection-sida.
describe('specialPageHasContent', () => {
  it('kollektionssidan utan titel, undertitel och bild är tom', () => {
    expect(specialPageHasContent({ type: 'season' }, {})).toBe(false);
    expect(specialPageHasContent({ type: 'season' }, { seasonTitle: 'Pillars of Life' })).toBe(true);
    expect(specialPageHasContent({ type: 'season' }, { seasonImage: 'https://x/a.jpg' })).toBe(true);
  });
  it('berättelsesidan bär varumärkets namn även utan text', () => {
    expect(specialPageHasContent({ type: 'brand' }, {})).toBe(false);
    expect(specialPageHasContent({ type: 'brand' }, { brandName: 'Vanbruun' })).toBe(true);
  });
  it('övriga sidtyper bär alltid något', () => {
    expect(specialPageHasContent({ type: 'toc' }, {})).toBe(true);
    expect(specialPageHasContent({ type: 'back' }, {})).toBe(true);
  });
});
