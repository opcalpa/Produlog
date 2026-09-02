import { test, expect } from './fixtures';

// Kapitelbandet i TABELL-läget ska gå att ta i (kort `table-category-band-selectable`).
//
// Calle 2026-09-02: "I table mode går det inte att editera Category header som
// enskilt objekt i Inspectorn." Mätt: grupp-raden bar bara `data-style-target`
// (gamla klick-till-stilsektion) och saknade `data-element-id`, som selektionen
// letar efter — objektkontraktet hade gett överraden ett objekt i KORTEN och
// kolumnrubriken ett i TABELLEN, men grupp-raden i tabellen föll mellan.

const BAND = '[data-page] [data-role="sectionTitle"]';

// Uppställningen görs SOM EN ANVÄNDARE (samma väg field-grip-drag.spec redan
// dokumenterar: window.__produlogDev finns bara på /__preview-fixturen, och den
// renderar bare-läget utan inspektor). Maja-seeden har varken gruppering eller
// tabell-läge påslaget, så båda slås på här — annars finns inget band att ta i.
async function openTableCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);

  await page.getByRole('button', { name: /^Design$/i }).first().click();
  await page.getByRole('button', { name: /^Layout$/i }).first().click();
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();
  await expect.poll(() => page.locator('[data-page] th[data-role="tableColumnHeader"]').count(), { timeout: 30_000 }).toBeGreaterThan(1);

  // Gruppera på första kategorikolumnen. StyleGroup är KOLLAPSAD som default
  // (panelControls:195, `defaultOpen = false`) — fälla 4 i
  // reference_e2e_panel_traps: sektionen måste öppnas först, annars finns
  // kryssrutan inte i DOM:en alls.
  await page.getByRole('button', { name: /^(Gruppera efter|Group by)$/i }).first().click();
  // force: en kontrollerad kryssruta togglas av React, och etiketten ligger
  // ovanpå rutan (fälla 2 i samma anteckning).
  await page.locator('[data-groupby-col]').first().click({ force: true });
  await expect.poll(() => page.locator(BAND).count(), { timeout: 30_000 }).toBeGreaterThan(0);
}

test('bandet i tabell-läget bär samma objekt-id som i kort-läget', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });

  // Delad eid mellan lägena är hela poängen: overrides följer med vid
  // lägesbyte i stället för att bli två sanningar om samma kapitel.
  await expect(band).toHaveAttribute('data-element-id', /^cat-(cat|sub)::/);
});

test('ett klick på bandet öppnar dess egen inspektor — med tumnaglar, inte ord', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });

  // Presentationen är fem BILDER (kort `category-style-visual-thumbs`) —
  // "Editorial" och "Overlay" säger ingenting förrän man provat dem.
  const picker = page.locator('[data-layout-picker="section-style"]');
  await expect(picker).toBeVisible({ timeout: 15_000 });
  await expect(picker.locator('[data-layout-option]')).toHaveCount(5);
  await expect(picker.locator('[data-layout-option] svg').first()).toBeVisible();
});

test('bild och beskrivning går att släcka — och gallringen slår bibliotekets uppslag', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await expect(page.locator('[data-layout-picker="section-style"]')).toBeVisible({ timeout: 15_000 });

  // Utgångsläget: demo-seeden har både kategoribild och beskrivning.
  await expect(band.locator('img')).toHaveCount(1);

  // 🔑 Regressionsvakten. Fram till 2026-09-02 gjorde BÅDA renderarna
  // `libraryCategoryImage || row.categoryImage`, så en blankad cell slogs ut av
  // bibliotekets uppslag och "Visa bild" dolde ingenting alls — LayoutPanels
  // Img-knapp hade ljugit sedan den byggdes. Maja-seedens kategoribilder kommer
  // ur biblioteket, alltså är just det här fallet det som föll.
  await page.locator('[data-toggle="section-show-image"]').click();
  await expect(band.locator('img')).toHaveCount(0, { timeout: 15_000 });

  await page.locator('[data-toggle="section-show-description"]').click();
  await expect(band).not.toContainText(/slow morning rooms/i, { timeout: 15_000 });
});

test('växeln pekar vidare till DATA — där bilden och beskrivningen faktiskt skrivs', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await expect(page.locator('[data-layout-picker="section-style"]')).toBeVisible({ timeout: 15_000 });

  // "Visa beskrivning" säger att den KAN visas — men var skrivs den? Länken
  // är svaret, och den namnger destinationen så klicket inte är en gissning.
  const link = page.locator('[data-section-edit-data]');
  await expect(link).toBeVisible();
  await link.click();

  // DATA-fliken bär redan hela redigeringen: namn, bild (ladda upp ELLER
  // klistra in URL) och beskrivningen. Länken är en genväg, aldrig en kopia —
  // två ytor som skriver samma fält är där paritetsdriften föds.
  await expect(page.getByPlaceholder(/Shown under the category name/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByPlaceholder(/Paste image URL/i)).toBeVisible();
});

test('presentationen ändrar bandet PÅ RIKTIGT i tabell-läget', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  const picker = page.locator('[data-layout-picker="section-style"]');
  await expect(picker).toBeVisible({ timeout: 15_000 });

  // 🔑 Calle 2026-09-02: "styling options visas ju där i inspectorn men gör
  // ingen skillnad när Table-läget är inställt … den är alltid lika tjock."
  // Tabellvägen (usePagination → PreviewTable) fick aldrig categoryHeaderStyle;
  // bara kort-vägen läste den. Testet mäter TJOCKLEKEN, inte att knappen är
  // markerad — det var precis skillnaden mellan att se vald och att göra något.
  const heightOf = async () => (await band.boundingBox())?.height ?? 0;

  await picker.locator('[data-layout-option="inline"]').click();
  await expect.poll(heightOf, { timeout: 15_000 }).toBeGreaterThan(0);
  const inline = await heightOf();

  await picker.locator('[data-layout-option="editorial"]').click();
  await expect.poll(heightOf, { timeout: 15_000 }).toBeGreaterThan(inline);
});

test('Full Page erbjuds inte i tabell-läget — men skälet syns', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });

  // Handarbetsgrindens omvändning: valet kräver en sidbrytning vid varje
  // kapitel, och tabellens paginerare har ingen sådan notion. Blockerat med
  // synligt skäl slår en knapp som inte gör något.
  const full = page.locator('[data-layout-picker="section-style"] [data-layout-option="full-page"]');
  await expect(full).toBeDisabled();
  await expect(full).toHaveAttribute('title', /kort-läget|card layout/i);
});
