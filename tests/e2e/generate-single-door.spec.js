import { test, expect } from './fixtures';

// wow-generate-single-door: §00 GENERATE granskad som SUMMA.
//
// Mätt 2026-09-07 före fixen (/demo/onboarding, Chrome på :9003): 13 klickbara
// handlingar plus två klickbara släppzoner, varav TVÅ i acid — "prova med
// exempeldata" ÖVER dörren och "generera" under. Två promotade handlingar, och
// den första ledde bort från besökarens egen data. Allt utom adressen var ändå
// redan `(optional)`: knappen kräver bara `hasData`.
//
// Testet mäter ytan, inte smaken: antal handlingar, och att bara EN av dem är
// promoterad. Samma form som hjältens grind-test (hero-url-door.spec.js).

const countActions = (page) => page.evaluate(() => {
  const gen = [...document.querySelectorAll('button')].find((b) => /generera min katalog|generate my catalog/i.test(b.textContent || ''));
  if (!gen) return null;
  const root = gen.closest('.pl-root');
  const chrome = /hoppa över|skip|registrera|sign up|^tabeller$|^tables$|^design$|^en$|^sv$/i;
  const buttons = [...root.querySelectorAll('button, input')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
    .filter((el) => !chrome.test((el.textContent || '').trim()));
  // Släppzonerna är klickbara div:ar, inte knappar — de räknades bort i den
  // gamla mätningen och måste räknas här, annars ser en dold zon ut som noll.
  const zones = [...root.querySelectorAll('div')]
    .filter((el) => getComputedStyle(el).cursor === 'pointer' && el.getBoundingClientRect().height > 40);
  return {
    actions: buttons.length + zones.length,
    labels: buttons.map((el) => (el.textContent || el.placeholder || '').trim().slice(0, 36)),
    promoted: [...root.querySelectorAll('.pl-btn-acid, .pl-cta-acid')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => (el.textContent || '').trim().slice(0, 40)),
  };
});

test('första skärmen ställer EN fråga — resten viskar (wow-grind)', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.locator('button', { hasText: /generera min katalog|generate my catalog/i }).count(), { timeout: 20_000 }).toBeGreaterThan(0);

  const m = await countActions(page);
  expect(m).not.toBeNull();
  // 1 fält + hämta-knappen + 6 viskningar + knappen = 9. Taket är medvetet
  // snålt: varje ny ruta på den här ytan ska kosta ett testfall att motivera.
  expect(m.actions).toBeLessThanOrEqual(9);
  // Ingen släppzon och inga stilkort innan de kallas fram.
  expect(m.labels.join(' ')).not.toMatch(/tokyo|apotek|apothecary/i);
  // Ingen data ännu → ingen promotad handling (knappen väntar, dämpad).
  expect(m.promoted).toHaveLength(0);
});

test('viskningarna fäller upp dörrarna på plats — inget är borttaget', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.locator('button', { hasText: /generera min katalog|generate my catalog/i }).count(), { timeout: 20_000 }).toBeGreaterThan(0);

  await page.locator('button', { hasText: /^stil$|^style$/ }).first().click();
  await expect(page.locator('button', { hasText: /tokyo/i }).first()).toBeVisible();

  await page.locator('button', { hasText: /^kalkylark$|^spreadsheet$/ }).first().click();
  const zones = await page.evaluate(() => [...document.querySelectorAll('.pl-root div')]
    .filter((el) => getComputedStyle(el).cursor === 'pointer' && el.getBoundingClientRect().height > 40).length);
  expect(zones).toBeGreaterThanOrEqual(2); // kalkylark + bildmapp
});

test('kvittot bär knappen, och den är den ENDA promotade handlingen', async ({ page }) => {
  // Exempelfeeden hämtas same-origin — inget nät, ingen gästkvot.
  await page.goto('/demo/onboarding?feed=sample');
  await expect(page.locator('text=sample-feed.xml')).toBeVisible({ timeout: 20_000 });

  const inReceipt = await page.evaluate(() => {
    const gen = [...document.querySelectorAll('button')].find((b) => /generera min katalog|generate my catalog/i.test(b.textContent || ''));
    const box = gen?.parentElement?.closest('div[style*="border"]');
    return !!box && /produkter|products/i.test(box.textContent || '');
  });
  expect(inReceipt).toBe(true);

  const m = await countActions(page);
  expect(m.promoted).toHaveLength(1);
  expect(m.promoted[0].toLowerCase()).toMatch(/generera min katalog|generate my catalog/);

  // 🔑 REGRESSIONEN SOM FAKTISKT HÄNDE: `brandName` förifylls ur feeden, och
  // en vakt som läste det som "hon har rört stilen" fällde upp hela stilblocket
  // vid varje import — ytan var tillbaka där den började.
  expect(m.labels.join(' ')).not.toMatch(/tokyo|apotek|apothecary/i);
});
