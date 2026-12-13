import { describe, it, expect, beforeEach } from 'vitest';
import { coverTransform, logoToneFilter } from '../../src/lib/coverObjects';
import useCatalogPageStore from '../../src/store/useCatalogPageStore';

// Calle 2026-12-03, Studio Argile: loggan som drogs över bildhalvan hamnade
// BAKOM bilden, och en mörk logga på ett ljust foto gick inte att göra ljus.

describe('coverTransform: ett flyttat objekt ligger ovanpå sidans bilder', () => {
  it('orört objekt får ingen stil alls', () => {
    expect(coverTransform(undefined)).toBe(null);
    expect(coverTransform({ dx: 0, dy: 0 })).toBe(null);
  });
  it('flyttat objekt får z-index över bilden', () => {
    expect(coverTransform({ dx: 40 })).toEqual({ transform: 'translate(40px, 0px)', position: 'relative', zIndex: 2 });
  });
});

describe('logoToneFilter: hon väljer loggans färg själv', () => {
  const tmpl = 'brightness(0) invert(1)';
  it('utan val gäller mallens filter', () => {
    expect(logoToneFilter(undefined, tmpl)).toBe(tmpl);
    expect(logoToneFilter({}, undefined)).toBe(undefined);
  });
  it('ljus och mörk slår mallen', () => {
    expect(logoToneFilter({ logoTone: 'light' }, undefined)).toBe('brightness(0) invert(1)');
    expect(logoToneFilter({ logoTone: 'dark' }, tmpl)).toBe('brightness(0)');
  });
  it('egna färger stänger av mallens vita filter även på mörkt omslag', () => {
    expect(logoToneFilter({ logoTone: 'original' }, tmpl)).toBe('none');
  });
});

describe('setOverride behåller utbytt logga och text', () => {
  beforeEach(() => useCatalogPageStore.setState({ overrides: {} }));

  it('att flytta en utbytt logga tappar inte loggan', () => {
    const s = useCatalogPageStore.getState();
    s.setImageOverride('front-logo', 'pageLogo', 'data:egen-logga');
    useCatalogPageStore.getState().setOverride('front-logo', 'pageLogo', { dx: 12, dy: 4 });
    useCatalogPageStore.getState().setOverride('front-logo', 'pageLogo', { logoTone: 'light' });
    const e = useCatalogPageStore.getState().overrides['front-logo'];
    expect(e.imgSrc).toBe('data:egen-logga');
    expect(e.overrides).toEqual({ dx: 12, dy: 4, logoTone: 'light' });
  });

  it('att nollställa stilen behåller posten när en utbytt logga finns', () => {
    useCatalogPageStore.getState().setImageOverride('front-logo', 'pageLogo', 'data:egen-logga');
    useCatalogPageStore.getState().setOverride('front-logo', 'pageLogo', { logoTone: 'dark' });
    useCatalogPageStore.getState().setOverride('front-logo', 'pageLogo', { logoTone: null });
    expect(useCatalogPageStore.getState().overrides['front-logo']).toEqual({ role: 'pageLogo', overrides: {}, imgSrc: 'data:egen-logga' });
  });

  it('en post utan stil och utan syskon försvinner som förut', () => {
    useCatalogPageStore.getState().setOverride('x', 'pageTitle', { dx: 3 });
    useCatalogPageStore.getState().setOverride('x', 'pageTitle', { dx: null });
    expect(useCatalogPageStore.getState().overrides.x).toBeUndefined();
  });

  it('en ändrad text följer med när texten flyttas', () => {
    useCatalogPageStore.getState().setTextOverride('t', 'pageTitle', 'Min rubrik');
    useCatalogPageStore.getState().setOverride('t', 'pageTitle', { dx: 5 });
    expect(useCatalogPageStore.getState().overrides.t.text).toBe('Min rubrik');
  });
});
