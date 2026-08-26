import { describe, it, expect } from 'vitest';
import { chunkByVisualRows } from '../../src/lib/chunkByVisualRows';

// Sidbrytningen, nu testbar med siffror i stället för DOM. Logiken är lyft
// ORDAGRANT ur useCardPagination — testerna beskriver därför det beteende som
// redan gällde, så en framtida ändring i kapitel-motorn inte kan flytta det
// tyst.

const item = (top, h, row) => ({ top, bottom: top + h, row });
const P = (id) => ({ id });
const H = (id) => ({ id, _groupHeader: true });

describe('chunkByVisualRows', () => {
  it('bryter före den rad som inte får plats', () => {
    const items = [
      item(0, 100, P('a')), item(0, 100, P('b')),
      item(110, 100, P('c')), item(110, 100, P('d')),
      item(220, 100, P('e')),
    ];
    const { chunks } = chunkByVisualRows(items, 215);
    expect(chunks.map((c) => c.map((r) => r.id))).toEqual([['a', 'b', 'c', 'd'], ['e']]);
  });

  it('delar aldrig en visuell rad — element med samma top följs åt', () => {
    const items = [item(0, 100, P('a')), item(0.5, 100, P('b')), item(0, 100, P('c'))];
    const { chunks } = chunkByVisualRows(items, 50); // rymmer inte ens en rad
    expect(chunks).toHaveLength(1);
    expect(chunks[0].map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });

  it('keep-with-next: en gruppheader följer med sina produkter', () => {
    const items = [
      item(0, 100, P('a')),
      item(110, 20, H('kapitel')),
      item(140, 100, P('b')),
    ];
    const { chunks } = chunkByVisualRows(items, 135);
    // Headern får inte bli ensam kvar sist på sida 1.
    expect(chunks[0].map((r) => r.id)).toEqual(['a']);
    expect(chunks[1].map((r) => r.id)).toEqual(['kapitel', 'b']);
  });

  it('flaggar en rad som är högre än hela sidan i stället för att kapa den', () => {
    const items = [item(0, 400, P('jätte')), item(410, 50, P('b'))];
    const { chunks, oversized } = chunkByVisualRows(items, 300);
    expect(oversized[0]).toBe(true);
    expect(chunks[0].map((r) => r.id)).toEqual(['jätte']);
  });

  it('tom indata ger inga sidor (inte en tom sida)', () => {
    expect(chunkByVisualRows([], 500)).toEqual({ chunks: [], oversized: [] });
    expect(chunkByVisualRows(null, 500).chunks).toEqual([]);
  });

  it('allt som får plats blir EN sida', () => {
    const items = [item(0, 100, P('a')), item(110, 100, P('b')), item(220, 100, P('c'))];
    const { chunks } = chunkByVisualRows(items, 1000);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toHaveLength(3);
  });

  it('första radens top är sidans nollpunkt — inte 0', () => {
    // Griden kan börja med marginal; brytningen mäts relativt första elementet.
    const items = [item(40, 100, P('a')), item(150, 100, P('b'))];
    const { chunks } = chunkByVisualRows(items, 215);
    expect(chunks).toHaveLength(1);
  });
});
