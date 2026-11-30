import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Ibockat fält = renderat fält. Alltid. (Kort `card-fields-checkbox-truth`.)
//
// Calle 2026-08-27, Nordbrenn/Luxury Noir: Main + Name + SKU + Material + Light
// source ibockade i Product info → kortet visade BARA namnet. Roten var att
// `cardDensity: 'minimal'` — sex av elva mallar — inte var en förinställning
// utan ett FILTER i renderaren: `resolveMinimalFieldOrder` returnerade
// [namn, pris] och kastade allt annat. Kryssrutepanelen visste ingenting om det.
//
// Testet är RÖTT före fixen: `col-h4` (Material) fanns inte i DOM:en alls.

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';
const MATERIAL = '[data-page] [data-element-id$="::col-h4"]';       // Material
const LIGHT_SOURCE = '[data-page] [data-element-id$="::col-h5"]';   // Light source

async function openNordbrennCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('nordbrenn', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
  // Seeden hydrerar i flera steg; kolumnvalet är det SISTA som sätter sig. Att
  // klicka i panelen innan dess togglar mot en annan kolumnuppsättning.
  await expect.poll(
    () => page.locator('[data-page] [data-element-id*="::col-"]').count(),
    { timeout: 30_000 },
  ).toBeGreaterThan(0);
}

/**
 * Gå IN i Product info-vyn.
 *
 * 🔑 VARKEN `count()` ELLER `:visible` DUGER SOM GRIND. Kolumnraderna finns i
 * DOM:en även från sidomenyns hopfällda lista, och de rapporterar en storlek
 * (offsetWidth ≠ 0) trots att de är bortscrollade i sin overflow-container.
 * Mätt: `elementFromPoint` mitt på deras kryssrutor gav
 * `DIV.sidebar-scroll` — containern, inte rutan. Ett test som togglade dem
 * klickade alltså i tomma luften och blev grönt på fel sak.
 *
 * Drill-in-vyn känns igen på `[data-column-filter]`, som bara den bär.
 */
async function openProductInfo(page) {
  if (await hittableBox(page, 'Material')) return;
  await openContentPopover(page, 'info');
  await expect.poll(() => hittableBox(page, 'Material'), { timeout: 10_000 }).toBe(true);
}

/**
 * Finns en kryssruta för `label` som en PEKARE faktiskt når?
 *
 * Sidomenyn och drill-in-vyn renderar SAMMA komponent, så både `:visible` och
 * ett data-fäste matchar båda. Den enda skillnad som betyder något är den som
 * användaren märker: träffar `elementFromPoint` mitt på rutan rutan själv?
 * I sidomenyns hopfällda lista ger den `DIV.sidebar-scroll` — raden har en
 * storlek men är bortscrollad i sin overflow-container.
 */
function hittableBox(page, label) {
  return page.evaluate((text) => {
    const rows = [...document.querySelectorAll('[data-column-filter] [data-column-index]')];
    return rows.some((row) => {
      if (!new RegExp(`(^|[^a-zA-Z])${text}`).test(row.textContent || '')) return false;
      const box = row.querySelector('input[type=checkbox]');
      if (!box) return false;
      // Rulla FRAM raden först — en människa gör det också, och utan det beror
      // träffbarheten på viewporthöjden: testet var grönt lokalt och rött i CI
      // (smoke 2026-08-28) enbart för att raden låg under vikningen där.
      box.scrollIntoView({ block: 'center' });
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === box;
    });
  }, label);
}

/**
 * Bocka i/ur en kolumn i Product info.
 *
 * KLICK, inte `check()`/`uncheck()`: rutan är kontrollerad med `checked={false}`
 * och flyttar raden mellan den valda och den ovalda listan vid onChange. Noden
 * Playwright väntar på blir alltså aldrig `checked` — den byts ut. Att invänta
 * EFFEKTEN (fältet på kortet) är ändå det testet handlar om.
 */
