import { test, expect } from './fixtures';

// Kortet `wow-guest-share-throws`. Gästens wow-ögonblick — hon har just fått en
// katalog och vill visa någon — möttes av EN MENING utan handling:
// "Logga in för att publicera en delningslänk." Ingen knapp, ingen väg vidare.
//
// 🔑 Dörren fanns hela tiden och var bara aldrig inkopplad. `useGuestModal`
// dokumenterar `'createShare'` som anledning, `GuestSignupModal` har uppslaget
// och copyn finns på båda språken — men ingen rad i kodbasen anropade den.
// Samma klass som de sex bortkopplade kontrollerna 2026-09-02.
//
// Testet vaktar två saker: att dörren finns, och att den öppnar rätt gren (den
// om delning, inte den generiska om att spara).

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';

async function guestCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('produlog:open-export')));
}

test('gästen får en dörr, inte en återvändsgränd, när hon vill dela', async ({ page }) => {
  await guestCatalog(page);

  const cta = page.locator('[data-share-guest-cta]');
  await expect(cta, 'gästen ska erbjudas en väg vidare, inte bara en mening').toBeVisible({ timeout: 15_000 });

  await cta.click();

  // 🔑 RÄTT GREN. `show({ reason: 'createShare' })` — inte den generiska
  // 'save'-anledningen. Skillnaden är hela poängen: hon får veta vad HON
  // försökte göra, i det ögonblick hon försökte det.
  await expect(page.getByText(/Registrera dig för att skapa en delningslänk|Sign up to create a share link/))
    .toBeVisible({ timeout: 10_000 });
});

test('den interna felkoden når ALDRIG skärmen', async ({ page }) => {
  await guestCatalog(page);
  // `createShareLink` kastar `not-authenticated` när konto saknas. Grinden ska
  // ligga FÖRE det anropet, så strängen aldrig kan renderas — varken som
  // felmeddelande eller någon annanstans.
  await expect(page.locator('body')).not.toContainText('not-authenticated');
});
