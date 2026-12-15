import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Vakten för inspektorns textkropp (kort `insp-text-body-declutter` +
// `insp-scope-one-line`, Calle 2026-11-05: "inspektorn har såå mycket detaljer").
//
// MÄTT FÖRE (Maja, produktnamn valt): 36 synliga textrader, 20 reglage, 5
// hjälpstycken. EFTER: 20 / 15 / 0. Gränserna nedan ger lite luft men fångar
// en panel som växer tillbaka. Räkningen är samma skript som mätningen, och
// den använder checkVisibility(): Chrome ger innehåll i en STÄNGD <details>
// höjd, så getBoundingClientRect ensam räknar det dolda som synligt.
//
// Ingen funktion försvann: varje borttaget stycke finns kvar som title, och
// varje hopfälld grupp går att fälla upp. Testet bevisar båda.

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';
const NAME = '[data-page] [data-role="productName"]';

async function openDemoCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

function countInspector(page) {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-panel-title="selection"]')?.parentElement;
    if (!panel) return null;
    const vis = (e) => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })
      && e.getBoundingClientRect().height > 0;
    // Smulorna i rubrikraden är vägar, inte reglage: de räknas inte.
    const controls = [...panel.querySelectorAll('button,select,input,[role=slider],summary')].filter((e) => vis(e) && !e.closest('[data-crumbs]')).length;
    let rows = 0;
    const w = document.createTreeWalker(panel, NodeFilter.SHOW_ELEMENT);
    let n;
    // Rubrikraden är EN rad, också när den bär brödsmulor (kort
    // `inspector-layer-ladder`): varje led är en egen knapp men raden är en.
    const crumbs = panel.querySelector('[data-crumbs]');
    if (crumbs && vis(crumbs)) rows += 1;
    while ((n = w.nextNode())) {
      if (crumbs && crumbs.contains(n)) continue;
      const txt = [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join('').trim();
      if (txt && vis(n)) rows += 1;
    }
    const helpers = [...panel.querySelectorAll('div,p')]
      .filter((e) => vis(e) && parseFloat(getComputedStyle(e).fontSize) <= 9
        && e.textContent.trim().length > 40 && !e.querySelector('button,summary'))
      .map((e) => e.textContent.trim().slice(0, 60));
    return { controls, rows, helpers };
  });
}

test('ett valt produktnamn ger en panel man ser på en gång: få rader, inga hjälpstycken', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator(NAME).first().click();
  await expect(page.locator('[data-insp-scope]')).toBeVisible({ timeout: 10_000 });

  const c = await countInspector(page);
  expect(c.rows, 'synliga textrader (före: 36)').toBeLessThanOrEqual(24);
  expect(c.controls, 'synliga reglage (före: 20)').toBeLessThanOrEqual(17);
  expect(c.helpers, 'inga synliga hjälpstycken (före: 5)').toEqual([]);
});

test('räckvidden står på domraden, och förklaringen finns kvar som title', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator(NAME).first().click();

  const scope = page.locator('[data-insp-domrow] [data-insp-scope]');
  await expect(scope, 'segmentet ska stå på samma rad som namnet').toBeVisible({ timeout: 10_000 });
  await expect(scope).toHaveAttribute('data-insp-scope', 'global');
  await expect(scope).toHaveAttribute('title', /.{20,}/);
  await scope.click();
  const row = page.locator('[data-insp-domrow] [data-insp-scope-row]');
  await expect(row.locator('[data-scope-value="global"]')).toHaveAttribute('title', /.{20,}/);
  await expect(row.locator('[data-scope-value="override"]')).toHaveAttribute('title', /.{20,}/);
});

test('Kort/Rad är en rad under Bara detta, inte en sektion under Alla', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator(NAME).first().click();
  await expect(page.locator('[data-insp-scope]')).toBeVisible({ timeout: 10_000 });

  await expect(page.locator('[data-product-format]'), 'under Alla syns undantaget inte (produkten följer mönstret)').toHaveCount(0);

  await page.locator('[data-insp-scope]').click();
  await page.locator('[data-scope-value="override"]').click();
  const line = page.locator('[data-product-format]');
  await expect(line).toBeVisible();
  await expect(line).toHaveText(/(row|rad)/i);

  // Klicket gör det raden säger: produkten blir en rad, och raden byter till
  // vägen tillbaka.
  await line.click();
  await expect(line).toHaveAttribute('data-product-format', 'row');
  await expect(line).toHaveText(/(card|kort)/i);

  // Undantaget syns även under Alla, så det alltid går att föra tillbaka.
  await page.locator('[data-insp-scope]').click();
  await page.locator('[data-scope-value="global"]').click();
  await expect(page.locator('[data-product-format]')).toBeVisible();
});

