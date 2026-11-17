import { test, expect } from './fixtures';

// Landningssidans hjälte lovade "Paste your shop URL" — TVÅ gånger — och hade
// inget fält. Mätt i prod 2026-09-04: 11 handlingar ovanför vecket, ingen av
// dem tog en adress. Den enda som SÅG ut att göra det (Kaisa-panelens
// "klistra in din butiks-adress") är en scriptad förhandsvisning.
//
// 🔑 Det gamla testet i store-url-visibility.spec.js kollade att LÖFTET stod
// där. Det var grönt genom hela buggen, för ingen kollade att löftet hade en
// DÖRR. Det här testet är den andra halvan (reference_tests_prove_parts).
//
// Ingen nätverkstrafik: vi mäter fältet och vart det NAVIGERAR, aldrig
// hämtningen. Gästkvoten per IP ska inte brännas på ett routningstest
// (reference_guest_quota_measurement).

test('löftet har en dörr — fältet finns i hjälten', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Try it with your shop|Prova med din butik/).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-hero-shop-url="hero-shop-url"]')).toBeVisible();
});

test('knappen väcks först av en adress som går att hämta', async ({ page }) => {
  await page.goto('/');
  const field = page.locator('[data-hero-shop-url="hero-shop-url"]');
  const go = page.locator('[data-hero-shop-go="hero-shop-url"]');
  await expect(field).toBeVisible({ timeout: 20_000 });

  await expect(go).toBeDisabled();
  await field.fill('inte en adress');
  await expect(go).toBeDisabled();
  await field.fill('teklafabrics.com');
  await expect(go).toBeEnabled();
});

test('fältet bär adressen till samma dörr som /demo öppnar', async ({ page }) => {
  await page.goto('/');
  const field = page.locator('[data-hero-shop-url="hero-shop-url"]');
  await expect(field).toBeVisible({ timeout: 20_000 });

  // Blockera hämtningen: vi mäter routningen, inte importen.
  await page.route('**/api/**', (route) => route.abort());

  await field.fill('teklafabrics.com');
  await page.locator('[data-hero-shop-go="hero-shop-url"]').click();

  // Normaliseringen är /demo-dörrens egen (urlFromText): "teklafabrics.com"
  // blir https://teklafabrics.com innan den bärs vidare.
  await expect.poll(() => page.url(), { timeout: 20_000 }).toContain('/demo/onboarding');
  expect(decodeURIComponent(page.url())).toContain('feed=https://teklafabrics.com');
});

test('hjälten har EN promotad handling, och det är fältets knapp (wow-grind)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-hero-shop-url="hero-shop-url"]')).toBeVisible({ timeout: 20_000 });

  // pl-cta-acid är husets primärknapp. Fler än en i hjälten = två röster som
  // tävlar om första blicken; det var precis 12-CTA-röran grinden finns för.
  const promoted = await page.evaluate(() => {
    const hero = document.querySelector('[data-hero-shop-url="hero-shop-url"]')?.closest('section');
    if (!hero) return null;
    return [...hero.querySelectorAll('.pl-cta-acid')].map((b) => (b.textContent || '').trim().slice(0, 40));
  });
  expect(promoted).not.toBeNull();
  expect(promoted).toHaveLength(1);
  expect(promoted[0].toLowerCase()).toContain('build my catalog');

  // Att bära klassen räcker inte: `.pl-cta-acid` (0,1,0) slås av reseten
  // `.pl-root button:not([class*="pl-btn"])` (0,2,1), så knappen SÅG ut som
  // vanlig text trots rätt klass (mätt 2026-09-04). En promotad handling som
  // inte syns som promotad uppfyller inte grindens första krav — testet mäter
  // därför den RENDERADE fyllnaden, inte klassnamnet.
  const filled = await page.evaluate(() => {
    const b = document.querySelector('[data-hero-shop-go="hero-shop-url"]');
    const bg = getComputedStyle(b).backgroundColor;
    return { bg, transparent: bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent' };
  });
  expect(filled.transparent).toBe(false);
});
