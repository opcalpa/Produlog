import { test, expect } from './fixtures';

// Gästens delningslänk (kort `adopt-guest-share-link`, Calles beslut 2026-11-04:
// gästlänk utan konto · badgen alltid på · 1 länk per vecka).
//
// Historik: kortet `wow-guest-share-throws` (2026-09-04) gav gästen en dörr till
// kontot i stället för en återvändsgränd. Nu får gästen LÄNKEN direkt, och
// kontot erbjuds efteråt med det gästen inte kan se: vem som öppnade.
//
// Edge-funktionen create-guest-share och RPC:n get_guest_share_opens ersätts här,
// så inget skrivs i prod och testet inte äter veckans kvot.

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';

async function guestCatalog(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pl-analytics-consent', 'denied');
      localStorage.removeItem('pl-guest-share');
    } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('produlog:open-export')));
}

async function mockGuestShare(page, { status = 200, opens = 0 } = {}) {
  const sent = [];
  await page.route('**/functions/v1/create-guest-share', async (route) => {
    const body = route.request().postDataJSON?.() || {};
    sent.push(body);
    if (status !== 200) {
      return route.fulfill({ status, json: { error: 'quota', reason: 'guest-share-quota', guest: true, signup: true } });
    }
    return route.fulfill({ json: { id: 'maja-linen-st-abc123def456', expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() } });
  });
  await page.route('**/rest/v1/rpc/get_guest_share_opens', (route) => route.fulfill({ json: opens }));
  return sent;
}

test('gästen får länken direkt, och kontot erbjuds efteråt', async ({ page }) => {
  const sent = await mockGuestShare(page, { opens: 3 });
  await guestCatalog(page);

  const create = page.locator('[data-guest-share-create]');
  await expect(create, 'gästen ska kunna skapa länken utan konto').toBeVisible({ timeout: 15_000 });
  await create.click();

  await expect(page.locator('[data-guest-share-url]')).toHaveValue(/\/share\/maja-linen-st-abc123def456$/, { timeout: 10_000 });
  expect(sent).toHaveLength(1);
  expect(sent[0].guestKey).toMatch(/^[A-Za-z0-9-]{16,}$/);
  expect(Array.isArray(sent[0].snapshot?.table?.rows) && sent[0].snapshot.table.rows.length).toBeGreaterThan(0);

  // Kroken: det gästen bara ser med konto.
  await expect(page.locator('[data-guest-share-hook]')).toContainText(/3/);

  // Dörren till kontot är delningens gren, inte den generiska "spara".
  await page.locator('[data-share-guest-cta]').click();
  await expect(page.getByText(/Skapa ett konto och se vem som öppnar länken|Create an account and see who opens your link/))
    .toBeVisible({ timeout: 10_000 });
});

test('veckans länk är gjord: gästen får veta varför och vägen vidare', async ({ page }) => {
  await mockGuestShare(page, { status: 429 });
  await guestCatalog(page);
  await page.locator('[data-guest-share-create]').click();
  await expect(page.locator('[data-guest-share-quota]')).toContainText(/veckans gratislänk|this week's free link/, { timeout: 10_000 });
});

test('den interna felkoden når ALDRIG skärmen', async ({ page }) => {
  await guestCatalog(page);
  await expect(page.locator('body')).not.toContainText('not-authenticated');
});
