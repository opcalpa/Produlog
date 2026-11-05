import { test, expect } from './fixtures';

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
    const controls = [...panel.querySelectorAll('button,select,input,[role=slider],summary')].filter(vis).length;
    let rows = 0;
    const w = document.createTreeWalker(panel, NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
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
  await expect(scope.locator('[data-scope-value="global"]')).toHaveAttribute('title', /.{20,}/);
  await expect(scope.locator('[data-scope-value="override"]')).toHaveAttribute('title', /.{20,}/);
});

test('Kort/Rad är en rad under Bara detta, inte en sektion under Alla', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator(NAME).first().click();
  await expect(page.locator('[data-insp-scope]')).toBeVisible({ timeout: 10_000 });

  await expect(page.locator('[data-product-format]'), 'under Alla syns undantaget inte (produkten följer mönstret)').toHaveCount(0);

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
  await page.locator('[data-scope-value="global"]').click();
  await expect(page.locator('[data-product-format]')).toBeVisible();
});

test('Kortets texter är hopfälld, summaryn säger läget, och allt finns kvar inuti', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator(NAME).first().click();

  const group = page.locator('[data-insp-card-text]');
  await expect(group).toBeVisible({ timeout: 10_000 });
  expect(await group.evaluate((d) => d.open), 'stängd som standard').toBe(false);
  await expect(group.locator('summary')).toHaveText(/100\s*%/);

  await group.locator('summary').click();
  await expect(page.locator('[data-card-text="larger"]')).toBeVisible();
  await expect(page.locator('[data-seg="card-text-uniform"]')).toBeVisible();
});
