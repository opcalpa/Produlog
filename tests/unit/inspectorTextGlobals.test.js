// Skiftläge, spärr och opacitet i textinspektorns "Alla …"-scope
// (kortet `tpl-name-transform-control`).
//
// Sex mallar skrev produktnamnen i VERSALER och ingen kontroll kunde ta tillbaka
// dem. Testet vaktar tre saker som lätt glider isär: att kontrollerna bara
// erbjuds på roller vars renderare LÄSER nyckeln, att panelen läser tillbaka
// mallens värde (annars visar reglaget noll medan sidan visar något annat), och
// att skrivningen klämmer till kontrollens eget intervall.

import { describe, it, expect } from 'vitest';
import {
  supportedFields,
  effectiveControls,
  globalPatch,
  SPACING_RANGE,
  OPACITY_RANGE,
  TEXT_TRANSFORMS,
} from '../../src/lib/inspectorTextStyle';
import { nameStyle, descStyle } from '../../src/components/catalog/roleTypography';

describe('textinspektorns nya globala fält', () => {
  describe('erbjuds bara där renderaren läser nyckeln', () => {
    it('produktnamnet har skiftläge OCH spärr', () => {
      const f = supportedFields('productName', 'global');
      expect(f).toContain('transform');
      expect(f).toContain('spacing');
      expect(f).not.toContain('opacity');
    });

    it('priset har spärr men INGET skiftläge — priceStyle har ingen textTransform', () => {
      const f = supportedFields('productPrice', 'global');
      expect(f).toContain('spacing');
      expect(f).not.toContain('transform');
    });

    it('beskrivningen har opacitet men varken skiftläge eller spärr', () => {
      const f = supportedFields('productDesc', 'global');
      expect(f).toContain('opacity');
      expect(f).toContain('italic');
      expect(f).not.toContain('transform');
      expect(f).not.toContain('spacing');
    });

    it('en sidroll får inget av dem', () => {
      const f = supportedFields('pageTitle', 'global');
      expect(f).not.toContain('transform');
      expect(f).not.toContain('spacing');
      expect(f).not.toContain('opacity');
    });

    it('override-scopet är orört — px-spärren där är en annan sak', () => {
      const f = supportedFields('productName', 'override');
      expect(f).toContain('letterSpacing');
      expect(f).not.toContain('transform');
      expect(f).not.toContain('spacing');
    });
  });

  describe('panelen visar mallens läge, inte noll', () => {
    it('läser tillbaka versaler och spärr ur documentStyles', () => {
      const ds = { productNameTransform: 'uppercase', productNameSpacing: 16 };
      const eff = effectiveControls('productName', 'global', ds);
      expect(eff.transform).toBe('uppercase');
      expect(eff.spacing).toBe(16);
    });

    it('utan nycklar står skiftläget på "som skrivet"', () => {
      const eff = effectiveControls('productName', 'global', {});
      expect(eff.transform).toBe('none');
      expect(eff.spacing).toBe(0);
    });

    it('opaciteten defaultar till 80 — samma fallback som descStyle renderar', () => {
      expect(effectiveControls('productDesc', 'global', {}).opacity).toBe(80);
      expect(descStyle({}).opacity).toBe(0.8);
      expect(effectiveControls('productDesc', 'global', { descOpacity: 65 }).opacity).toBe(65);
    });

    it('fälten finns även i override-scopet så inget läser undefined', () => {
      const eff = effectiveControls('productName', 'override', { productNameSpacing: 4 }, { color: '#fff' });
      expect(eff.spacing).toBe(4);
      expect(eff.color).toBe('#fff');
    });
  });

  describe('skrivningen', () => {
    it('skiftläget skriver rollens egen nyckel', () => {
      expect(globalPatch('productName', 'transform', 'uppercase')).toEqual({ productNameTransform: 'uppercase' });
    });

    it('"none" skrivs UT — det är så versalerna tas bort igen', () => {
      expect(globalPatch('productName', 'transform', 'none')).toEqual({ productNameTransform: 'none' });
      // och renderaren måste tolka det som ingen omskrivning
      expect(nameStyle({ productNameTransform: 'none' }).textTransform).toBeUndefined();
      expect(nameStyle({ productNameTransform: 'uppercase' }).textTransform).toBe('uppercase');
    });

    it('ett skiftläge utanför listan avvisas i stället för att skrivas', () => {
      expect(globalPatch('productName', 'transform', 'lowercase')).toBeNull();
      expect(TEXT_TRANSFORMS).not.toContain('lowercase');
    });

    it('priset har ingen transform-nyckel → ingen patch', () => {
      expect(globalPatch('productPrice', 'transform', 'uppercase')).toBeNull();
    });

    it('spärren skriver rätt nyckel per roll och klämmer till intervallet', () => {
      expect(globalPatch('productName', 'spacing', 6)).toEqual({ productNameSpacing: 6 });
      expect(globalPatch('productPrice', 'spacing', 3)).toEqual({ priceLetterSpacing: 3 });
      expect(globalPatch('productName', 'spacing', 99)).toEqual({ productNameSpacing: SPACING_RANGE.max });
      expect(globalPatch('productName', 'spacing', -5)).toEqual({ productNameSpacing: SPACING_RANGE.min });
    });

    it('opaciteten klämmer till 30–100', () => {
      expect(globalPatch('productDesc', 'opacity', 65)).toEqual({ descOpacity: 65 });
      expect(globalPatch('productDesc', 'opacity', 0)).toEqual({ descOpacity: OPACITY_RANGE.min });
      expect(globalPatch('productDesc', 'opacity', 400)).toEqual({ descOpacity: OPACITY_RANGE.max });
    });

    it('roller utan nyckeln får ingen patch — panelen kan aldrig skriva en no-op', () => {
      expect(globalPatch('productName', 'opacity', 50)).toBeNull();
      expect(globalPatch('pageTitle', 'spacing', 4)).toBeNull();
    });

    // Spärren är em/100 globalt och px per element. Konverteras de tyst in i
    // varandra får användaren ett annat värde än hon satte.
    it('spärren skriver ETT heltal, inte en px-sträng', () => {
      const patch = globalPatch('productName', 'spacing', 4);
      expect(patch.productNameSpacing).toBe(4);
      expect(nameStyle({ productNameSpacing: 4 }).letterSpacing).toBe('0.04em');
    });
  });
});
