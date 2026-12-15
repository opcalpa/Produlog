import { test, expect } from './fixtures.js';
import { goToCrumb } from './contentPopover';

// De fem kontrollerna som stängde spec §9:s tio luckor (korten `tpl-*`,
// 2026-08-31). Grinden i `tests/unit/templateParity.test.js` bevisar att
// nyckeln HAR en kontroll; det här beviset är att en människa kan nå den och
// att sidan ändrar sig när hon rör den.
//
// 🔑 Varje kontroll markeras via det objekt den hör till, aldrig via en
// hjälpkrok. Det är hela poängen med Handarbetsgrinden: hittar inte testet
// kontrollen genom att klicka på saken, gör inte användaren det heller.
// (Kortets delar låg först BARA i CardBody — kortnoden är täckt av sina barn
// och gick inte att klicka på. Testet fångade det.)

const NAME = '[data-page] [data-role="productName"]';
const COVER = '[data-role="cover"]';
// 🔑 `data-panel-title` märker RUBRIKRADEN, inte panelkroppen — att scopa
// sökningar till den ger noll träffar (kostade en runda 2026-08-31). Panelernas
// innehåll söks på sidnivå, precis som panel-identity.spec.js gör.

async function openDemoCatalog(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pl-analytics-consent', 'denied');
      // "Try this"-rutan är ett flytande lager som fångar klick på
      // panelsektionerna under sig. Den tystas som en användare tystar den
      // (samma dismissedAt-fält som × skriver), inte med force-klick — annars
      // testar vi en yta ingen människa kan nå.
      const quiet = { dismissedAt: Date.now(), shown: 3, tried: false };
      localStorage.setItem('pl-plg', JSON.stringify({
        milestones: {},
        cards: { 'share-link': quiet, 'drag-field': quiet, 'save-template': quiet,
                 'add-object-to-page': quiet, 'card-text-scale': quiet, 'name-case': quiet },
      }));
    } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(NAME).count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

/** textTransform på varje renderat produktnamn. */
const nameCases = (page) =>
  page.$$eval(NAME, (nodes) => nodes.map((n) => getComputedStyle(n).textTransform));


/** Sedan 2026-12-15 ligger det ovanliga under Mer (dörrformen, kort insp-what-then-how). */
async function openMore(page, id) {
  const more = page.locator(`[data-insp-more="${id}"]`);
  await expect(more).toBeVisible({ timeout: 10_000 });
  if (!(await more.evaluate((d) => d.open))) await more.locator('> summary').click();
}

test.describe('skiftläge, spärr och opacitet (tpl-name-transform-control)', () => {
  test('ABC skriver ALLA namn i versaler — och "As written" tar tillbaka dem', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(NAME).first().click();

    const seg = page.getByRole('button', { name: 'ABC', exact: true });
    await expect(seg, 'skiftlägesrutan ska finnas på produktnamnet').toBeVisible({ timeout: 10_000 });

    await seg.click();
    await expect.poll(() => nameCases(page), { timeout: 10_000 })
      .toEqual(expect.arrayContaining(['uppercase']));
    const upper = await nameCases(page);
    expect(upper.length, 'flera namn ska renderas').toBeGreaterThan(1);
    expect(new Set(upper), 'ALLA namn, inte bara det markerade').toEqual(new Set(['uppercase']));

    // Vägen TILLBAKA är hela poängen: sex mallar skrev versaler utan återväg.
    await page.getByRole('button', { name: 'As written', exact: true }).click();
    await expect.poll(async () => new Set(await nameCases(page)).size, { timeout: 10_000 }).toBe(1);
    expect(new Set(await nameCases(page))).toEqual(new Set(['none']));
  });

  test('kontrollerna erbjuds bara där renderaren läser nyckeln', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(NAME).first().click();
    const panel = page;
    await expect(panel.getByText(/^Case$/i)).toBeVisible({ timeout: 10_000 });
    await openMore(page, 'text-more');
    // Namnet har spärr men INGEN opacitet — descStyle äger opaciteten.
    await expect(panel.getByText(/^Letter$/i)).toBeVisible();
    await expect(panel.getByText(/^Opacity$/i)).toHaveCount(0);
  });

  test('spärren visar em, inte px — de två enheterna konverteras aldrig tyst', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(NAME).first().click();
    await openMore(page, 'text-more');
    const panel = page;
    await expect(panel.getByText(/^Letter$/i)).toBeVisible({ timeout: 10_000 });
    // Mallens eget värde ska läsas TILLBAKA, inte visas som noll.
    await expect(panel.getByText(/^\d+\.\d\d em$|^\d+\.\d\dem$/)).toBeVisible();
  });
});

