// Hjälpare för editorns toppar (kort editor-top-bars-cleanup, 2026-11-30).
//
// Filter ▾ i verktygsraden har tre rader: Produkter, Produktinfo, Kapitel.
// Varje rad fäller ut sina val till höger. `which` = 'products' | 'info' |
// 'chapters' (Gruppera efter bor under Kapitel).
export async function openContentPopover(page, which) {
  const trigger = page.locator('[data-content-popover-trigger="filter"]');
  await trigger.waitFor({ state: 'visible', timeout: 30_000 });
  // Pekaren kan stå kvar över huvudmenyn, vars meny hänger ned över
  // verktygsraden. En hand flyttar musen först.
  await page.mouse.move(640, 500);
  if ((await trigger.getAttribute('data-open')) !== 'true') await trigger.click();
  await page.locator(`[data-filter-row="${which}"]`).click();
  await page.locator(`[data-content-popover="${which}"]`).waitFor({ state: 'visible', timeout: 10_000 });
}

// Huvudmenyn uppe till vänster ersatte orden PRODUKTER | KATALOG.
// `place` = 'products' | 'catalog' | 'images' | 'custom'.
export async function goToPlace(page, place) {
  const trigger = page.locator('[data-main-menu-trigger]');
  await trigger.waitFor({ state: 'visible', timeout: 30_000 });
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
  await page.locator(`[data-main-place="${place}"]`).click();
  await page.mouse.move(640, 500);
}

// "Välj en del av katalogen" är en hopfälld rad i inspektorns rot.
export async function openLadder(page) {
  const ladder = page.locator('details[data-ladder]');
  await ladder.waitFor({ state: 'attached', timeout: 15_000 });
  if (!(await ladder.evaluate((d) => d.open))) await page.locator('[data-ladder-toggle]').click();
}
