import { test, expect } from './fixtures';

// LOGGAN ska gå att sätta DÄR den saknas (kort `cover-logo-door`).
//
// Calle 2026-09-01, nyskapat varumärke: omslagets ELEMENT ▸ LOGO stod OFF och
// gick inte att slå på, med en text under som pekade till en annan sida. Alla
// tre befintliga loggdörrar var stängda i just det läget — LogoBody nås bara
// genom att markera loggan PÅ omslaget, och utan logga finns ingen att markera.
//
// Fästena är data-attribut, aldrig etiketttext (smoke blev röd 2026-08-27 på
// just det).

async function openCoverInspector(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);
  // Omslaget ÄR sidnoden (data-page + data-role="cover" på samma element) —
  // en descendant-selektor hittar den aldrig.
  await page.locator('[data-page][data-special-page-id="page_front"]').first().click({ force: true });
  await expect(page.locator('[data-image-picker="brand-logo"]')).toBeVisible({ timeout: 10_000 });
}

test('omslagets loggruta erbjuder bibliotek och uppladdning — på plats', async ({ page }) => {
  await openCoverInspector(page);

  await page.locator('[data-image-picker="brand-logo"]').click();
  // Bibliotek + ladda upp alltid; "ta bort" bara när det FINNS en logga.
  await expect(page.locator('[data-image-picker-action="library"]')).toBeVisible();
  await expect(page.locator('[data-image-picker-action="upload"]')).toBeVisible();
  await expect(page.locator('[data-image-picker-action="remove"]')).toBeVisible();
});

test('utan logga finns ingen låst OFF-knapp kvar — bara vägen in', async ({ page }) => {
  await openCoverInspector(page);

  // Ta bort loggan → exakt läget Calle stod i på sitt nya varumärke.
  await page.locator('[data-image-picker="brand-logo"]').click();
  await page.locator('[data-image-picker-action="remove"]').click();

  const swatch = page.locator('[data-image-picker="brand-logo"]');
  await expect(swatch.locator('img')).toHaveCount(0);
  // Visnings-växeln ska INTE finnas när det inte finns något att visa: en
  // av/på-knapp för något som inte finns är återvändsgränden vi tog bort.
  await expect(page.locator('[data-page] [data-element-id="front-logo"]')).toHaveCount(0);
  // Men dörren in måste stå kvar — det är hela poängen.
  await swatch.click();
  await expect(page.locator('[data-image-picker-action="library"]')).toBeVisible();
});

test('fjärde dörren hämtar loggan ur en adress — och skriver den rakt av', async ({ page }) => {
  // Serversvaret stubbas med prod:s FAKTISKA form (mätt mot goatlane.com
  // 2026-09-01: domStyles.logo är en data-URL). Testet äger klientvägen —
  // avläsningen på servern har sina egna gränsvakter.
  const LOGO = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMCAxMCI+PHJlY3Qgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIi8+PC9zdmc+';
  let captureCalls = 0;
  await page.route('**/api/capture-site', async (route) => {
    captureCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      // screenshotBase64 med FLIT: bevisar att skipVlm hindrar den estetiska
      // halvan. En logghämtning ska gå fort och inte kosta en modell.
      body: JSON.stringify({ domStyles: { logo: LOGO }, screenshotBase64: 'AAAA' }),
    });
  });
  const vlmCalls = [];
  await page.route('**/functions/v1/**', async (route) => { vlmCalls.push(route.request().url()); await route.abort(); });

  await openCoverInspector(page);
  await page.locator('[data-image-picker="brand-logo"]').click();
  await page.locator('[data-image-picker-action="remove"]').click();

  await page.locator('[data-image-picker="brand-logo"]').click();
  await page.locator('[data-image-picker-action="site"]').click();
  await expect(page.locator('[data-image-picker-site-go]')).toBeDisabled();
  await page.locator('[data-image-picker-site-url]').fill('goatlane.com');
  await expect(page.locator('[data-image-picker-site-go]')).toBeEnabled();
  await page.locator('[data-image-picker-site-go]').click();

  // Rakt av: ingen mellanruta, ingen fråga om produkter eller stil.
  await expect(page.locator('[data-page] [data-element-id="front-logo"]').first())
    .toHaveAttribute('src', LOGO, { timeout: 15_000 });
  expect(captureCalls).toBe(1);
  expect(vlmCalls).toEqual([]);
});

test('en sajt utan loggbild får ett svar, inte tystnad', async ({ page }) => {
  await page.route('**/api/capture-site', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ domStyles: { headingFont: 'Inter' } }),
  }));

  await openCoverInspector(page);
  await page.locator('[data-image-picker="brand-logo"]').click();
  await page.locator('[data-image-picker-action="site"]').click();
  await page.locator('[data-image-picker-site-url]').fill('texttitle.com');
  await page.locator('[data-image-picker-site-go]').click();

  await expect(page.getByText(/hittade ingen loggbild|found no logo image/i)).toBeVisible({ timeout: 15_000 });
  // Fältet står kvar så hon kan rätta adressen i stället för att börja om.
  await expect(page.locator('[data-image-picker-site-url]')).toBeVisible();
});

test('en bild ur biblioteket blir varumärkets logga och syns på omslaget', async ({ page }) => {
  await openCoverInspector(page);

  await page.locator('[data-image-picker="brand-logo"]').click();
  await page.locator('[data-image-picker-action="remove"]').click();
  await expect(page.locator('[data-page] [data-element-id="front-logo"]')).toHaveCount(0);

  await page.locator('[data-image-picker="brand-logo"]').click();
  await page.locator('[data-image-picker-action="library"]').click();
  await expect(page.locator('[data-library-picker]')).toBeVisible({ timeout: 10_000 });
  await page.locator('[data-library-picker] img').first().click();

  await expect(page.locator('[data-library-picker]')).toHaveCount(0);
  await expect(page.locator('[data-image-picker="brand-logo"] img')).toBeVisible();
  await expect(page.locator('[data-page] [data-element-id="front-logo"]').first())
    .toBeVisible({ timeout: 10_000 });
});
