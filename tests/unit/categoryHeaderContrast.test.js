import { describe, it, expect } from 'vitest';
import { ensureReadable } from '../../src/utils/contrast';
import { categoryHeaderTextBg } from '../../src/components/catalog/CategoryHeader';

// Kapitelrubrikens färg härleds för att vara läsbar mot BANDET
// (`mapTemplateToDocumentStyles` → groupHeaderColor ur accentfärgen). När
// texten inte ligger på bandet läser man den mot PAPPRET i stället — och då
// gäller inte måttet den räknades fram med.
//
// Tre mätta fall i samma funktion:
//   2026-09-01: band #181616 + rubrik #1a1a1a = svart på svart.
//   2026-09-07: transparent band + vit rubrik på vitt papper = osynlig.
//   2026-09-11: band #1a1a1a I DATAN + vit rubrik, men stilen `rule` målar
//               aldrig bandet → vitt på vitt (goatlane, nordic-minimal).
// Testet pinnar regeln som täcker alla tre: mät mot det som FAKTISKT ligger
// bakom texten.

describe('kapitelrubrikens kontrast', () => {
  it('vit rubrik utan band på vitt papper vänds till läsbar', () => {
    const bg = categoryHeaderTextBg({ groupHeaderBg: 'transparent', catalogBgColor: '#ffffff' });
    expect(bg).toBe('#ffffff');
    expect(ensureReadable('#ffffff', bg)).not.toBe('#ffffff');
  });

  it('svart rubrik på svart band vänds — det gamla fallet står kvar', () => {
    const bg = categoryHeaderTextBg({ categoryHeaderStyle: 'inline', groupHeaderBg: '#181616' });
    expect(ensureReadable('#1a1a1a', bg)).not.toBe('#1a1a1a');
  });

  it('en medvetet dämpad rubrik på ljust papper rörs INTE', () => {
    // 2.5:1-tröskeln är oförändrad: vakten är till för det oläsliga, inte för
    // att göra om någons smak.
    const bg = categoryHeaderTextBg({ groupHeaderBg: 'transparent', catalogBgColor: '#ffffff' });
    expect(ensureReadable('#6b7280', bg)).toBe('#6b7280');
  });

  it.each(['inline', 'editorial', 'overlay', 'full-page'])('stilen %s målar bandet — bandet vinner över pappret', (style) => {
    expect(categoryHeaderTextBg({ categoryHeaderStyle: style, groupHeaderBg: '#181616', catalogBgColor: '#ffffff' })).toBe('#181616');
  });

  it.each(['rule', 'numbered', 'banner'])('stilen %s målar INTE bandet — texten mäts mot pappret', (style) => {
    const ds = { categoryHeaderStyle: style, groupHeaderBg: '#1a1a1a', groupHeaderColor: '#ffffff', catalogBgColor: '#ffffff' };
    const bg = categoryHeaderTextBg(ds);
    expect(bg).toBe('#ffffff');
    expect(ensureReadable(ds.groupHeaderColor, bg)).not.toBe('#ffffff');
  });

  it('underkapitlets rader målar aldrig bandet', () => {
    expect(categoryHeaderTextBg({ categoryHeaderStyle: 'inline', groupHeaderBg: '#1a1a1a', catalogBgColor: '#fafafa' }, true)).toBe('#fafafa');
  });

  it('utan känt papper antas vitt — aldrig "vad som helst"', () => {
    expect(categoryHeaderTextBg({ categoryHeaderStyle: 'rule' })).toBe('#ffffff');
  });
});
