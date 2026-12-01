import { test, expect } from './fixtures';
import { goToPlace, openLadder } from './contentPopover';
import { SECTION_STYLES } from '../../src/lib/sectionStyles';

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

  await goToPlace(page, 'catalog');
  await page.getByRole('button', { name: /^Layout$/i }).first().click();
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();
  await expect.poll(() => page.locator('[data-page] th[data-role="tableColumnHeader"]').count(), { timeout: 30_000 }).toBeGreaterThan(1);

  // Gruppera på första kategorikolumnen. StyleGroup är KOLLAPSAD som default
  // (panelControls:195, `defaultOpen = false`) — fälla 4 i
  // reference_e2e_panel_traps: sektionen måste öppnas först, annars finns
  // kryssrutan inte i DOM:en alls.
  // Editorn öppnar på Hela katalogen (kort `insp-root-as-start`): Gruppera efter bor i Produktsidor.
  await openLadder(page);
  await page.locator('[data-ladder] [data-rung="page"]').click();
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

  // Presentationen är BILDER, inte ord (kort `category-style-visual-thumbs`) —
  // "Editorial" och "Overlay" säger ingenting förrän man provat dem.
  // Antalet läses ur REGISTRET, inte som en siffra i testet: en ny karaktär ska
  // fällas av föräldralösvakten i layoutThumbs.test.js, inte här (5 → 7 när
  // Regeln och Numret tillkom 2026-09-02).
  const picker = page.locator('[data-layout-picker="section-style"]');
  await expect(picker).toBeVisible({ timeout: 15_000 });
  await expect(picker.locator('[data-layout-option]')).toHaveCount(SECTION_STYLES.length);
  await expect(picker.locator('[data-layout-option] svg').first()).toBeVisible();
});

test('bild och beskrivning går att släcka — och gallringen slår bibliotekets uppslag', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await expect(page.locator('[data-layout-picker="section-style"]')).toBeVisible({ timeout: 15_000 });

  // Sätt en BILDBÄRANDE karaktär först: Maja-seeden kör warm-sand, som sedan
  // Fable-domen defaultar till `banner` — en ren färgyta utan miniatyr i
  // tabell-läget. Testet ska mäta gallringen, inte mallens default.
  await page.locator('[data-layout-picker="section-style"] [data-layout-option="inline"]').click();
  await expect(band.locator('img')).toHaveCount(1, { timeout: 15_000 });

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

  // DATA-fliken bär redan hela redigeringen: namn, bild och beskrivning.
  // Länken är en genväg, aldrig en kopia — två ytor som skriver samma fält är
  // där paritetsdriften föds.
  await expect(page.getByPlaceholder(/Shown under the category name/i)).toBeVisible({ timeout: 15_000 });

  // Bilden låg tidigare i ett EGET block här med ett naket "Paste image
  // URL"-fält. Det blocket var en KOPIA av canvasens bildmeny, i ett annat
  // skal och med ett annat urval (det saknade biblioteket, menyn saknade
  // adressfältet) — kortet `image-picker-one-shell`. Nu är det samma
  // komponent, och testet frågar därför efter GESTERNA, inte efter ett
  // särskilt fält: det är gesterna som är löftet till användaren.
  const picker = page.locator('[data-image-picker="category-image"]');
  await expect(picker).toBeVisible();
  await picker.click();
  for (const gesture of ['library', 'upload', 'url']) {
    await expect(page.locator(`[data-image-picker-action="${gesture}"]`)).toBeVisible({ timeout: 10_000 });
  }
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

// ── KARAKTÄRERNA (Fable-domen 2026-09-02, specens §8) ──────────────────────
//
// Testerna nedan mäter KOMPOSITION, inte höjd. Höjdtestet ovan var grönt hela
// tiden medan Calle såg fyra likadana band — det fångade aldrig att
// kompositionen var identisk. En karaktär = ETT dominant element, och det som
// gör den till en egen karaktär är vad den BÄR respektive VÄGRAR bära.

test('Regeln bär en hårlinje och INGEN bild — tomrummet är dominant', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await page.locator('[data-layout-picker="section-style"] [data-layout-option="rule"]').click();

  await expect(band.locator('img')).toHaveCount(0, { timeout: 15_000 });
  const borderTop = await band.locator('> div').first().evaluate((el) => getComputedStyle(el).borderTopWidth);
  expect(borderTop).not.toBe('0px');
});

test('Numret bär kapitlets siffra och INGEN bild — och räknar över kapitlen', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await page.locator('[data-layout-picker="section-style"] [data-layout-option="numbered"]').click();

  await expect(band.locator('img')).toHaveCount(0, { timeout: 15_000 });
  await expect(band).toContainText(/^\s*01/, { timeout: 15_000 });
  // Siffran är kapitlets PLATS i läsordningen, inte ett fält i datan — så
  // nästa kapitel måste bära 02. Ett konstant "01" vore en dekoration.
  await expect(page.locator(BAND).nth(1)).toContainText(/^\s*02/, { timeout: 15_000 });
});

test('Typen är obviously larger, inte marginellt — och bildlös', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });

  const titleSize = async () => band.locator('span').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await page.locator('[data-layout-picker="section-style"] [data-layout-option="inline"]').click();
  await expect.poll(titleSize, { timeout: 15_000 }).toBeGreaterThan(0);
  const small = await titleSize();

  await page.locator('[data-layout-picker="section-style"] [data-layout-option="editorial"]').click();
  // Källan: hierarki ska vara "obviously larger … not marginally so". Vårt
  // gamla steg var 1,15× — därför kräver testet minst 1,8×.
  await expect.poll(titleSize, { timeout: 15_000 }).toBeGreaterThan(small * 1.8);
  await expect(band.locator('img')).toHaveCount(0);
});

test('en bildlös karaktär visar SKÄLET, inte en växel som inte gör något', async ({ page }) => {
  await openTableCatalog(page);
  const band = page.locator(BAND).first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });

  // Med bild-bärande karaktär finns växeln.
  await page.locator('[data-layout-picker="section-style"] [data-layout-option="inline"]').click();
  await expect(page.locator('[data-toggle="section-show-image"]')).toBeVisible({ timeout: 15_000 });

  // Med bildlös karaktär är den BORTA och ersatt av skälet — en växel som
  // ignoreras tyst är kryssrutan som ljög (2026-08-28).
  await page.locator('[data-layout-picker="section-style"] [data-layout-option="rule"]').click();
  await expect(page.locator('[data-toggle="section-show-image"]')).toHaveCount(0, { timeout: 15_000 });
  // Skälet står kvar, nu som en rad med ⓘ och hela förklaringen som title
  // (kort `insp-section-body-declutter`: inga stycken i kroppen).
  const why = page.locator('[data-section-imageless]');
  await expect(why).toBeVisible();
  await expect(why).toHaveAttribute('title', /bär ingen bild med avsikt|carries no image on purpose/i);
});
