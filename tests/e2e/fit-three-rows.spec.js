import { test, expect } from './fixtures';

// Kort `fit-three-rows` (Calle 2026-11-05, Björk-sidan): "minsta förminskning som
// hade tillåtet iallafall 3 produktrader hade varit bra … så länge det inte blir
// för litet". Bevisas i den RIKTIGA redigeraren: pagineringen mäter, dirigenten
// tar ett steg i taget via Design-spakarna, och stannar vid tre rader.

const CARD = '[data-page] [data-role="productCard"]';

async function openDemoCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

const setStyle = (page, patch) => page.evaluate(async (p) => {
  const { default: store } = await import('/src/store/useCatalogPageStore.js');
  store.getState().setDocumentStyle(p);
}, patch);
const styles = (page) => page.evaluate(async () => {
  const { default: store } = await import('/src/store/useCatalogPageStore.js');
  const d = store.getState().documentStyles;
  return { fit: d.fitRows, ratio: d.productImageRatio, perRow: d.cardsPerRow, step: d.fitRowsStep };
});
const rows = (page) => page.evaluate(() => window.__produlogRows?.rowsPerPage ?? null);

// Mätt på Maja-demot (kort med mycket text, ~115 px under bilden), kort-layout:
//   2:3@3 → 2 rader · 3:4@3 → 2 · 1:1@3 → 2 · 3:4@4 → 2 · 1:1@4 → 3 · 4:3@4 → 4
const START = (ratio, perRow) => ({
  layout: 'cards', cardsPerRow: perRow, productImageRatio: ratio, grouping: undefined,
  chapterStyles: undefined, featuredMode: 'none', fitRows: undefined, fitRowsFrom: undefined, fitRowsStep: undefined,
});

test('två rader per sida: minsta steg som ger tre, och sedan står det still', async ({ page }) => {
  await openDemoCatalog(page);
  // 2:3 med 4 per rad: 3:4@4 (89 %) räcker inte, 1:1@4 (67 %) ger tre rader.
  await setStyle(page, START('2:3', 4));
  await expect.poll(() => rows(page), { timeout: 30_000 }).toBe(2);

  await setStyle(page, { fitRows: 'pending' });
  await expect.poll(async () => (await styles(page)).fit, { timeout: 30_000 }).toBe('done');
  const after = await styles(page);
  expect(after).toMatchObject({ ratio: '1:1', perRow: 4, step: 1 });
  expect(await rows(page)).toBeGreaterThanOrEqual(3);
  // Står still: ingen ny skrivning efter klart.
  await page.waitForTimeout(1500);
  expect(await styles(page)).toEqual(after);
});

test('aldrig för litet: når inget steg tre rader inom golvet står mallens layout kvar', async ({ page }) => {
  await openDemoCatalog(page);
  // 2:3 med 3 per rad: tre rader kräver 1:1@4 = 50 % av mallens bildhöjd, under golvet.
  await setStyle(page, START('2:3', 3));
  await expect.poll(() => rows(page), { timeout: 30_000 }).toBe(2);
  await setStyle(page, { fitRows: 'pending' });
  await expect.poll(async () => (await styles(page)).fit, { timeout: 30_000 }).toBe('done');
  expect(await styles(page)).toMatchObject({ ratio: '2:3', perRow: 3, step: -1 });
});

test('tre rader redan: ingenting ändras', async ({ page }) => {
  await openDemoCatalog(page);
  await setStyle(page, {
    layout: 'grid', cardsPerRow: 4, productImageRatio: '1:1', grouping: undefined,
    chapterStyles: undefined, fitRows: undefined, fitRowsFrom: undefined, fitRowsStep: undefined,
  });
  await expect.poll(() => rows(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  await setStyle(page, { fitRows: 'pending' });
  await expect.poll(async () => (await styles(page)).fit, { timeout: 30_000 }).toBe('done');
  expect(await styles(page)).toMatchObject({ ratio: '1:1', perRow: 4 });
});

test('överskriven mitt i: en äldre kopia av stilarna fäller inte regeln (prodprov Björk)', async ({ page }) => {
  await openDemoCatalog(page);
  await setStyle(page, START('2:3', 4));
  await expect.poll(() => rows(page), { timeout: 30_000 }).toBe(2);
  // Som när redigeraren laddar den sparade katalogen efter GENERERA: dirigentens
  // första steg skrivs över med kopian från före steget, innan sidorna mätts om.
  await page.evaluate(async () => {
    const { default: store } = await import('/src/store/useCatalogPageStore.js');
    let done = false;
    const unsub = store.subscribe((s) => {
      if (done || s.documentStyles.fitRowsStep !== 0) return;
      done = true;
      unsub();
      store.getState().setDocumentStyle({ productImageRatio: '2:3', cardsPerRow: 4, fitRowsStep: undefined, fitRowsFrom: undefined, fitRows: 'pending' });
    });
    store.getState().setDocumentStyle({ fitRows: 'pending' });
  });
  await expect.poll(async () => (await styles(page)).fit, { timeout: 30_000 }).toBe('done');
  expect(await styles(page)).toMatchObject({ ratio: '1:1', perRow: 4 });
});
