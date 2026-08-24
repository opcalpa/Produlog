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

  // FULL sida: inget kort får ha fått en startspalt.
  const fullPageShifted = await page.evaluate(() => {
    const pages = [...document.querySelectorAll('[data-page]')];
    const withCards = pages.filter((p) => p.querySelectorAll('[data-role="productCard"]').length > 0);
    const last = withCards[withCards.length - 1];
    return [...last.querySelectorAll('[data-role="productCard"]')]
      .filter((c) => getComputedStyle(c).gridColumnStart !== 'auto').length;
  });
  expect(fullPageShifted).toBe(0);

  // UNDERFULL sida: framkalla den och verifiera att första kortet flyttas.
  const shifted = await page.evaluate(async () => {
    const useTableStore = window.__produlogDev.useTableStore;
    const src = useTableStore.getState().rows.filter((r) => !r._groupHeader);
    const out = [];
    for (let i = 0; i < 10; i++) {
      const r = src[i % src.length];
      out.push({ ...r, id: `dup-${i}`, cells: [...r.cells] });
    }
    useTableStore.setState({ rows: out });
    await new Promise((res) => setTimeout(res, 6000));
    const pages = [...document.querySelectorAll('[data-page]')];
    const last = pages[pages.length - 1];
    const cards = [...last.querySelectorAll('[data-role="productCard"]')];
    return { count: cards.length, start: cards[0] ? getComputedStyle(cards[0]).gridColumnStart : null };
  });
  expect(shifted.count).toBe(1);
  expect(shifted.start).toBe('2');   // 1 kort av 3 spalter → mittspalten
});
