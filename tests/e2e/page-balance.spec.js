import { test, expect } from './fixtures';

// Sista sidan: ett ensamt kvarlöpar-kort uppe till vänster läser som att något
// gick sönder i sista steget — och det är det sista intrycket katalogen ger.
// Regeln flyttar bara STARTSPALTEN för sidans första kort. Pagineringsmotorn
// rörs inte (den är appens känsligaste del), och fulla sidor måste förbli
// exakt som de var — det är den halvan som lätt går sönder tyst.
test('underfull sista sida centreras, full sida rörs inte', async ({ page }) => {
  await page.goto('/__preview/catalog?seed=maja&template=warm-sand');
  await page.waitForFunction(() => window.__produlog_ready === true, null, { timeout: 60_000 });

  const math = await page.evaluate(async () => {
    const { orphanColumnStart } = await import('/src/lib/pageBalance.js');
    return {
      full: orphanColumnStart(3, 3),      // full rad → ingen förskjutning
      over: orphanColumnStart(9, 3),      // flera fulla rader → ingen
      one3: orphanColumnStart(1, 3),      // 1 av 3 → mittspalten
      two3: orphanColumnStart(2, 3),      // 2 av 3 → börja i spalt 1 (kan ej centreras jämnt)
      one4: orphanColumnStart(1, 4),      // 1 av 4 → spalt 2
      two4: orphanColumnStart(2, 4),      // 2 av 4 → spalt 2
      one2: orphanColumnStart(1, 2),      // 1 av 2 → spalt 1
      zero: orphanColumnStart(0, 3),      // tom sida → ingen
      guard: orphanColumnStart(1, 1),     // en-spaltslayout → ingen
    };
  });
  expect(math).toEqual({ full: 0, over: 0, one3: 2, two3: 1, one4: 2, two4: 2, one2: 1, zero: 0, guard: 0 });

  // 🔑 TVÅ ANTAGANDEN SOM FÖLL 2026-08-26, båda om FIXTUREN och inte om regeln:
  //
  // 1. "`gridColumnStart !== 'auto'` betyder att balansen flyttat kortet."
  //    Nej — ett HJÄLTEKORT (featuredMode) sätter `grid-column: span 2`, vilket
  //    beräknas till `"span 2"`. Testet räknade alltså hjälten som en
  //    förskjutning. En riktig förskjutning sätter ett TAL (pageBalance.js
  //    returnerar en 1-baserad spalt), så detektorn måste kräva siffror.
  // 2. "Sista sidan i den här fixturen är full" och "10 rader ger 1 kort på
  //    sista sidan." Båda är funktioner av KORTHÖJDEN. När färgnamnet flyttade
  //    under pricken växte korten 1 px — nog för att tippa vilka kort som
  //    hamnar sist. Testet föll på att appen gjorde rätt.
  //
  // Nu mäts sidorna först, och regeln prövas mot det som faktiskt renderades.
  const SNAP = `() => {
    const isShift = (v) => /^\\d+$/.test(v);   // tal = balans; "span 2" = hjälte
    return [...document.querySelectorAll('[data-page]')].map((p) => {
      const cards = [...p.querySelectorAll('[data-role="productCard"]')];
      if (!cards.length) return null;
      const grid = cards[0].parentElement;
      return {
        count: cards.length,
        cols: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
        shifted: cards.filter((c) => isShift(getComputedStyle(c).gridColumnStart)).length,
        firstStart: getComputedStyle(cards[0]).gridColumnStart,
      };
    }).filter(Boolean);
  }`;

  // FULL sida rörs inte.
  //
  // 🔑 Räkna INTE "kort % spalter === 0" för att avgöra om en sida är full: ett
  // hjältekort upptar två spalter, så en full rad kan vara 2 kort i 3 spalter
  // (mätt på warm-sand: [span 2, auto]). Den regel som faktiskt gäller står i
  // pageBalance.js — "bara underfulla sidor påverkas, vilket i praktiken bara är
  // den sista". Alltså: ingen sida FÖRE den sista får vara förskjuten. Det är
  // oberoende av korthöjd, hjältekort och spaltantal på en gång.
  const pages = await page.evaluate(`(${SNAP})()`);
  expect(pages.length, 'fixturen måste ge mer än en sida').toBeGreaterThan(1);
  for (const p of pages.slice(0, -1)) {
    expect(p.shifted, `sida med ${p.count} kort i ${p.cols} spalter ska vara orörd`).toBe(0);
  }

  // UNDERFULL sida: framkalla EXAKT ett ensamt kort sist. Hur många kort som
  // ryms per sida mäts först i stället för att gissas, så testet överlever varje
  // framtida ändring av korthöjden.
  const perPage = Math.max(...pages.map((p) => p.count));
  const cols = pages[0].cols;
  const shifted = await page.evaluate(async ({ n, snap }) => {
    const useTableStore = window.__produlogDev.useTableStore;
    const src = useTableStore.getState().rows.filter((r) => !r._groupHeader);
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = src[i % src.length];
      out.push({ ...r, id: `dup-${i}`, cells: [...r.cells] });
    }
    useTableStore.setState({ rows: out });
    await new Promise((res) => setTimeout(res, 6000));
    const snapped = eval(`(${snap})()`);
    return snapped[snapped.length - 1];
  }, { n: perPage + 1, snap: SNAP });

  expect(shifted.count, `${perPage} kort/sida + 1 ska ge ett ensamt kort sist`).toBe(1);
  // 1 kort av N spalter → mitten (samma tal som den rena funktionen ovan ger).
  expect(shifted.firstStart).toBe(String(Math.floor((cols - 1) / 2) + 1));
});
