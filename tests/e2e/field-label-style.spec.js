import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Calle 2026-08-27, på Maja-mallen: "om jag klickar på 'Name:' så kan jag
// ändra size, men det är bara på själva name värdet som ändras då, inte själva
// header värdet Name i sig?!"
//
// Mätt och sant: etiketten ("NAME:", "SKU:") läste dokumentets rubrikstil,
// värdet läste rollens. Inspektorn skrev rollen. Nu har fältets etikett ett
// eget val — Rubrik (som förut) · Som värdet · Egen — som sedan 2026-11-05 bor
// bredvid knappen som slår på etiketterna (knappen Produktinfo ovanför katalogen).

const CARD = '[data-page] [data-role="productCard"]';

async function openCatalog(page) {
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
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 30_000 });

  // 🔑 Etiketterna är AV som standard (`hideColumnHeaders: true` i storen) och
  // slås på i Produktinfo. Calles katalog hade dem på; ett första
  // utkast av testet hoppade därför över sig självt på alla elva mallar
  // ("labels=0" på varenda en). Gör som han: slå på dem.
  await openContentPopover(page, 'info');
  const toggle = page.locator('[data-toggle="hide-field-labels"]');
  await expect(toggle).toBeVisible({ timeout: 10_000 });
  if (await toggle.isChecked()) await toggle.uncheck();
  await expect.poll(() => page.locator('[data-field-label]').count(), { timeout: 10_000 }).toBeGreaterThan(0);
}

/** Etikettens och värdets renderade storlek/vikt för första META-fältet. */
function measure(page) {
  return page.evaluate((sel) => {
    const label = document.querySelector(`${sel} [data-field-label="meta"]`);
    if (!label) return null;
    const field = label.closest('[data-role]');
    const value = field.querySelector('[data-style-target="body"]');
    const l = getComputedStyle(label); const v = getComputedStyle(value);
    return { labelSize: l.fontSize, valueSize: v.fontSize, labelWeight: l.fontWeight, valueWeight: v.fontWeight, labelFamily: l.fontFamily, valueFamily: v.fontFamily };
  }, CARD);
}

test('"Som värdet" gör etiketten identisk med värdet — storlek, vikt och typsnitt', async ({ page }) => {
  await openCatalog(page);

  const before = await measure(page);
  test.skip(!before, 'mallen ritar inga fältetiketter — inget att pröva');
  // Det här ÄR Calles skärmbild: rubriken större än värdet.
  expect(before.labelSize, 'utgångsläget ska vara det Calle såg — olika').not.toBe(before.valueSize);

  // Sedan 2026-11-05 (kort `insp-field-label-next-to-labels`) bor etikettens
  // stil i Produktinfo, bredvid knappen som slår på etiketterna,
  // hopfälld. Produktinfo är redan öppen (openCatalog slog på etiketterna där).
  const style = page.locator('[data-field-label-style]');
  await expect(style, 'etikettens stil ska ligga bredvid på/av-knappen').toBeVisible({ timeout: 10_000 });
  if (!(await style.evaluate((d) => d.open))) await style.locator('summary').click();

  const match = style.getByRole('button', { name: /^(Same as value|Som värdet)$/ });
  await expect(match).toBeVisible({ timeout: 10_000 });
  await match.click();

  await expect.poll(async () => (await measure(page)).labelSize, { timeout: 10_000 }).toBe(before.valueSize);
  const after = await measure(page);
  expect(after.labelWeight).toBe(after.valueWeight);
  expect(after.labelFamily).toBe(after.valueFamily);

  // Och tillbaka till Rubrik = exakt som förut.
  await style.getByRole('button', { name: /^(Header|Rubrik)$/ }).first().click();
  await expect.poll(async () => (await measure(page)).labelSize, { timeout: 10_000 }).toBe(before.labelSize);
});

test('etikettens stil står inte längre i Inspektorn: den är katalogens, inte fältets', async ({ page }) => {
  await openCatalog(page);
  const has = await measure(page);
  test.skip(!has, 'mallen ritar inga fältetiketter');
  const field = page.locator(`${CARD} [data-field-label="meta"]`).first().locator('xpath=..');
  await field.scrollIntoViewIfNeeded();
  await field.click();
  await expect(page.locator('[data-panel-title="selection"]')).toBeVisible({ timeout: 10_000 });
  const inspector = page.locator('[data-panel-title="selection"]').locator('xpath=..');
  await expect(inspector.getByRole('button', { name: /^(Same as value|Som värdet)$/ })).toHaveCount(0);
  // Den står i Produktinfo-rutan, som klicket i katalogen stängde.
  await openContentPopover(page, 'info');
  await expect(page.locator('[data-field-label-style]')).toHaveCount(1);
});
