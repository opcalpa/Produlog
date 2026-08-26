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

// 🔑 Den breda spärren, tillagd 2026-08-26 efter Calles rapport från LIVE:
// sidan blurrades fortfarande mitt i ett katalogdrag. Orsaken var att han drog
// i TEXTEN, inte i greppet — webbläsaren startar då sitt EGET text-drag som
// bär text/plain och som ingen av våra handlers hann märka. Att märka de drag
// vi själva startar täcker bara de drag vi kommer på att märka; att fråga
// "började det här hos oss?" täcker alla.
describe('isIngestableDrag — drag som börjar inne i appen', () => {
  it('säger NEJ till ETT VARJE internt drag, oavsett nyttolast', () => {
    for (const types of [['text/plain'], ['text/uri-list'], ['Files'], ['text/plain', 'text/html']]) {
      expect(
        isIngestableDrag(dt(...types), { internalDragActive: true }),
        `internt drag med ${types.join('+')}`,
      ).toBe(false);
    }
  });

  it('täcker webbläsarens egna text-drag, som saknar vårt märke helt', () => {
    // Exakt formen på ett drag av markerad text i Chrome.
    const textDrag = dt('text/plain', 'text/html');
    expect(isIngestableDrag(textDrag), 'utan spärren ser det ut som en import').toBe(true);
    expect(isIngestableDrag(textDrag, { internalDragActive: true })).toBe(false);
  });

  it('släpper fortfarande igenom ett YTTRE släpp — spärren är av då', () => {
    // En fil från Finder föregås aldrig av ett dragstart i vårt dokument.
    expect(isIngestableDrag(dt('Files'), { internalDragActive: false })).toBe(true);
    expect(isIngestableDrag(dt('text/uri-list'), { internalDragActive: false })).toBe(true);
  });

  it('utelämnad flagga betyder yttre drag (bakåtkompatibelt default)', () => {
    expect(isIngestableDrag(dt('Files'))).toBe(true);
  });
});
