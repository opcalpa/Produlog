import { test, expect } from '@playwright/test';

/* Dörrarna under "Din katalog i dag" (kort insp-what-then-how, steg 1):
   raden säger vad katalogen har, klick visar valen direkt, Alla val tar tillbaka
   och raden har följt med valet. */
test('dörrarna Visa som och Sidan visar valen direkt och raden följer valet', async ({ page }) => {
  await page.goto('/demo/catalog');
  await page.getByText(/Open Maja|Öppna Maja/i).first().click();
  const doors = page.locator('[data-look-doors]');
  await expect(doors).toBeVisible({ timeout: 30_000 });

  await doors.locator('[data-look-door="view"]').click();
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();
  await expect.poll(() => page.locator('[data-page] th[data-role="tableColumnHeader"]').count(), { timeout: 30_000 }).toBeGreaterThan(1);
  await page.locator('[data-look-door-back]').click();
  await expect(doors.locator('[data-look-door="view"]')).toContainText(/Table|Tabell/);

  await doors.locator('[data-look-door="page"]').click();
  await page.getByRole('button', { name: /^(Landscape|Liggande)$/ }).click();
  await page.locator('[data-look-door-back]').click();
  await expect(doors.locator('[data-look-door="page"]')).toContainText(/landscape|liggande/);
});

test('alla åtta dörrar finns, och en ruta visar valet med musen över och behåller det med klick', async ({ page }) => {
  await page.goto('/demo/catalog');
  await page.getByText(/Open Maja|Öppna Maja/i).first().click();
  const doors = page.locator('[data-look-doors] [data-look-door]');
  await expect(doors).toHaveCount(8, { timeout: 30_000 });

  const gray = () => page.locator('[data-page] *').evaluateAll((els) => els.filter((e) => /grayscale/.test(getComputedStyle(e).filter)).length);
  await page.locator('[data-look-door="images"]').click();
  const base = await gray();
  const bw = page.locator('[data-look-tile="bw"]');
  await bw.hover();
  await expect.poll(gray).toBeGreaterThan(base);
  await page.locator('[data-look-door-back]').hover();
  await expect.poll(gray).toBe(base);
  await expect(page.getByRole('button', { name: /^(Undo|Ångra)/ })).toBeDisabled();
  await bw.click();
  await expect.poll(gray).toBeGreaterThan(base);
  await expect(bw).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^(Undo|Ångra)/ }).click();
  await expect.poll(gray).toBe(base);
});

test('förslagsknappen gör ändringen, fäller ut sitt reglage under knapparna och dörrarna står kvar', async ({ page }) => {
  await page.goto('/demo/catalog');
  await page.getByText(/Open Maja|Öppna Maja/i).first().click();
  const air = page.locator('[data-regi-button="air"]');
  await expect(air).toBeVisible({ timeout: 30_000 });
  const gap = () => page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useCatalogPageStore.js'));
    return (await import(url)).default.getState().documentStyles.rowGap ?? 20;
  });
  const before = await gap();
  await air.click();
  await expect.poll(gap).toBeGreaterThan(before);
  await expect(air).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-regi-tune="air"]')).toBeVisible();
  await expect(page.locator('[data-look-doors]')).toBeVisible();
  await expect(page.locator('[data-look-door="spacing"]')).toContainText(String(await gap()));
  await page.locator('[data-regi-more]').click();
  await expect(page.locator('[data-look-door-open="spacing"]')).toBeVisible();
  await page.getByRole('button', { name: /^(Undo|Ångra)/ }).click();
  await expect.poll(gap).toBe(before);
});
