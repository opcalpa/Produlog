import { describe, it, expect } from 'vitest';
import { buildPdfFilename, transliterateNordic } from '../../src/lib/pdfFilename';

// pdf-filename-strips-nordic-letters: "Björk & Berries" blev "bj-rk-…".
describe('buildPdfFilename', () => {
  const d = '2026-12-13';

  it('skriver om å, ä, ö, ø och æ i stället för att stryka dem', () => {
    expect(buildPdfFilename('Björk & Berries', d)).toBe('bjork-berries-2026-12-13.pdf');
    expect(buildPdfFilename('Åhléns Ärlig', d)).toBe('ahlens-arlig-2026-12-13.pdf');
    expect(buildPdfFilename('Søstrene Grene', d)).toBe('sostrene-grene-2026-12-13.pdf');
    expect(buildPdfFilename('Ærø Design', d)).toBe('aero-design-2026-12-13.pdf');
  });

  it('versaler skrivs om likadant', () => {
    expect(transliterateNordic('ÅÄÖØÆ')).toBe('AAOOAE');
  });

  it('tomt namn eller bara tecken ger catalog', () => {
    expect(buildPdfFilename('', d)).toBe('catalog-2026-12-13.pdf');
    expect(buildPdfFilename('&&&', d)).toBe('catalog-2026-12-13.pdf');
  });
});
