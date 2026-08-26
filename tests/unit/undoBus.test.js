import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registerUndoImpl, takeUndoSnapshot, performUndo, performRedo } from '../../src/lib/undoBus.js';

// Katalogen hade TVÅ ångra-historiker som inte visste om varandra: hooken
// (som verktygsradens knapp läser) och en stack inne i useCatalogPageStore
// (som ~20 anropsställen skrev till men bara sidredigerarens Cmd+Z läste, och
// som saknade documentStyles). Symptomet Cowork mätte: dra ett fält eller dölj
// ett → Ångra grå, Cmd+Z gör ingenting.
//
// Bussen är sömmen som gör dem till en. Tre regler måste hålla, annars är
// felet tillbaka i en ny form.

describe('undo-bussen', () => {
  beforeEach(() => { registerUndoImpl(null); });

  it('utan katalog på skärmen är varje anrop en tyst no-op', () => {
    // PDF-renderaren och testerna kör i just det läget. Ett kast här hade
    // fällt handlingen som bokfördes, inte bara bokföringen.
    expect(() => { takeUndoSnapshot(); performUndo(); performRedo(); }).not.toThrow();
  });

  it('delegerar till den registrerade historiken', () => {
    const impl = { snapshot: vi.fn(), undo: vi.fn(), redo: vi.fn() };
    registerUndoImpl(impl);
    takeUndoSnapshot(); performUndo(); performRedo();
    expect(impl.snapshot).toHaveBeenCalledOnce();
    expect(impl.undo).toHaveBeenCalledOnce();
    expect(impl.redo).toHaveBeenCalledOnce();
  });

  it('avregistrering kopplar loss — en avmonterad sida får inte ta emot mer', () => {
    const impl = { snapshot: vi.fn() };
    const off = registerUndoImpl(impl);
    off();
    takeUndoSnapshot();
    expect(impl.snapshot).not.toHaveBeenCalled();
  });

  it('en SENARE registrering vinner, och den gamlas avregistrerare får inte råka nolla den', () => {
    // React monterar om: den nya effekten registrerar innan den gamlas cleanup
    // hinner köra. Utan identitetskollen hade cleanupen tystat den nya sidan —
    // och då är Ångra grå igen, av ett helt nytt skäl.
    const oldImpl = { snapshot: vi.fn() };
    const offOld = registerUndoImpl(oldImpl);
    const newImpl = { snapshot: vi.fn() };
    registerUndoImpl(newImpl);
    offOld();
    takeUndoSnapshot();
    expect(newImpl.snapshot).toHaveBeenCalledOnce();
    expect(oldImpl.snapshot).not.toHaveBeenCalled();
  });

  it('ett fel i historiken fäller aldrig handlingen som bokförs', () => {
    registerUndoImpl({ snapshot: () => { throw new Error('trasig'); } });
    expect(() => takeUndoSnapshot()).not.toThrow();
  });
});
