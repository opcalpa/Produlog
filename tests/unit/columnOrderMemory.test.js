import { describe, it, expect } from 'vitest';
import { rememberOrder, reinsertAt } from '../../src/lib/columnOrderMemory';

// Kortet `cowork-hidden-field-loses-position`, Coworks fynd 3, ordagrant:
// "Category låg på plats 4; dölj → bocka i igen → hamnar näst sist."

describe('reinsertAt — ett dolt fält kommer tillbaka på SIN plats', () => {
  const memory = [0, 1, 2, 3, 4, 5]; // visningsordningen innan något doldes

  it('🔑 Coworks fall: plats 4 döljs och kommer tillbaka på plats 4', () => {
    const selected = [0, 1, 2, 3, 4, 5];
    const hidden = selected.filter((c) => c !== 3);
    expect(hidden).toEqual([0, 1, 2, 4, 5]);
    // Före fixen: [...hidden, 3] → [0,1,2,4,5,3] — näst sist.
    expect(reinsertAt(memory, hidden, 3)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('lägger FÖRST när ingen föregående granne är kvar', () => {
    // 0 döljs och 1–2 döljs också; 0 hör fortfarande hemma före 3.
    expect(reinsertAt(memory, [3, 4], 0)).toEqual([0, 3, 4]);
  });

  it('hoppar över grannar som själva är dolda', () => {
    // 3 ska efter 1, eftersom 2 inte är vald.
    expect(reinsertAt(memory, [0, 1, 4], 3)).toEqual([0, 1, 3, 4]);
  });

  it('okänd kolumn hamnar sist — vi vet inget bättre', () => {
    expect(reinsertAt(memory, [0, 1], 99)).toEqual([0, 1, 99]);
    expect(reinsertAt([], [0, 1], 5)).toEqual([0, 1, 5]);
  });

  it('bockar man i något som redan är valt händer ingenting', () => {
    expect(reinsertAt(memory, [0, 1], 1)).toEqual([0, 1]);
  });

  it('muterar aldrig inlistan', () => {
    const sel = [0, 1];
    reinsertAt(memory, sel, 3);
    expect(sel).toEqual([0, 1]);
  });
});

describe('rememberOrder — minnet följer med när man drar om', () => {
  it('sparar den ordning som gäller nu', () => {
    expect(rememberOrder([0, 1, 2, 3], [0, 1, 2, 3])).toEqual([0, 1, 2, 3]);
    // Drar man 3 först ska minnet säga det.
    expect(rememberOrder([0, 1, 2, 3], [3, 0, 1, 2])).toEqual([3, 0, 1, 2]);
  });

  it('🔑 en DOLD kolumn glider inte bakåt när de synliga flyttas om', () => {
    // 2 är dold. Byt plats på 1 och 3 bland de synliga.
    const mem = rememberOrder([0, 1, 2, 3], [0, 3, 1]);
    // 2 ska fortfarande stå mellan sina gamla grannar, inte kastas sist.
    expect(mem.indexOf(2)).toBeLessThan(mem.indexOf(1));
    expect(mem).toContain(2);
    // Och den kommer tillbaka på rätt sida av 3.
    expect(reinsertAt(mem, [0, 3, 1], 2)).toEqual([0, 3, 2, 1]);
  });

  it('nya kolumner läggs sist och tål skräp', () => {
    expect(rememberOrder([0, 1], [0, 1, 7])).toEqual([0, 1, 7]);
    expect(rememberOrder(null, [1, 0])).toEqual([1, 0]);
    expect(rememberOrder([0, 1], null)).toEqual([0, 1]);
  });
});