test('Kortets texter är hopfälld, summaryn säger läget, och allt finns kvar inuti', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator(NAME).first().click();
  const more = page.locator('[data-insp-more="text-more"]');
  await expect(more).toBeVisible({ timeout: 10_000 });
  if (!(await more.evaluate((d) => d.open))) await more.locator('> summary').click();

  const group = page.locator('[data-insp-card-text]');
  await expect(group).toBeVisible({ timeout: 10_000 });
  expect(await group.evaluate((d) => d.open), 'stängd som standard').toBe(false);
  await expect(group.locator('summary')).toHaveText(/100\s*%/);

  await group.locator('summary').click();
  await expect(page.locator('[data-card-text="larger"]')).toBeVisible();
  await expect(page.locator('[data-seg="card-text-uniform"]')).toBeVisible();
});

// Kort `insp-section-body-declutter`: kategorirubrikens kropp var 49 rader /
// 29 reglage / 3 stycken i rutnätet. Titel, Beskrivning, Produkterna och Gör
// kapitlet mer är nu hopfällda grupper som bär läget i rubriken.
test('en vald kategorirubrik ger en kort kropp: hopfällda grupper, inga stycken', async ({ page }) => {
  await openDemoCatalog(page);
  const select = page.locator('[data-group-by-select]');
  await openContentPopover(page, 'chapters');
  await expect(select).toBeVisible({ timeout: 15_000 });
  await select.selectOption(await select.locator('option').nth(1).getAttribute('value'));
  // Stäng rutan: den hänger över katalogen där kapitelrubriken ska klickas.
  await page.keyboard.press('Escape');
  const band = page.locator('[data-page] [data-role="sectionTitle"]').first();
  await expect(band).toBeVisible({ timeout: 30_000 });
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await expect(page.locator('[data-insp-section="sectionTitle"]')).toBeVisible({ timeout: 10_000 });

  const c = await countInspector(page);
  expect(c.rows, 'synliga textrader (före: 49)').toBeLessThanOrEqual(26);
  // Fables mål var ≤ 16; mätt efter svepet: 18 = sju miniatyrer (hjälten),
  // Stil/Uppgifter, tre växlar, Data-länken, fyra hopfällda grupper och
  // Dölj-raden. Varje kvarvarande reglage är en egen handling; att nå 16
  // kräver att en av dem flyttar (t.ex. Tunna kapitel in i Presentation).
  // 20 sedan 2026-12-13: flikarna Vad visas och Utseende (kort insp-what-then-how,
  // förslag A, Calles ja). Taket sjunker igen när Stil/Uppgifter försvinner (steg b).
  expect(c.controls, 'synliga reglage (före: 29)').toBeLessThanOrEqual(20);
  expect(c.helpers, 'inga synliga hjälpstycken (före: 3)').toEqual([]);

  // Inget försvann: Titel fälls upp och bär sina reglage.
  const title = page.locator('[data-insp-section="sectionTitle"]');
  await expect(title.locator('summary')).toHaveText(/\d/);
  await title.locator('summary').click();
  await expect(title.locator('input[type="range"]')).toBeVisible();
});

// Kort `insp-helpers-to-title-sweep`: hjälpstyckena blev ⓘ/title — flyttade,
// inte raderade.
test('en vald produktbild visar inga hjälpstycken, förklaringen finns som title', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator('[data-page] [data-role="productImage"]').first().click({ force: true });
  await expect(page.locator('[data-panel-title="selection"]')).toContainText(/›/, { timeout: 10_000 });
  const c = await countInspector(page);
  expect(c.helpers).toEqual([]);
  await expect(page.locator('[data-hint-mark]').first()).toHaveAttribute('title', /.{20,}/);
});
