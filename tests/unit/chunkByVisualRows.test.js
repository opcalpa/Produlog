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

describe('keep-with-next när rubriken är för hög', () => {
  it('en kapitelrubrik som inte ryms MED sin första produkt får egen sida', () => {
    // Mätt i prod 2026-08-26: editorial-rubrik 589 px + kort 555 px = 1144
    // mot 1067 användbara. Gamla koden bar rubriken framåt i evighet och
    // packade dem ihop ändå → korten stack ut 107 px utanför papperet.
    const items = [
      item(0, 100, P('a')), item(0, 100, P('b')),
      item(110, 589, H('kapitel')),
      item(710, 555, P('c')), item(710, 555, P('d')),
      item(1280, 555, P('e')),
    ];
    const { chunks } = chunkByVisualRows(items, 1067);
    const ids = chunks.map((c) => c.map((r) => r.id));
    // Rubriken står ensam — den delar aldrig sida med en produktrad den
    // omöjligt kan rymmas med.
    const headerPage = ids.find((p) => p.includes('kapitel'));
    expect(headerPage).toEqual(['kapitel']);
  });

  it('rubrik som RYMS med sin produkt följer fortfarande med (oförändrat)', () => {
    const items = [
      item(0, 900, P('a')),
      item(910, 40, H('kapitel')),
      item(960, 100, P('b')),
    ];
    const { chunks } = chunkByVisualRows(items, 1000);
    expect(chunks[1].map((r) => r.id)).toEqual(['kapitel', 'b']);
  });

  it('ingen sida får innehåll som överskrider höjden', () => {
    const items = [
      item(0, 100, P('a')),
      item(110, 589, H('k1')),
      item(710, 555, P('b')),
      item(1280, 555, P('c')),
    ];
    const { chunks } = chunkByVisualRows(items, 1067);
    // Rekonstruera varje sidas höjd ur items och kontrollera att den ryms.
    const byId = new Map(items.map((it) => [it.row.id, it]));
    for (const page of chunks) {
      const geo = page.map((r) => byId.get(r.id));
      const h = Math.max(...geo.map((g) => g.bottom)) - Math.min(...geo.map((g) => g.top));
      expect(h).toBeLessThanOrEqual(1067);
    }
  });
});
