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
