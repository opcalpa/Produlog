import { test, expect } from './fixtures';

// Ett tillagt objekt ska hamna på den sida användaren arbetar på — även när det
// är en PRODUKTSIDA (kort `free-object-insert-placement`).
//
// Calle 2026-08-27: "Ifall jag adderar något … och har en produktsida markerad,
// så hamnar den på övre Collection page."
//
// Roten var större än symptomen: `handleInsertElement` letade bara bland
// `[data-special-page-id]` — ett attribut som BARA specialsidor bär. Produktsidor
// var osynliga för sökningen, så objektet landade alltid på närmaste specialsida
// (Collection), och produktsidor kunde inte bära fria objekt alls.
//
// Nu ankras objektet i en RAD (`row::<rowId>`, se src/lib/rowAnchorPages.js) —
// det enda som överlever en ompaginering, eftersom produktsidor är härledda och
// "sida 3" byter innehåll så fort något mäts om.
//
// Testerna pinnar de påståenden som gör förmågan sann:
//   1. objektet hamnar på den MARKERADE produktsidan, inte på Collection
//   2. sidantalet ändras inte (en overlay får aldrig röra pagineringen)
//   3. ankaret är radbaserat, och objektet renderas på sin produkts sida
//   4. Placering Bakom lägger objektet under innehållet, inte bort
//
// INTE testat här, och medvetet: att objektet överlever en RELOAD. Mätt
// 2026-08-27 att inga fria objekt gör det på demo-ytan — inte heller på
// framsidan, alltså långt före det här kortet. Se `free-objects-lost-on-reload`.

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';
const FREE_OBJ = '[data-page] [data-elements-overlay] [data-role="freeShape"]';

async function openDemoCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

/** Index (0-baserat) för den fysiska sida ett element ligger på. */
function pageIndexOf(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return -1;
    const pageNode = el.closest('[data-page]');
    return pageNode ? Number(pageNode.getAttribute('data-page')) : -1;
  }, selector);
}

/**
 * Lägg till en fyrkant via + Add-menyn. Fästena är data-attribut, aldrig
 * etiketttext: tre tester blev röda 2026-08-27 för att texten de klickade på
 * hade blivit en hover-titel.
 */
async function insertSquare(page) {
  await page.locator('[data-add-menu-trigger]').first().click();
  await page.locator('[data-add-item="square"]').first().click();
}

test('objektet landar på den markerade PRODUKTSIDAN, inte på Collection', async ({ page }) => {
  await openDemoCatalog(page);

  // Markera ett produktkort på en produktsida — det är påståendet "det är här
  // jag jobbar". Välj ett kort som INTE ligger på första sidan, så ett fel som
  // "hamnar alltid först" inte kan råka se rätt ut.
  const cards = page.locator(VISIBLE_CARD);
  const total = await cards.count();
  const target = cards.nth(total - 1);
  await target.scrollIntoViewIfNeeded();
  await target.click({ position: { x: 4, y: 4 } });

  const selectedPageIdx = await target.evaluate((el) => Number(el.closest('[data-page]')?.getAttribute('data-page') ?? -1));
  expect(selectedPageIdx, 'markerat kort ska ligga på en sida').toBeGreaterThanOrEqual(0);

  const pagesBefore = await page.locator('[data-page]').count();

  await insertSquare(page);

  // 1. Objektet finns, och på RÄTT sida.
  await expect(page.locator(FREE_OBJ).first()).toBeVisible({ timeout: 10_000 });
  const objPageIdx = await pageIndexOf(page, FREE_OBJ);
  expect(objPageIdx, 'objektet ska ligga på den markerade sidan').toBe(selectedPageIdx);

  // 2. Pagineringen får inte röra sig — en overlay är inte innehåll.
  const pagesAfter = await page.locator('[data-page]').count();
  expect(pagesAfter, 'sidantalet ska vara oförändrat').toBe(pagesBefore);
});

test('ankaret är en RAD, och objektet ligger på samma sida som sin produkt', async ({ page }) => {
  await openDemoCatalog(page);

  const card = page.locator(VISIBLE_CARD).last();
  await card.scrollIntoViewIfNeeded();
  await card.click({ position: { x: 4, y: 4 } });
  await insertSquare(page);
  await expect(page.locator(FREE_OBJ).first()).toBeVisible({ timeout: 10_000 });

  // Ankaret ska vara radbaserat — inte ett sidnummer. Det är hela poängen: en
  // sida är härledd och byter innehåll vid ompaginering, en rad gör det inte.
  const anchorIds = await page.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('catalog'));
      const data = raw ? JSON.parse(localStorage.getItem(raw)) : null;
      return Object.keys(data?.specialPages || {}).filter((k) => k.startsWith('row::'));
    } catch { return []; }
  });
  expect(anchorIds.length, 'objektet ska bo på en radankrad sida (row::<rowId>)').toBe(1);

  // Invarianten som ankaret finns för: objektet renderas på DEN SIDA där dess
  // produkt ligger — inte på ett sidnummer som råkade stämma vid insättningen.
  const rowId = anchorIds[0].slice('row::'.length);
  const samePage = await page.evaluate((rid) => {
    const obj = document.querySelector('[data-page] [data-elements-overlay] [data-role="freeShape"]');
    const prod = document.querySelector(`[data-page] [data-element-id^="row-${rid}::"]`);
    if (!obj || !prod) return null;
    const p = (n) => Number(n.closest('[data-page]')?.getAttribute('data-page') ?? -1);
    return { obj: p(obj), prod: p(prod) };
  }, rowId);
  expect(samePage, 'både objekt och produkt ska finnas i DOM:en').not.toBeNull();
  expect(samePage.obj, 'objektet ska ligga på sin produkts sida').toBe(samePage.prod);
});

test('Placering: Bakom lägger objektet under innehållet men över papperet', async ({ page }) => {
  await openDemoCatalog(page);

  const card = page.locator(VISIBLE_CARD).last();
  await card.scrollIntoViewIfNeeded();
  await card.click({ position: { x: 4, y: 4 } });
  await insertSquare(page);
  await expect(page.locator(FREE_OBJ).first()).toBeVisible({ timeout: 10_000 });

  // Nyinsatt objekt ligger FRAMFÖR — det är default, och det som gör att man
  // ser att något hände.
  const frontLayer = await page.locator(FREE_OBJ).first()
    .evaluate((el) => Number(el.closest('[data-elements-overlay]')?.parentElement?.style.zIndex ?? -1));
  expect(frontLayer, 'nytt objekt ska ligga i främre lagret').toBeGreaterThan(1);

  // Byt till Bakom i Inspektorn.
  await page.locator('[data-seg="free-layer"] [data-seg-value="back"]').click();

  await expect.poll(async () => page.locator(FREE_OBJ).first()
    .evaluate((el) => Number(el.closest('[data-elements-overlay]')?.parentElement?.style.zIndex ?? -1))
    .catch(() => -1), { timeout: 10_000 }).toBe(0);

  // Objektet ska fortfarande finnas kvar och synas — "bakom" får inte betyda
  // "borta". Sidbakgrunden ligger under, innehållet över.
  await expect(page.locator(FREE_OBJ).first()).toBeAttached();
});
