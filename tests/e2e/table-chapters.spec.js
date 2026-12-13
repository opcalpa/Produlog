import { test, expect } from './fixtures';
import { goToPlace, openLadder } from './contentPopover';

// Kapitlen i TABELLMALLEN (korten `table-section-air-is-painted`,
// `table-chapter-above-headers`, `insp-card-text-lies-in-table`, 2026-11-05).
//
// Calle (Goatlane, tabell + Banner): "en grå bar ovanför kapitelbandet …
// Varför?!" och "dom hamnar alltid under [kolumnrubrikerna] nu". Mätt: kapitel-
// cellen bar tabellens kantklass och kategorifärgen, så luften före bandet
// målades som en tabellcell. Och ett kapitel som börjar en sida ritades efter
// <thead>, fast rubrikerna hör till raderna och bandet till kapitlet.

const BAND = '[data-page] [data-role="sectionTitle"]';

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

  // Editorn öppnar på Hela katalogen (kort `insp-root-as-start`): Gruppera efter bor i Produktsidor.
  await openLadder(page);
  await page.locator('[data-ladder] [data-rung="page"]').click();
  await page.getByRole('button', { name: /^(Gruppera efter|Group by)$/i }).first().click();
  await page.locator('[data-groupby-col]').first().click({ force: true });
  await expect.poll(() => page.locator(BAND).count(), { timeout: 30_000 }).toBeGreaterThan(0);
}

test('kapitelcellen målas inte som en tabellcell: ingen kant, ingen fyllning', async ({ page }) => {
  await openTableCatalog(page);
  const bands = await page.locator(BAND).evaluateAll((els) => els.map((el) => {
    const cs = getComputedStyle(el);
    return {
      bg: cs.backgroundColor,
      bt: cs.borderTopWidth,
      bb: cs.borderBottomWidth,
    };
  }));
  expect(bands.length).toBeGreaterThan(0);
  for (const b of bands) {
    expect(b.bg, 'luften före bandet är sidan, inte cellfärgen').toBe('rgba(0, 0, 0, 0)');
    expect(b.bt).toBe('0px');
    expect(b.bb).toBe('0px');
  }
});

test('ett kapitel som börjar sidan står ÖVER kolumnrubrikerna, utan luft ovanför', async ({ page }) => {
  await openTableCatalog(page);
  const first = await page.evaluate(() => {
    const pageEl = [...document.querySelectorAll('[data-page]')].find((p) => p.querySelector('table [data-role="sectionTitle"]'));
    const table = pageEl?.querySelector('table');
    const band = table?.querySelector('[data-role="sectionTitle"]');
    const thead = table?.querySelector('thead');
    if (!band || !thead) return null;
    return {
      beforeHead: !!(band.compareDocumentPosition(thead) & Node.DOCUMENT_POSITION_FOLLOWING),
      inCaption: !!band.closest('caption'),
      padTop: getComputedStyle(band).paddingTop,
    };
  });
  expect(first, 'en sida med kapitel i tabellen').not.toBeNull();
  expect(first.beforeHead, 'bandet ligger före <thead> i DOM-ordning').toBe(true);
  expect(first.inCaption).toBe(true);
  expect(first.padTop).toBe('0px');

  // Ett kapitel mitt på en sida står kvar mellan raderna, efter en produktrad.
  const mid = await page.evaluate(() => {
    const b = [...document.querySelectorAll('[data-page] tbody [data-role="sectionTitle"]')][0];
    if (!b) return null;
    const tr = b.closest('tr');
    return { prevIsRow: !!tr?.previousElementSibling };
  });
  if (mid) expect(mid.prevIsRow).toBe(true);
});

// Vänt 2026-11-13 (kort catalog-text-size-global (a)): tabellcellerna läser numera skalan
// (tbl-meta-font-not-read), så gruppen ska synas i tabellmallen. Calle: "klickar jag mig in …
// hittar där inte ngn text size inställning".
test('i tabellmallen nås produkttexternas storlek från ett produktnamn', async ({ page }) => {
  await openTableCatalog(page);
  const name = page.locator('[data-page] [data-role="productName"]').first();
  await name.scrollIntoViewIfNeeded();
  await name.click({ force: true });
  await expect(page.locator('[data-panel-title="selection"]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-insp-card-text]')).toHaveCount(1);
});

// Kort `insp-table-surface-is-a-wall`: tabellpanelen (13 chips + 5 färger) låg
// överst i VARJE textval i tabellmallen — 52 rader för ett produktnamn. Nu bor
// den på produktsidorna, och textvalet har en rad dit.
test('ett produktnamn i tabellen visar ingen tabellpanel, bara vägen till den', async ({ page }) => {
  await openTableCatalog(page);
  const name = page.locator('[data-page] [data-role="productName"]').first();
  await name.scrollIntoViewIfNeeded();
  await name.click({ force: true });
  await expect(page.locator('[data-panel-title="selection"]')).toBeVisible({ timeout: 10_000 });

  await expect(page.locator('[data-table-presets]'), 'chipsen står inte i textvalet').toHaveCount(0);
  const rows = await page.evaluate(() => {
    const panel = document.querySelector('[data-panel-title="selection"]')?.parentElement;
    const vis = (e) => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })
      && e.getBoundingClientRect().height > 0;
    let n = 0;
    const w = document.createTreeWalker(panel, NodeFilter.SHOW_ELEMENT);
    let el;
    while ((el = w.nextNode())) {
      const txt = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join('').trim();
      if (txt && vis(el)) n += 1;
    }
    return n;
  });
  // Taket höjt 26 → 31 med flit (kort insp-what-then-how): raden "produkt · uppgift"
  // med Dölj-knapparna (3 textrader, 12 dec) och flikarna Vad visas/Utseende (2, 13 dec).
  // Själva tabellpanelen är fortfarande borta, det är det testet vaktar.
  expect(rows, 'synliga textrader (före: 52)').toBeLessThanOrEqual(31);

  const link = page.locator('[data-table-look-link]');
  await expect(link).toBeVisible();
  await link.click();
  const group = page.locator('[data-table-look]');
  await expect(group).toHaveAttribute('data-style-group-open', 'true', { timeout: 10_000 });
  await expect(group.locator('[data-table-presets]')).toBeVisible();
  await expect(group).toContainText(/(Tabellens utseende|Table look)/);
});
