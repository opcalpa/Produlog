import { test, expect } from './fixtures';

// OMSLAGETS TITEL SKA GÅ ATT SLÄCKA (kort `cover-title-cannot-be-hidden`).
//
// Calle 2026-09-05, goatlane: hans logotyp BÄR varumärkesnamnet som ordmärke,
// så omslaget skrev "GOATLANE" två gånger — en som logga, en som titel. Att
// tömma titelfältet hjälpte inte: `FrontCoverContent.jsx` läste
// `frontTitle || brandName || companyName`, alltså föll en tom titel TILLBAKA
// på varumärkesnamnet. Titeln var den enda texten på omslaget som inte gick
// att ta bort — eyebrow och baksidans rubrik använder båda `??` och kan tömmas.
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
  await page.locator('[data-page][data-special-page-id="page_front"]').first().click({ force: true });
  await expect(page.locator('[data-toggle="includeTitle"]')).toBeVisible({ timeout: 10_000 });
}

/** Titelns renderade text på omslaget — tom sträng när noden inte finns. */
function coverTitleText(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[data-page][data-special-page-id="page_front"] [data-element-id="front-title"]');
    return el ? (el.textContent || '').trim() : '';
  });
}

test('titeln syns som förut när växeln är på — inget befintligt omslag ändras', async ({ page }) => {
  await openCoverInspector(page);
  await expect(page.locator('[data-toggle="includeTitle"]')).toHaveText(/on/i);
  expect(await coverTitleText(page)).not.toBe('');
});

test('växeln av tar bort titeln från omslaget', async ({ page }) => {
  await openCoverInspector(page);
  expect(await coverTitleText(page)).not.toBe('');

  await page.locator('[data-toggle="includeTitle"]').click();
  await expect(page.locator('[data-toggle="includeTitle"]')).toHaveText(/off/i);
  await expect.poll(() => coverTitleText(page), { timeout: 10_000 }).toBe('');
});

test('att slå på igen ger tillbaka titeln — släckning är förstörelsefri', async ({ page }) => {
  await openCoverInspector(page);
  const before = await coverTitleText(page);
  expect(before).not.toBe('');

  await page.locator('[data-toggle="includeTitle"]').click();
  await expect.poll(() => coverTitleText(page), { timeout: 10_000 }).toBe('');

  await page.locator('[data-toggle="includeTitle"]').click();
  await expect.poll(() => coverTitleText(page), { timeout: 10_000 }).toBe(before);
});

test('växeln överlever en omladdning — den är dokumentdata, inte UI-state', async ({ page }) => {
  await openCoverInspector(page);
  await page.locator('[data-toggle="includeTitle"]').click();
  await expect.poll(() => coverTitleText(page), { timeout: 10_000 }).toBe('');

  await page.reload();
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);
  // 🔑 Det här är hela skillnaden mot en gruppering som bara låg i UI-state
  // (`grouping-is-document-data`): en släckt titel som kommer tillbaka vid
  // omladdning är inte släckt, den är gömd tills nästa gång.
  expect(await coverTitleText(page)).toBe('');
});
