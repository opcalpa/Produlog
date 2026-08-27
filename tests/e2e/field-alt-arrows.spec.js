import { test, expect } from './fixtures';

// Alt+↑/↓ flyttar det markerade fältet på kortet — resten av
// `cowork-field-menu-move-up-down` (kort `field-menu-alt-arrows`).
//
// Högerklicksmenyn kunde redan flytta, men bara för att renderaren SKICKAR MED
// ordningen i just det anropet. Tangentvägen har inget sådant anrop, och
// ordningen går inte att härleda utanför renderaren — den är resultatet av
// resolveCardFieldOrder över mallens regler, synliga kolumner och rollkolumner.
// Därför publicerar renderaren sin egen sanning (lib/cardFieldOrderBus).
//
// Testet gör det en människa gör: klicka ett fält, tryck Alt+↓, se ordningen
// ändras på ALLA kort (det är en katalogregel, inte en per-kort-regel).

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';
const FIELD_ROLES = ['productName', 'productMeta', 'productPrice', 'productDesc'];

function readOrders(page) {
  return page.evaluate(({ roles, sel }) => [...document.querySelectorAll(sel)].map((card) =>
    [...card.querySelectorAll('[data-role]')]
      .map((el) => el.getAttribute('data-role'))
      .filter((r) => roles.includes(r))), { roles: FIELD_ROLES, sel: VISIBLE_CARD });
}

test('Alt+↓ flyttar det markerade fältet, på varje kort', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);

  const before = await readOrders(page);
  const movable = before.findIndex((o) => o.length > 1);
  test.skip(movable < 0, 'mallen ritar bara ett fält per kort — inget att flytta');

  // Markera det FÖRSTA fältet på ett kort och flytta det nedåt.
  const first = page.locator(`${VISIBLE_CARD} [data-role="${before[movable][0]}"]`).first();
  await first.click();
  await page.keyboard.press('Alt+ArrowDown');

  await expect.poll(async () => JSON.stringify((await readOrders(page))[movable]), { timeout: 10_000 })
    .not.toBe(JSON.stringify(before[movable]));

  // Katalogregel: ordningen ska ha ändrats likadant på alla kort.
  const after = await readOrders(page);
  const sameEverywhere = after.every((o) => JSON.stringify(o) === JSON.stringify(after[movable]));
  expect(sameEverywhere, 'alla kort ska dela samma fältordning').toBe(true);
});