test.describe('omslagsväljaren (tpl-cover-archetypes-selectable)', () => {
  test('de tre kompositioner mallarna redan renderade går nu att välja', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(COVER).first().click({ position: { x: 12, y: 12 } });

    const panel = page;
    for (const label of [/Type-led/i, /Band at the bottom/i, /Framed type/i]) {
      await expect(panel.getByText(label).first(), `${label} ska gå att välja`)
        .toBeVisible({ timeout: 10_000 });
    }
  });

  test('placeringen säger rakt ut att den flyttar fler sidor än omslaget', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(COVER).first().click({ position: { x: 12, y: 12 } });
    const panel = page;
    await expect(panel.getByText(/^Alignment$/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(panel.getByText(/Also applies to Contents, Collection and the back cover/i)).toBeVisible();
  });
});

test.describe('kortets delar (tpl-card-anatomy-toggles)', () => {
  test('nås via kortets TEXT — kortnoden är täckt av sina barn', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(NAME).first().click();
    await openMore(page, 'text-more');
    const panel = page;
    // Antingen växlarna (rutnätsläge) eller raden som säger var de bor. Det som
    // ALDRIG får hända är tystnad: då finns förmågan inte.
    //
    // Sedan 2026-11-05 (kort `insp-text-body-declutter`) är "säga var de bor"
    // en title på "Kortets texter" i stället för ett synligt stycke i varje
    // textval (ui-proffs regel 16: mekanik bakom ⓘ). Fortfarande aldrig tyst.
    const parts = panel.getByText(/CARD PARTS|KORTETS DELAR/i).first();
    const where = panel.locator('[data-insp-card-text] > summary[title]');
    await expect(parts.or(where), 'kortets delar ska antingen gå att nå eller säga var de bor')
      .toBeVisible({ timeout: 10_000 });
    if (await where.isVisible()) {
      await expect(where).toHaveAttribute('title', /(kicker|överraden)/i);
    }
  });
});

test.describe('accentfärgen (tpl-accent-swatch)', () => {
  test('har en egen ruta i Hela katalogen ▸ Format, inte bara en paketerad palett', async ({ page }) => {
    await openDemoCatalog(page);

    // Format bor i inspektorns rot (kort `insp-root-design`): första
    // brödsmulan "Hela katalogen" tar dit, sedan sektionen Format.
    const rootCrumb = page.locator('[data-panel-title="selection"] [data-crumb="catalog"]');
    if (await rootCrumb.count()) await goToCrumb(page, 'catalog');
    await page.locator('[data-look-door="colours"]').click();
    await openMore(page, 'colours-more');
    // Grupperna är ett dragspel: rubriken syns, raderna inte förrän den fälls
    // ut ([[reference_e2e_panel_traps]], "en sektion öppen i taget"). Accenten
    // ligger under Sidbakgrund, precis där kortet placerade den.
    await expect(page.getByText(/recurring colour on covers and details/i)).toBeVisible();
  });
});

test.describe('bildbehandling för alla sidor (tpl-treatment-all-pages)', () => {
  test('Color-popupen har ett alla-läge som döljer det som bara finns per bild', async ({ page }) => {
    await openDemoCatalog(page);
    await page.locator(COVER).first().click({ position: { x: 12, y: 12 } });

    const panel = page;
    const color = panel.getByRole('button', { name: 'Color', exact: true });
    await expect(color).toBeVisible({ timeout: 10_000 });
    await color.click();

    await expect(page.getByRole('button', { name: 'This image', exact: true })).toBeVisible();
    const all = page.getByRole('button', { name: 'All pages', exact: true });
    await expect(all).toBeVisible();
    await all.click();

    // Sepia och Cool har inget katalogbrett värde; finreglagen är per bild.
    await expect(page.getByRole('button', { name: 'Sepia', exact: true })).toHaveCount(0);
    await expect(page.getByText('Saturation', { exact: true })).toHaveCount(0);
    // Det som FINNS ska fortfarande finnas.
    await expect(page.getByRole('button', { name: 'B&W', exact: true })).toBeVisible();
  });
});
