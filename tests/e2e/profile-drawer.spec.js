import { test, expect } from './fixtures';

// Kort profile-drawer-everywhere-and-polished (Calle 2026-11-13): one way into the profile on
// every page, and the drawer shows the brand at a glance with folded rows that say what is in them.
// The suite has no signed-in user, so the drawer is opened through its store (same module the app
// uses) and the demo checks the shared entry: "Varumärke" in the same place on every page, opening the same drawer.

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
  // Bilder nås ur huvudmenyn sedan toppradsstädningen 2026-12-01.
  await page.locator('[data-main-menu-trigger]').first().click();
  await page.locator('[data-main-place="images"]').click();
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

// Kort brand-fetch-preview-and-template-fonts, del B: the site's finds are shown before anything
// is written; a field that has a value is "Ersätter" and not ticked; Ångra puts it all back.
const LOGO = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMCAxMCI+PHJlY3Qgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIi8+PC9zdmc+';
async function mockSite(page) {
  await page.route('**/api/capture-site', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ domStyles: { logo: LOGO, bgColor: '#f5f1ea', textColor: '#1a1a1a', accentColor: '#2f4a3a', headingFont: 'Inter', bodyFont: 'Inter' } }),
  }));
  await page.route('**/api/site-story', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ website: 'https://teststore.example', email: 'begoat@teststore.example', social: { instagram: 'https://instagram.com/teststore' }, address: null }),
  }));
  await page.route('**/functions/v1/**', (route) => route.abort());
}

test('Hämta från sajten: fyndet visas först, ifyllt fält ersätts inte utan kryss, Ångra tar tillbaka', async ({ page }) => {
  await fresh(page);
  await mockSite(page);
  await page.goto('/demo/custom');
  await expect(page.locator('[data-custom-canvas]')).toBeVisible({ timeout: 20_000 });
  await openDrawer(page);

  // She already has an e-mail.
  const contact = page.locator('[data-profile-row="contact"]');
  await contact.locator('.pl-pd-row-head').click();
  await contact.locator('[data-profile-field="email"] input').fill('sales@teststore.example');
  await contact.locator('[data-profile-field="email"] input').blur();

  await page.locator('[data-profile-fetch="ask"]').click();
  await page.locator('[data-profile-fetch="form"] input').fill('teststore.example');
  await page.locator('[data-profile-fetch="form"] button[type=submit]').click();
  await expect(page.locator('[data-profile-fetch="review"]')).toBeVisible({ timeout: 20_000 });

  // Nothing written yet.
  await expect(contact.locator('[data-profile-field="email"] input')).toHaveValue('sales@teststore.example');
  await expect(page.locator('[data-profile-logo] img')).toHaveCount(0);

  const email = page.locator('[data-profile-found="email"]');
  await expect(email).toHaveAttribute('data-state', 'replace');
  await expect(email.locator('input[type=checkbox]')).not.toBeChecked();
  await expect(email.locator('[data-profile-found-old]')).toContainText('sales@teststore.example');
  await expect(page.locator('[data-profile-found="brandLogo"] input[type=checkbox]')).toBeChecked();
  await expect(page.locator('[data-profile-found-missing]')).toContainText(/adress|address/i);

  await page.locator('[data-profile-found-apply]').click();
  await expect(page.locator('[data-profile-logo] img')).toHaveCount(1);
  await expect(contact.locator('[data-profile-field="email"] input')).toHaveValue('sales@teststore.example');
  await expect(page.locator('[data-profile-row="channels"] .pl-pd-row-sum svg, [data-profile-row="channels"] .pl-pd-row-sum span span')).not.toHaveCount(0);

  await page.locator('[data-profile-fetch-undo]').click();
  await expect(page.locator('[data-profile-logo] img')).toHaveCount(0);
  await expect(page.locator('[data-profile-row="channels"] .pl-pd-row-sum')).toHaveText(/Lägg till|Add/);
});

// Logga ut-radens plats (Calle 2026-11-30) prövas i tests/unit/profileSignoutOrder.test.js:
// sviten har ingen inloggad användare, och demot visar Logga in i stället för kontots rader.

// Läge 2026-12-07 (UX-rond): i demot lämnade "Logga in" appen utan varning, och texterna
// pekade på en profil som inte gick att hitta. Nu heter knappen Varumärke och öppnar lådan.
test('i demot öppnar Varumärke lådan utan att lämna sidan, och Logga in ligger i lådan', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/custom');
  const btn = page.locator('[data-profile-button="demo"]').first();
  await expect(btn).toBeVisible({ timeout: 20_000 });
  await expect(btn).toHaveText(/Varumärke|Brand/);
  await btn.click();
  await expect(page.locator('[data-profile-drawer-body]')).toBeVisible();
  await expect(page).toHaveURL(/\/demo\/custom/);
  await expect(page.locator('[data-profile-brand]')).toBeVisible();
  await expect(page.locator('[data-profile-demo-signin]')).toBeVisible();
  await expect(page.locator('[data-profile-signout]')).toHaveCount(0);
});
