import { test, expect } from './fixtures';

// Katalogbreda fältändringar måste gå att ta tillbaka (Cowork 2026-08-26,
// allvarligt): "Efter alla tre stod Ångra-knappen kvar som disabled och Cmd+Z
// gjorde ingenting … det är den enda faktiskt oåterkalleliga känslan i hela
// passet."
//
// Roten var två ångra-historiker som inte visste om varandra — hooken som
// knappen läser, och en stack inne i useCatalogPageStore som saknade
// documentStyles men ändå fick alla `snapshot()`-anrop. Se src/lib/undoBus.js.
//
// Testet prövar den ändring som INTE syns som en markering någonstans och som
// träffar varje kort på varje sida: att dölja ett fält.

const CARD = '[data-page] [data-role="productCard"]';

/** Rollerna på det första synliga kortet, i DOM-ordning. */
function fieldsOnCard(page) {
  return page.evaluate((sel) => {
    const card = document.querySelector(sel);
    return card
      ? [...card.querySelectorAll('[data-role]')]
          .map((e) => e.getAttribute('data-role'))
          .filter((r) => r.startsWith('product'))
          .join(',')
      : '';
  }, CARD);
}

test('att dölja ett fält går att ångra — knappen tänds och fältet kommer tillbaka', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });

  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 30_000 });

  const undo = page.locator('button[title*="Undo"], button[title*="Ångra"]').first();
  // Utgångsläget: ingenting att ångra. Utan den här raden kan testet inte
  // skilja "knappen fungerar" från "knappen var alltid klickbar".
  await expect(undo).toBeDisabled();

  const before = await fieldsOnCard(page);
  expect(before.length).toBeGreaterThan(0);

  const name = page.locator(`${CARD} [data-role="productName"]`).first();
  await name.scrollIntoViewIfNeeded();
  await name.click({ button: 'right' });
  await page.locator('[data-catalog-menu]').getByRole('button', { name: /^(Hide|Dölj) (?!product$|produkt$)/ }).first().click(); // fältmenyn: "Dölj <fältets namn>"

  const hidden = await fieldsOnCard(page);
  expect(hidden, 'att dölja ska faktiskt ta bort ett fält från kortet').not.toBe(before);

  await expect(undo, 'Ångra måste tända av en katalogbred fältändring').toBeEnabled();
  await undo.click();

  await expect.poll(() => fieldsOnCard(page), { timeout: 15_000 }).toBe(before);
});

test('en Cmd+Z ångrar ETT steg, inte två', async ({ page }) => {
  // Sidredigeraren hade en egen Cmd+Z-lyssnare vid sidan av hookens. När de två
  // historikerna slogs ihop hade den blivit en dubbel ångring per tryck — ett
  // fel som bara syns när man gör TVÅ ändringar och tar tillbaka en.
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 45_000 });

  const hideField = async (role) => {
    const el = page.locator(`${CARD} [data-role="${role}"]`).first();
    await el.scrollIntoViewIfNeeded();
    await el.click({ button: 'right' });
    await page.locator('[data-catalog-menu]').getByRole('button', { name: /^(Hide|Dölj) (?!product$|produkt$)/ }).first().click(); // fältmenyn: "Dölj <fältets namn>"
    await page.waitForTimeout(400);
  };

  await hideField('productName');
  const afterFirst = await fieldsOnCard(page);
  await hideField('productMeta');
  const afterSecond = await fieldsOnCard(page);
  expect(afterSecond).not.toBe(afterFirst);

  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+z');

  await expect.poll(() => fieldsOnCard(page), { timeout: 15_000 }).toBe(afterFirst);
});
