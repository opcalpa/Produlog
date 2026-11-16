import { test, expect } from './fixtures';

// Calle 2026-11-16, två saker i tabellen:
// 1. Högerpanelen stod utdragen med "Nothing selected" och tog plats på små
//    laptops. Den ska bara synas när en cell eller rad är markerad, och gömma
//    sig när man klickar någon annanstans.
// 2. "Drop to add to your catalog" fastnade över tabellen och gick inte att få
//    bort. Rutan ska släckas av sig själv när draget tagit slut.

async function openTable(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demovarumärke|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 30_000 });
}

test('panelen syns bara med en markering och gömmer sig vid klick utanför', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openTable(page);
  const panel = page.locator('[data-row-inspector]');
  await expect(panel).toHaveCount(0);

  await page.locator('table tbody tr').nth(1).locator('td').nth(2).click();
  await expect(panel).toBeVisible();

  // Klick på en annan cell behåller panelen.
  await page.locator('table tbody tr').nth(2).locator('td').nth(2).click();
  await expect(panel).toBeVisible();

  // Klick i appens toppmeny (utanför tabellen) gömmer den.
  await page.locator('header, nav').first().click({ position: { x: 600, y: 20 } });
  await expect(panel).toHaveCount(0);
});

test('släpprutan släcks av sig själv när draget tagit slut', async ({ page }) => {
  await openTable(page);
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['a,b'], 'x.csv', { type: 'text/csv' }));
    window.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true }));
  });
  const hint = page.getByText(/Drop to add to your catalog|Släpp för att lägga till/i);
  await expect(hint).toBeVisible();
  // Inget dragover, ingen drop (som när en yta tog emot släppet själv): rutan går bort.
  await expect(hint).toBeHidden({ timeout: 2_000 });
});
