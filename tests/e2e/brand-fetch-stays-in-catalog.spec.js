import { test, expect } from './fixtures';

// Calle 2026-12-01: "testade Fetch from website under Brand för att bara ta in
// Looks, inte data, men nu försvann produktbilderna i demo kontot Maja".
// Hämtningen av utseendet skapade ett eget varumärke (goatlane.com) som tog
// med Majas produkter men inte hennes bildbibliotek. Nu stannar en hämtning
// av bara utseendet i katalogen hon står i. Hämtningen själv körs inte här
// (gästkvoten per IP); testet prövar steget före den.

const IMGS = '[data-page] [data-role="productCard"] img';

test('Hämta från min webbplats under Varumärke flyttar inte katalogen till ett nytt varumärke', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(IMGS).count(), { timeout: 45_000 }).toBeGreaterThan(0);

  const ws = await page.evaluate(async () => {
    const { beginStoreIngest } = await import('/src/lib/brandIngest.js');
    const { getGuestWorkspaceId } = await import('/src/lib/workspaceKey.js');
    const created = await beginStoreIngest({ kind: 'captureUrl', url: 'https://goatlane.com' });
    return { created: created?.id || null, ws: getGuestWorkspaceId() };
  });
  expect(ws).toEqual({ created: null, ws: null });

  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(IMGS).count(), { timeout: 45_000 }).toBeGreaterThan(0);
  await expect(page.getByRole('combobox', { name: /Demo brand|Demovarumärke/ })).toHaveValue('maja');
});
