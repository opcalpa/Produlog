import { describe, it, expect } from 'vitest';
import {
  makeSource, filterBySources, applySource, claimForUser, forgetSource, originOf, USER,
} from '../../src/lib/brandSources';

// Källboken (`ingest-source-provenance`). De tre reglerna är hela poängen:
// användaren vinner alltid, en källa gör bara anspråk på det den faktiskt gav,
// och ett tomt värde får aldrig radera ett satt.

const src = (kind, ref, at) => makeSource({ kind, ref, at });

describe('brandSources — vem som äger ett fält', () => {
  it('regel 1: ett fält användaren rättat skrivs inte över', () => {
    const state = claimForUser({}, 'accent');
    const { allowed, blocked } = filterBySources(
      { accent: '#c22a1e', paper: '#f2ede4' },
      state.brandFieldSources,
    );
    expect(blocked).toEqual(['accent']);
    expect(allowed).toEqual({ paper: '#f2ede4' });
  });

  it('regel 2: en källa gör bara anspråk på de fält den gav', () => {
    // Mappen gav färger men ingen logga → loggan förblir sajtens.
    let state = applySource({}, src('url', 'tekla.com', 1), ['accent', 'logo']);
    state = applySource(state, src('folder', '/Produkter', 2), ['accent', 'paper']);

    expect(originOf('logo', state).kind).toBe('url');
    expect(originOf('accent', state).kind).toBe('folder');
    expect(originOf('paper', state).kind).toBe('folder');
    expect(state.brandSources).toHaveLength(2);
  });

  it('regel 3: ett tomt värde skriver aldrig över', () => {
    const { allowed, blocked } = filterBySources({ accent: '', paper: '   ', logo: null }, {});
    expect(allowed).toEqual({});
    expect(blocked).toEqual([]); // tomt är inte "blockerat", det finns inte
  });

  it('okända fält kommer aldrig in i boken', () => {
    const state = applySource({}, src('url', 'x.com', 1), ['accent', 'favoritfärg']);
    expect(Object.keys(state.brandFieldSources)).toEqual(['accent']);
  });

  it('att ta bort en källa gör dess fält herrelösa, inte nollställda', () => {
    let state = applySource({}, src('url', 'tekla.com', 1), ['accent', 'logo']);
    const id = state.brandSources[0].id;
    state = forgetSource(state, id);

    expect(state.brandSources).toHaveLength(0);
    expect(originOf('accent', state)).toBeNull();
    // Herrelöst = nästa import får skriva det igen.
    const { allowed } = filterBySources({ accent: '#000' }, state.brandFieldSources);
    expect(allowed.accent).toBe('#000');
  });

  it('användarens lås överlever att källan tas bort', () => {
    let state = applySource({}, src('url', 'tekla.com', 1), ['accent']);
    state = { ...state, ...claimForUser(state, 'accent') };
    state = { ...state, ...forgetSource(state, state.brandSources[0].id) };
    expect(state.brandFieldSources.accent).toBe(USER);
  });

  it('samma källa två gånger blir en post, inte två', () => {
    const s = src('url', 'tekla.com', 5);
    let state = applySource({}, s, ['accent']);
    state = applySource(state, s, ['accent', 'paper']);
    expect(state.brandSources).toHaveLength(1);
    expect(state.brandSources[0].gave).toEqual(['accent', 'paper']);
  });
});
