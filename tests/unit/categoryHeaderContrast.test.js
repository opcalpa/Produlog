import { describe, it, expect } from 'vitest';
import { ensureReadable } from '../../src/utils/contrast';

// Kapitelrubrikens färg härleds för att vara läsbar mot BANDET
// (`mapTemplateToDocumentStyles` → groupHeaderColor ur accentfärgen). När
// bandet är genomskinligt läser man den mot PAPPRET i stället — och då gäller
// inte måttet den räknades fram med.
//
// Två mätta fall, ett år isär i samma funktion:
//   2026-09-01: band #181616 + rubrik #1a1a1a = svart på svart (fixat då).
//   2026-09-07: transparent band + vit rubrik på vitt papper = osynlig
//               (Calles goatlane-import från gästens startsida).
// Testet pinnar regeln som täcker båda: mät alltid mot det som FAKTISKT ligger
// bakom texten.
const effectiveBg = (grpBg, ds) => (grpBg && grpBg !== 'transparent'
  ? grpBg
  : (ds.catalogBgColor || ds.bgColor || '#ffffff'));

describe('kapitelrubrikens kontrast', () => {
  it('vit rubrik utan band på vitt papper vänds till läsbar', () => {
    const bg = effectiveBg('transparent', { catalogBgColor: '#ffffff' });
    expect(bg).toBe('#ffffff');
    const out = ensureReadable('#ffffff', bg);
    expect(out).not.toBe('#ffffff');
  });

  it('svart rubrik på svart band vänds — det gamla fallet står kvar', () => {
    expect(ensureReadable('#1a1a1a', '#181616')).not.toBe('#1a1a1a');
  });

  it('en medvetet dämpad rubrik på ljust papper rörs INTE', () => {
    // 2.5:1-tröskeln är oförändrad: vakten är till för det oläsliga, inte för
    // att göra om någons smak.
    const bg = effectiveBg('transparent', { catalogBgColor: '#ffffff' });
    expect(ensureReadable('#6b7280', bg)).toBe('#6b7280');
  });

  it('ett riktigt band vinner över pappret', () => {
    expect(effectiveBg('#181616', { catalogBgColor: '#ffffff' })).toBe('#181616');
  });

  it('utan känt papper antas vitt — aldrig "vad som helst"', () => {
    expect(effectiveBg('transparent', {})).toBe('#ffffff');
  });
});
