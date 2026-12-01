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

// Katalogens delar fälls ut från rubriken "Hela katalogen" (Calle 2026-12-01).
export async function openLadder(page) {
  const ladder = page.locator('[data-ladder]');
  await ladder.waitFor({ state: 'attached', timeout: 15_000 });
  if (!(await ladder.isVisible())) await page.locator('[data-ladder-toggle]').click();
  await ladder.waitFor({ state: 'visible', timeout: 5_000 });
}

// Det valdas delar fälls ut när man klickar på det valda ledet i smulorna
// (2026-12-01). Listan ritas först när den är öppen.
export async function openInside(page) {
  const list = page.locator('[data-inside]');
  if (!(await list.isVisible().catch(() => false))) await page.locator('[data-inside-toggle]').click();
  await list.waitFor({ state: 'visible', timeout: 5_000 });
}

// Varje led i smulorna är en meny (2026-12-01): ett klick fäller ut den, och
// ledet självt står överst. "Gå till ledet" = två klick.
export async function goToCrumb(page, crumb) {
  const btn = page.locator(`[data-panel-title="selection"] [data-crumb="${crumb}"]`);
  if (!(await btn.count())) return false;
  await btn.first().click();
  await page.locator('[data-crumb-menu] [data-crumb-self]').click();
  return true;
}
