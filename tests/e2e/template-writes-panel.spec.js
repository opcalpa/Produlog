import { test, expect } from './fixtures';

// 🔑 MALLEN SKRIVER PANELEN, DEN SIMULERAR DEN INTE (Calle 2026-08-28).
//
// "Template UI ska alltid gå att spåra i hur inställningarna i panelerna är
// inställda" — en mall ska vara byggd precis som om en designer gjort katalogen
// för hand i verktyget. Annars ser användaren ett resultat panelen inte kan
// förklara, och det blir en backend/frontend-krock.
//
// Skiva 1 gjorde kryssrutan sann (ibockat = renderat). Det här är skiva 2:
// mallens egen avsikt hamnar i SAMMA kryssrutor, och kan ångras.

const CARD = '[data-page] [data-role="productCard"]';
const MATERIAL = '[data-page] [data-element-id$="::col-h4"]';   // Material

async function openNordbrennCatalog(page) {
  // "Try this"-rutan flyter över sidomenyn och fångar klick på Produktinfo
  // (Gruppera efter-raden sköt ned raderna under rutan, 2026-11-06). Tystas
  // som en användare tystar den, samma som tpl-controls.spec.
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pl-analytics-consent', 'denied');
      const quiet = { dismissedAt: Date.now(), shown: 3, tried: false };
      localStorage.setItem('pl-plg', JSON.stringify({
        milestones: {},
        cards: { 'share-link': quiet, 'drag-field': quiet, 'save-template': quiet,
                 'add-object-to-page': quiet, 'card-text-scale': quiet, 'name-case': quiet },
      }));
    } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('nordbrenn', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect.poll(
    () => page.locator('[data-page] [data-element-id*="::col-"]').count(),
    { timeout: 30_000 },
  ).toBeGreaterThan(0);
}

/** Gå IN i Product info-vyn. Se card-fields-truth.spec.js för varför count/:visible inte duger. */
/** Finns en ruta för `label` som en PEKARE når? Det avgör om drill-in-vyn är öppen. */
function hittable(page, label) {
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

async function openProductInfo(page) {
  if (await hittable(page, 'Material')) return;
  // Sidomenyn håller EN sektion öppen i taget, så ett besök i Design stänger
  // Innehåll. Gå tillbaka dit först.
  const content = page.locator('[data-sidebar-section="content"]');
  if ((await content.getAttribute('data-sidebar-open')) !== 'true') await content.click();
  await page.getByRole('button', { name: /Product info|Produktinfo/ }).first().click();
  await expect.poll(() => hittable(page, 'Material'), { timeout: 10_000 }).toBe(true);
}

/**
 * Är kolumnen ibockad? LÄSNING kräver ingen pekar-träffbarhet — bara klick gör
 * det (se clickBox). Sidomenyns lista och drill-in-vyn är samma komponent mot
 * samma store, så kryssläget är identiskt i båda; att kräva elementFromPoint
 * här gjorde bara testet skört när en rad hoppade mellan listorna.
 */
function checkedInPanel(page, label) {
  return page.evaluate((text) => {
    const rows = [...document.querySelectorAll('[data-column-filter] [data-column-index]')];
    for (const row of rows) {
      if (!new RegExp(`(^|[^a-zA-Z])${text}`).test(row.textContent || '')) continue;
      const box = row.querySelector('input[type=checkbox]');
      if (box) return box.checked;
    }
    return null;
  }, label);
}

function clickBox(page, label) {
  return page.evaluate((text) => {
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
}

test('ett mallbyte skriver Product info — och Ångra tar tillbaka både panelen och kortet', async ({ page }) => {
  await openNordbrennCatalog(page);

  await openProductInfo(page);

  // Utgångsläge: användaren har själv bockat i Material, och det syns.
  expect(await clickBox(page, 'Material'), 'Material ska gå att bocka i').toBe(true);
  await expect(page.locator(MATERIAL).first()).toBeVisible({ timeout: 15_000 });
  expect(await checkedInPanel(page, 'Material')).toBe(true);

  // Byt till Luxury Noir, vars designval är namn + pris. Mallsektionen ligger
  // under DESIGN, som är hopfälld — fästet är data-tour, inte etiketttexten.
  const design = page.locator('[data-sidebar-section="design"]');
  if ((await design.getAttribute('data-sidebar-open')) !== 'true') await design.click();
  await expect(design).toHaveAttribute('data-sidebar-open', 'true', { timeout: 10_000 });

  const section = page.locator('[data-tour="section-template"]');
  await expect(section).toBeVisible({ timeout: 10_000 });
  if ((await section.getAttribute('data-collapsible')) !== 'open') {
    await section.locator('button').first().click();
    await expect(section).toHaveAttribute('data-collapsible', 'open', { timeout: 10_000 });
  }
  const card = page.locator('[data-template-card="luxury-noir"]');
  await card.scrollIntoViewIfNeeded();
  await card.locator('button').first().click();
  await page.locator('[data-template-apply]').first().click();

  // 1. KORTET följer mallen…
  await expect.poll(() => page.locator(MATERIAL).count(), { timeout: 15_000 }).toBe(0);
  // 2. …och PANELEN säger samma sak. Det är hela poängen: inget osynligt val.
  await openProductInfo(page);
  await expect.poll(() => checkedInPanel(page, 'Material'), { timeout: 10_000 }).toBe(false);

  // 3. ETT Ångra tar tillbaka båda — mallbytet är en enda handling.
  await page.keyboard.press('Meta+z');
  await expect.poll(() => checkedInPanel(page, 'Material'), { timeout: 15_000 }).toBe(true);
  await expect(page.locator(MATERIAL).first(), 'kortet ska följa med tillbaka').toBeVisible({ timeout: 15_000 });
});
