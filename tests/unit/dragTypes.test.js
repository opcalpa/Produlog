// Vem äger ett pågående drag? (kort `field-drag-arms-ingest`)
//
// Regressionen som gav upphov till testet: tolknings-overlayen räknade
// `text/plain` som nyttolast, och `useFieldDrag` sätter text/plain för att
// Firefox kräver en textnyttolast för att alls starta ett drag. Följden var att
// ett försök att FLYTTA ett fält i katalogen tände "släpp för att tolka"-läget,
// och ett släpp som missade fältet gav ett import-fel.

import { describe, it, expect } from 'vitest';
import { isIngestableDrag, INTERNAL_DRAG_TYPE, CATALOG_ASSET_TYPE } from '../../src/lib/dragTypes';

const dt = (...types) => ({ types });

describe('isIngestableDrag', () => {
  it('säger JA till det som faktiskt går att tolka', () => {
    expect(isIngestableDrag(dt('Files'))).toBe(true);
    expect(isIngestableDrag(dt('text/uri-list', 'text/plain'))).toBe(true);
    expect(isIngestableDrag(dt('text/plain'))).toBe(true);
  });

  // 🔑 Kärnan: ett internt drag sätter OCKSÅ text/plain. Märket måste vinna.
  it('säger NEJ till ett internt fältdrag, trots text/plain', () => {
    expect(isIngestableDrag(dt(INTERNAL_DRAG_TYPE, 'text/plain'))).toBe(false);
  });

  it('säger NEJ oavsett ordning på typerna', () => {
    expect(isIngestableDrag(dt('text/plain', INTERNAL_DRAG_TYPE))).toBe(false);
  });

  it('säger NEJ även om ett internt drag bär filer', () => {
    // Skulle ett internt drag någon gång råka bära Files ska märket ändå vinna
    // — annars är regeln inte en regel utan en slump.
    expect(isIngestableDrag(dt(INTERNAL_DRAG_TYPE, 'Files'))).toBe(false);
  });

  it('lämnar bildbibliotekets eget drag ifred', () => {
    expect(isIngestableDrag(dt(CATALOG_ASSET_TYPE))).toBe(false);
    expect(isIngestableDrag(dt(CATALOG_ASSET_TYPE, 'text/plain'))).toBe(false);
  });

  it('säger NEJ till drag utan typer alls', () => {
    expect(isIngestableDrag(dt())).toBe(false);
    expect(isIngestableDrag({})).toBe(false);
    expect(isIngestableDrag(null)).toBe(false);
    expect(isIngestableDrag(undefined)).toBe(false);
  });

  it('säger NEJ till typer vi inte kan göra något av', () => {
    expect(isIngestableDrag(dt('text/html'))).toBe(false);
    expect(isIngestableDrag(dt('application/json'))).toBe(false);
  });
});
