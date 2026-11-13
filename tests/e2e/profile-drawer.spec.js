import { test, expect } from './fixtures';

// Kort profile-drawer-everywhere-and-polished (Calle 2026-11-13): one way into the profile on
// every page, and the drawer shows the brand at a glance with folded rows that say what is in them.
// The suite has no signed-in user, so the drawer is opened through its store (same module the app
// uses) and the demo checks the shared entry: "Logga in" in the same place on every page.

async function fresh(page) {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
}
async function openDrawer(page) {
  await page.evaluate(async () => { const m = await import('/src/store/useProfileDrawer.js'); m.default.getState().openProfile(); });
  await expect(page.locator('[data-profile-drawer-body]')).toBeVisible();
}

test('samma profilknapp i Custom och på Bilder, och den gamla gubbikonen är borta', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/custom');
  const check = async () => {
    await expect(page.locator('[data-profile-button]').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('nav button[title="Sign out"]')).toHaveCount(0);
  };
  await check();
  await page.locator('[data-tour="images"]').first().click();
  await expect(page).toHaveURL(/\/demo\/images/);
  await check();
});

test('lådan: varumärkeskortet, raderna visar sitt innehåll stängda, och fältet sparas när man lämnar det', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/custom');
  await expect(page.locator('[data-custom-canvas]')).toBeVisible({ timeout: 20_000 });
  await openDrawer(page);
  await expect(page.locator('[data-profile-brand] [data-profile-logo]')).toBeVisible();
  await expect(page.locator('[data-profile-colors] .pl-pd-dot').first()).toBeVisible();
  await expect(page.locator('[data-profile-font="heading"]')).toBeVisible();

  const contact = page.locator('[data-profile-row="contact"]');
  await contact.locator('.pl-pd-row-head').click();
  await contact.locator('[data-profile-field="email"] input').fill('hello@goatlane.com');
  await contact.locator('[data-profile-field="__salesName"] input').fill('Gustav');
  await contact.locator('[data-profile-field="__salesEmail"] input').fill('sales@goatlane.com');
  await contact.locator('[data-profile-field="__salesEmail"] input').blur();
  await expect(contact.locator('.pl-pd-row-sum')).toHaveText('sales@goatlane.com · Gustav');

  // Closed again it still says what is inside; the open state is remembered.
  await contact.locator('.pl-pd-row-head').click();
  await expect(contact.locator('[data-profile-field="email"]')).toHaveCount(0);
  await expect(contact.locator('.pl-pd-row-sum')).toHaveText('sales@goatlane.com · Gustav');

  // No save button anywhere in the drawer.
  await expect(page.locator('[data-profile-drawer-body]').getByRole('button', { name: /^(Spara|Save)$/ })).toHaveCount(0);
});

test('lådan på telefonen: hela bredden och inget sidledsflöde', async ({ page }) => {
  await fresh(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo/custom');
  await expect(page.locator('[data-custom-canvas]')).toBeAttached({ timeout: 20_000 });
  await openDrawer(page);
  await expect.poll(async () => Math.round((await page.locator('[data-profile-drawer]').boundingBox()).x)).toBe(0);
  const box = await page.locator('[data-profile-drawer]').boundingBox();
  expect(Math.round(box.width)).toBe(390);
  const overflow = await page.locator('.pl-pd-scroll').evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(overflow).toBe(false);
  await page.screenshot({ path: 'test-results/profile-drawer-390.png' });
});