async function toggleColumn(page, label) {
  await openProductInfo(page);

  // 🔑 KLICKA DEN RUTA EN MÄNNISKA NÅR, och bekräfta att den finns. Playwrights
  // eget click() — även med force — togglade inte: rutan är kontrollerad
  // (`checked={false}`, raden byter lista vid onChange) och panelen ritas om,
  // så den syntetiska händelsen nådde aldrig React. Mätt: raden stod kvar som
  // `checked: false` efter force-klicket. Elementets egen .click() i sidan gör
  // det React lyssnar på — och träffbarheten mäts separat, så testet inte kan
  // bli grönt på en ruta ingen kan peka på (fältgreppets läxa 2026-08-26).
  const clicked = await page.evaluate((text) => {
    const rows = [...document.querySelectorAll('[data-column-filter] [data-column-index]')];
    for (const row of rows) {
      if (!new RegExp(`(^|[^a-zA-Z])${text}`).test(row.textContent || '')) continue;
      const box = row.querySelector('input[type=checkbox]');
      if (!box) continue;
      // Se kommentaren i hittable(): rulla fram raden innan träffbarheten mäts.
      box.scrollIntoView({ block: 'center' });
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== box) continue;
      box.click();
      return true;
    }
    return false;
  }, label);
  expect(clicked, `${label}: kryssrutan ska gå att träffa med pekaren`).toBe(true);

  // Kortet ritas om via storen.
  await expect.poll(
    () => page.locator('[data-page] [data-element-id*="::col-"]').count(),
    { timeout: 15_000 },
  ).toBeGreaterThan(0);
}

test('ett ibockat fält renderas på kortet — även på en minimal mall', async ({ page }) => {
  await openNordbrennCatalog(page);

  await toggleColumn(page, 'Material');
  await toggleColumn(page, 'Light source');

  // Fälten måste finnas SOM EGNA OBJEKT, inte som lös text: varje fält behåller
  // sitt data-element-id även när de delar meta-rad, annars går de inte att
  // markera eller styla var för sig.
  await expect(page.locator(MATERIAL).first(), 'Material ska synas på kortet')
    .toBeVisible({ timeout: 15_000 });
  await expect(page.locator(LIGHT_SOURCE).first(), 'Light source ska synas på kortet')
    .toBeVisible({ timeout: 15_000 });

  // …och de ska ligga på EN rad, inte som fyra staplade. Det är skillnaden
  // mellan "mallen formar" och "mallen filtrerar".
  const sameLine = await page.evaluate(() => {
    const m = document.querySelector('[data-page] [data-element-id$="::col-h4"]');
    const l = document.querySelector('[data-page] [data-element-id$="::col-h5"]');
    if (!m || !l) return null;
    return m.closest('[data-card-meta-line]') !== null
      && m.closest('[data-card-meta-line]') === l.closest('[data-card-meta-line]');
  });
  expect(sameLine, 'de extra fälten ska dela EN meta-rad').toBe(true);
});

test('att bocka UR ett fält tar bort det igen — kryssrutan är sanningen åt båda håll', async ({ page }) => {
  await openNordbrennCatalog(page);

  await toggleColumn(page, 'Material');
  await expect(page.locator(MATERIAL).first()).toBeVisible({ timeout: 15_000 });

  await toggleColumn(page, 'Material');

  await expect.poll(() => page.locator(MATERIAL).count(), { timeout: 15_000 }).toBe(0);
});

test('namnet och priset behåller sina EGNA rader — meta-raden får inte svälja dem', async ({ page }) => {
  await openNordbrennCatalog(page);
  await toggleColumn(page, 'Material');

  const inMeta = await page.evaluate(() => {
    const name = document.querySelector('[data-page] [data-element-id$="::name"]');
    return name ? name.closest('[data-card-meta-line]') !== null : null;
  });
  expect(inMeta, 'produktnamnet ska aldrig hamna i meta-raden').toBe(false);
});
