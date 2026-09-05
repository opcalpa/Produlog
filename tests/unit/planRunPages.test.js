import { describe, it, expect } from 'vitest';
import { planRunPages } from '../../src/lib/chunkByVisualRows';

// 🔑 VARFÖR DET HÄR TESTET FINNS
//
// Calle 2026-09-05, goatlane: innehållsförteckningen listade fem kapitel med
// SAMMA sidnummer, och katalogen visade bara sneakers. Roten låg i
// kapitel-pagineringens `if (!items) return;` — den lämnade `measuring` sant
// för alltid utan att schemalägga någon ny mätning, så `pages` behöll sitt
// startvärde: HELA sortimentet på EN sida. Sidan renderade de sex kort som fick
// plats och klippte resten. 18 av 24 produkter försvann utan ett ord.
//
// Regeln testet bär: en körning som inte gick att mäta ska bidra med sina rader
// ändå, flaggad oversized. Att tappa en sidbrytning är ett formfel; att tappa
// arton produkter är ett datafel, och det är alltid värre.

const row = (n) => ({ id: `r${n}`, cells: [`p${n}`] });

/** Fyra rader à 100 px i en enda spalt. */
function itemsFor(rows, h = 100) {
  return rows.map((r, i) => ({ top: i * h, bottom: i * h + h, row: r }));
}

describe('planRunPages', () => {
  it('bryter en mätt körning som vanligt', () => {
    const rows = [row(1), row(2), row(3), row(4)];
    const runs = [{ rows }];
    const plan = planRunPages(runs, [itemsFor(rows)], 250); // 2 rader per sida

    expect(plan.unmeasured).toEqual([]);
    expect(plan.pages).toHaveLength(2);
    expect(plan.pages.flat()).toHaveLength(4); // ingen rad tappad
    expect(plan.pageRuns).toEqual([0, 0]);
  });

  it('en OMÄTBAR körning tappar inte sina rader — den blir en oversized sida', () => {
    const rows = [row(1), row(2), row(3), row(4)];
    const plan = planRunPages([{ rows }], [null], 250);

    expect(plan.unmeasured).toEqual([0]);
    expect(plan.pages).toHaveLength(1);
    expect(plan.pages[0]).toHaveLength(4);        // ← hela poängen med kortet
    expect(plan.oversized).toEqual([true]);       // syns, klipps inte tyst
  });

  it('en omätbar körning stoppar inte de andra — det var buggen', () => {
    const a = [row(1), row(2), row(3), row(4)];
    const b = [row(5), row(6)];
    const c = [row(7), row(8), row(9), row(10)];
    // Mitten gick inte att mäta. Förut avbröts HELA utläggningen mitt i loopen,
    // så varken a:s brytning eller c:s rader nådde fram.
    const plan = planRunPages(
      [{ rows: a }, { rows: b }, { rows: c }],
      [itemsFor(a), null, itemsFor(c)],
      250,
    );

    expect(plan.unmeasured).toEqual([1]);
    // Varenda rad finns kvar, oavsett hur brytningen gick.
    expect(plan.pages.flat()).toHaveLength(10);
    // Och varje sida vet vilken körnings stil den ska renderas med.
    expect(plan.pageRuns).toEqual([0, 0, 1, 2, 2]);
  });

  it('tomma körningar hoppas över utan att lämna en tom sida', () => {
    const rows = [row(1), row(2)];
    const plan = planRunPages([{ rows: [] }, { rows }], [null, itemsFor(rows)], 250);
    expect(plan.pages).toHaveLength(1);
    expect(plan.pages[0]).toHaveLength(2);
    expect(plan.unmeasured).toEqual([]); // en TOM körning är inte en omätbar
  });

  it('tål att anropas utan körningar alls', () => {
    expect(planRunPages([], [], 250)).toEqual({ pages: [], oversized: [], pageRuns: [], unmeasured: [] });
    expect(planRunPages(null, null, 250).pages).toEqual([]);
  });
});
