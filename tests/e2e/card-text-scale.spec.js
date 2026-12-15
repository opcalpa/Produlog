import { test, expect } from './fixtures';

// Kortets texter ska gå att skala som EN grupp, och kortet ska ha samma
// Alla/Bara detta-växel som allt annat (kort `product-card-typography-scale`).
//
// `productCard` låg FÖRST i uteslutningen som gömmer ScopeToggle
// (EditorInspector.jsx) — därför kunde man aldrig säga "alla kort", varje
// reglage skrev en per-kort-override. Och kortets texter hade ingen gemensam
// spak alls: fem roller, fem reglage.
//
// MÄTT under bygget: kortnoden är HELT täckt av sina barn — noll punkter inne i
// ett kort träffar `productCard` (elementFromPoint över hela ytan). Rollen går
// alltså knappt att markera med musen. Därför surfas Text-gruppen från kortets
// TEXTER, som är där användaren faktiskt står — samma väg som
// CardFeaturedControl redan tar. Testerna klickar på ett produktnamn av just
// det skälet, inte av bekvämlighet.

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';
const NAME = '[data-page] [data-role="productName"]';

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

/** "Kortets texter" är hopfälld sedan 2026-11-05 (kort `insp-text-body-declutter`):
 *  markera ett namn och fäll upp gruppen, precis som en användare gör. */
async function openCardText(page) {
  await page.locator(NAME).first().click();
  // Sedan 2026-12-15 ligger gruppen under Mer (dörrformen, kort insp-what-then-how).
  const more = page.locator('[data-insp-more="text-more"]');
  await expect(more).toBeVisible({ timeout: 10_000 });
  if (!(await more.evaluate((d) => d.open))) await more.locator('> summary').click();
  const details = page.locator('[data-insp-card-text]');
  await expect(details, 'Kortets texter ska finnas när en kort-text är markerad').toBeVisible({ timeout: 10_000 });
  if (!(await details.evaluate((d) => d.open))) await details.locator('summary').click();
}

/** Namnens renderade fontSize i px, i DOM-ordning. */
function nameSizes(page) {
  return page.$$eval(NAME, (nodes) => nodes.map((n) => parseFloat(getComputedStyle(n).fontSize)));
}

test('kortets Text-grupp finns där texterna markeras, med Alla som förval', async ({ page }) => {
  await openDemoCatalog(page);
  await openCardText(page);

  const textGroup = page.locator('[data-card-text-scale]');
  await expect(textGroup, 'Text-gruppen ska finnas när en kort-text är markerad').toBeVisible({ timeout: 10_000 });
  await expect(textGroup).toHaveAttribute('data-card-text-scale', '1');
});

test('A+ växer ALLA kortens texter, och Återställ tar tillbaka dem', async ({ page }) => {
  await openDemoCatalog(page);
  const before = await nameSizes(page);
  expect(before.length, 'flera produktnamn ska renderas').toBeGreaterThan(1);

  await openCardText(page);
  await page.locator('[data-card-text="larger"]').click();

  await expect.poll(async () => (await nameSizes(page))[0], { timeout: 10_000 })
    .toBeGreaterThan(before[0]);

  // ALLA kort — inte bara det markerade. Det är hela poängen med Alla-scopet.
  const after = await nameSizes(page);
  for (let i = 0; i < before.length; i++) {
    expect(after[i], `kort ${i} ska ha växt`).toBeGreaterThan(before[i]);
  }

  // Hierarkin ska överleva: proportionerna mellan korten är oförändrade.
  expect(after[0] / before[0]).toBeCloseTo(after[1] / before[1], 1);

  await page.locator('[data-card-text="reset"]').click();
  await expect.poll(async () => (await nameSizes(page))[0], { timeout: 10_000 }).toBe(before[0]);
});

test('Samma storlek gör alla kortets texter lika stora', async ({ page }) => {
  await openDemoCatalog(page);
  await openCardText(page);

  const card = page.locator(VISIBLE_CARD).first();
  const sizesBefore = await card.evaluate((el) => [...el.querySelectorAll('[data-role]')]
    .filter((n) => ['productName', 'productPrice', 'productMeta'].includes(n.dataset.role))
    .map((n) => parseFloat(getComputedStyle(n).fontSize)));
  expect(new Set(sizesBefore).size, 'korten ska ha olika storlekar från början').toBeGreaterThan(1);

  await page.locator('[data-seg="card-text-uniform"] [data-seg-value="on"]').click();

  await expect.poll(async () => {
    const s = await card.evaluate((el) => [...el.querySelectorAll('[data-role]')]
      .filter((n) => ['productName', 'productPrice', 'productMeta'].includes(n.dataset.role))
      .map((n) => parseFloat(getComputedStyle(n).fontSize)));
    return new Set(s).size;
  }, { timeout: 10_000 }).toBe(1);
});
