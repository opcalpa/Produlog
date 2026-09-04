import { test, expect } from './fixtures';

// 🔑 VARFÖR DET HÄR TESTET FINNS
//
// Calle 2026-09-04: "borde finnas tydlig Spara knapp på demo när något kört
// sin, som leder till Create account, varpå efter det steget finns datan kvar."
//
// Mätt samma dag mot prod: den fanns — och den kunde inte hålla vad den lovade.
// Demo-onboardingen skrev till de OPREFIXADE basnycklarna, och `DemoPage`
// säkerhetskopierar exakt de nycklarna vid mount och återställer dem vid
// unmount (raderar dem när kopian var null, vilket den är för en
// förstagångsbesökare). Klicket på "registrera dig för att spara" navigerar
// till `/` → DemoPage avmonteras → arbetet borta INNAN formuläret ens visats.
// En reload på /demo/catalog nollade likaså en färdig katalog.
//
// Fixen: hennes egen källa får ett eget gäst-utrymme (`ws-guest<id>-`) som
// DemoPage varken kopierar eller rör — samma mekanism som gäst-vägen inne i
// appen redan använder.
//
// Testet rör ALDRIG nätet: vi seedar tabellen genom appens egna publika
// store-actions och mäter LAGRINGEN och ÖVERLEVNADEN, aldrig importen.
// Gästkvoten per IP ska inte brännas på ett lagringstest
// (reference_guest_quota_measurement).

async function seedOwnBrandWork(page, host = 'teklafabrics.com') {
  return page.evaluate(async (h) => {
    const { startOwnStoreBrand } = await import('/src/lib/guestBrands.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    startOwnStoreBrand(h);
    // Kolumner är OBJEKT ({ id, name, type }), inte strängar — samma form som
    // `defaultHeaders`. Ett strängformat gav "Cannot read properties of
    // undefined (reading 'toLowerCase')" i renderaren, alltså rätt kraschat av
    // fixturens uncaught-error-vakt.
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'Price', type: 'text' }],
      [
        { id: 'r1', Name: 'Percale Duvet Cover', Price: '150 EUR' },
        { id: 'r2', Name: 'Percale Sheet', Price: '120 EUR' },
      ],
    );
    return true;
  }, host);
}

test('hennes arbete hamnar i ett utrymme demoläget inte raderar', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);

  await seedOwnBrandWork(page);

  const where = await page.evaluate(() => {
    const id = localStorage.getItem('produlog-guest-workspace-id');
    return {
      id,
      prefixedRows: JSON.parse(localStorage.getItem(`ws-${id}-produlog-data`) || 'null')?.rows?.length || 0,
      baseRows: JSON.parse(localStorage.getItem('produlog-data') || 'null')?.rows?.length || 0,
      claimWorkspace: JSON.parse(localStorage.getItem('pl-guest-claim') || 'null')?.workspaceId || null,
    };
  });

  // Ett eget utrymme MÅSTE finnas, och raderna ligga i det — inte på
  // basnyckeln, som DemoPage återställer vid unmount.
  expect(where.id).toBeTruthy();
  expect(where.prefixedRows).toBeGreaterThan(0);
  // Anspråket måste peka på SAMMA utrymme, annars letar claimGuestWorkspace fel.
  expect(where.claimWorkspace).toBe(where.id);
});

test('arbetet överlever att man lämnar demot — det är hela löftet', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);
  await seedOwnBrandWork(page);

  // Exakt det klicket "registrera dig för att spara" gör: bort från /demo, så
  // DemoPage avmonteras och kör sin återställning.
  await page.goto('/?signup=1');
  await expect.poll(() => page.evaluate(() => document.readyState), { timeout: 20_000 }).toBe('complete');

  const survived = await page.evaluate(async () => {
    const { hasClaimableGuestWork } = await import('/src/lib/guestClaim.js');
    return hasClaimableGuestWork();
  });
  expect(survived).toBe(true);
});

test('registreringsavsikten bärs med — formuläret öppnas, hon får inte leta', async ({ page }) => {
  await page.goto('/?signup=1');
  await expect(page.getByRole('button', { name: /create account|sign up|skapa konto/i }).first())
    .toBeVisible({ timeout: 20_000 });
});

test('katalogen överlever en omladdning i demot', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);
  await seedOwnBrandWork(page);

  await page.reload();
  await expect.poll(() => page.evaluate(() => document.readyState), { timeout: 20_000 }).toBe('complete');

  // Väljaren får INTE komma tillbaka: gör den det ser katalogen ut att vara
  // borta, och det var precis vad en reload gjorde före fixen.
  await expect(page.locator('[data-demo-shop-url]')).toHaveCount(0);
  const rows = await page.evaluate(async () => {
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    return useTableStore.getState().rows?.length || 0;
  });
  expect(rows).toBeGreaterThan(0);
});

// De två lägena mäts var för sig, och med flit INTE genom att lägga en främmande
// tabell ovanpå ett laddat demo-varumärke: dess katalogsidor pekar på Majas
// kolumner, så överlagringen kraschar renderaren på ett sätt ingen riktig
// användare kan råka ut för (en riktig import bygger om sidorna med).
test('ett orört demo-varumärke är VÅRT exempel — knappen lovar inget om hennes arbete', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  const save = page.locator('[data-demo-save]');
  await expect(save).toBeVisible({ timeout: 20_000 });
  await expect(save).not.toHaveText(/save my catalog|spara min katalog/i);
});

test('med hennes egen data byter knappen till "spara min katalog"', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);
  await seedOwnBrandWork(page);

  await page.reload();
  await expect(page.locator('[data-demo-save]')).toHaveText(/save my catalog|spara min katalog/i, { timeout: 20_000 });
});
