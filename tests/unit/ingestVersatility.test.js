// Kort `ingest-versatility-findings-2026-11-06`: buggarna 1, 7 och 8.
import { describe, it, expect, beforeEach } from 'vitest';
import { plausibleBrandName, pickBrandName } from '../../src/lib/brandNameGuess';
import { seedBrandName } from '../../src/lib/afterImport';
import { brandNameForImport } from '../../src/lib/applyStoreImport';
import { coverContactGroups } from '../../src/lib/coverObjects';
import { SELECT_ALL_ON_FOCUS } from '../../src/lib/selectOnFocus';
import useProfileStore from '../../src/store/useProfileStore';

describe('bugg 1: importen döper aldrig varumärket till "1" eller en adress', () => {
  beforeEach(() => { useProfileStore.setState({ brandName: '' }); });

  it('siffror, skiljetecken och rena adresser duger inte som namn', () => {
    for (const bad of ['1', ' 42 ', '—', 'vaxbolin.se', 'www.vaxbolin.se', 'https://satila.com/se', 'mariannilsdotter.com']) {
      expect([bad, plausibleBrandName(bad)]).toEqual([bad, false]);
    }
    for (const ok of ['Goatlane', 'Växbo Lin', 'L:a Bruket', 'Björk & Berries', '&Tradition', 'No. 1 Studio']) {
      expect([ok, plausibleBrandName(ok)]).toEqual([ok, true]);
    }
  });

  it('nästa källa tas när den första är skräp (Centra-vendorn "1" → sajtens namn)', () => {
    expect(pickBrandName('1', 'Maria Nilsdotter')).toBe('Maria Nilsdotter');
    expect(pickBrandName('vaxbolin.se', '')).toBe('');
    expect(pickBrandName('', '  Sätila ')).toBe('Sätila');
  });

  it('seedBrandName skriver inte "1" på en tom ruta', () => {
    expect(seedBrandName('1')).toBe(false);
    expect(useProfileStore.getState().brandName).toBe('');
    expect(seedBrandName('Maria Nilsdotter')).toBe(true);
    expect(useProfileStore.getState().brandName).toBe('Maria Nilsdotter');
  });

  it('det nya utrymmet heter inte "1" när märkesfältet bara är en siffra', () => {
    const headers = [{ name: 'Brand' }];
    const rows = [{ cells: ['1'] }, { cells: ['1'] }];
    expect(brandNameForImport({ shopName: '', host: 'www.marianilsdotter.com', rows }, headers)).toBe('marianilsdotter.com');
  });
});

describe('bugg 7: adressfältet markerar hela adressen vid fokus', () => {
  it('fokus markerar allt, och klicket som gav fokus tar inte bort markeringen', () => {
    // Ingen DOM i sviten: ett fält med samma yta som <input> (select + dataset).
    const el = { value: 'satila.se', dataset: {}, selectionStart: 9, selectionEnd: 9, select() { this.selectionStart = 0; this.selectionEnd = this.value.length; } };
    SELECT_ALL_ON_FOCUS.onFocus({ currentTarget: el });
    expect([el.selectionStart, el.selectionEnd]).toEqual([0, 'satila.se'.length]);
    let prevented = false;
    SELECT_ALL_ON_FOCUS.onMouseUp({ currentTarget: el, preventDefault: () => { prevented = true; } });
    expect(prevented).toBe(true);
    // Nästa klick placerar markören som vanligt.
    prevented = false;
    SELECT_ALL_ON_FOCUS.onMouseUp({ currentTarget: el, preventDefault: () => { prevented = true; } });
    expect(prevented).toBe(false);
  });
});

describe('bugg 8: samma @handtag på flera kanaler skrivs en gång', () => {
  it('IG, FB, TikTok och Pinterest med samma handtag blir en rad med fyra ikoner', () => {
    const handle = 'https://www.instagram.com/goatlane';
    const { socials } = coverContactGroups(
      { websiteUrl: true, instagram: true, facebook: true, tiktok: true, pinterest: true },
      { websiteUrl: 'https://goatlane.com', instagram: handle, facebook: 'https://facebook.com/goatlane', tiktok: 'https://www.tiktok.com/@goatlane', pinterest: '@GoatLane' },
    );
    expect(socials.map((s) => s.display)).toEqual(['goatlane.com', '@goatlane']);
    expect(socials[1]).toMatchObject({ source: 'instagram', also: ['facebook', 'tiktok', 'pinterest'] });
  });

  it('olika handtag står kvar var för sig', () => {
    const { socials } = coverContactGroups(
      { instagram: true, facebook: true },
      { instagram: '@goatlanegolfers', facebook: 'facebook.com/goatlane' },
    );
    expect(socials.map((s) => s.display)).toEqual(['@goatlanegolfers', '@goatlane']);
    expect(socials.every((s) => !s.also)).toBe(true);
  });
});
