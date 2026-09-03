import { describe, it, expect } from 'vitest';
import { pruneCardNoise } from '../../src/utils/cardColumns';

// Mätt på goatlane.com 2026-09-03 (riktig Shopify-butik). Varje produktkort:
//     Tour Edition Navy
//     20069,125-36 · 195 USD      ← rå artikelkod + ett andra pris
//     156 USD
// Artikelnumret som mest framträdande sekundärtext, och två priser utan
// förklaring. Det läser inte som en rea utan som en bugg.

const H = (name, type = 'text') => ({ name, type });
const GOATLANE = [
  H('SKU'), H('Produktnamn'), H('Beskrivning'), H('Varumärke'),
  H('Pris', 'price'), H('Bild', 'image-library'), H('Ordinarie pris', 'price'),
];
const idx = (headers) => headers.map((_, i) => i);
const names = (headers, out) => out.map((i) => headers[i].name);

describe('kortet visar varken interna koder eller två priser', () => {
  it('släpper artikelnumret i LOOKBOOK-läget när ett riktigt namn finns', () => {
    const out = pruneCardNoise(GOATLANE, idx(GOATLANE), { minimal: true });
    expect(names(GOATLANE, out)).not.toContain('SKU');
    expect(names(GOATLANE, out)).toContain('Produktnamn');
  });

  it('BEHÅLLER artikelnumret i den täta katalogen — grossisten beställer på det', () => {
    // Att tysta artikelnumret överallt vore att laga en fulhet genom att ta
    // bort en funktion. `minimal` ÄR lookbooken; `normal` är beställningsbordet.
    const out = pruneCardNoise(GOATLANE, idx(GOATLANE), { minimal: false });
    expect(names(GOATLANE, out)).toContain('SKU');
  });

  it('visar ETT pris — compare-at auto-visas inte', () => {
    const out = pruneCardNoise(GOATLANE, idx(GOATLANE));
    const priser = names(GOATLANE, out).filter((n) => /pris/i.test(n));
    expect(priser).toEqual(['Pris']);
  });

  it('BEHÅLLER artikelnumret när det inte finns något namn — då är det identiteten', () => {
    // Utan den här gränsen hade kort utan namnkolumn blivit helt anonyma.
    const h = [H('SKU'), H('Pris', 'price')];
    expect(names(h, pruneCardNoise(h, idx(h), { minimal: true }))).toEqual(['SKU', 'Pris']);
  });

  it('första prisspalten vinner — ordningen är handlarens egen tabellordning', () => {
    const h = [H('Produktnamn'), H('Ordinarie pris', 'price'), H('Pris', 'price')];
    expect(names(h, pruneCardNoise(h, idx(h)))).toEqual(['Produktnamn', 'Ordinarie pris']);
  });

  it('rör inte något annat — beskrivning, varumärke och bild står kvar', () => {
    const out = names(GOATLANE, pruneCardNoise(GOATLANE, idx(GOATLANE), { minimal: true }));
    expect(out).toEqual(['Produktnamn', 'Beskrivning', 'Varumärke', 'Pris', 'Bild']);
  });

  it('tål tomt och trasigt utan att kasta', () => {
    expect(pruneCardNoise()).toEqual([]);
    expect(pruneCardNoise([], [])).toEqual([]);
    expect(pruneCardNoise(GOATLANE, [99])).toEqual([]);
  });
});
