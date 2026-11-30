// Toppradens urvalsknappar (ToolbarContent.jsx, kort insp-root-content
// 2026-11-30): Products och Product info öppnar var sin ruta under knappen.
// Ersätter vänstermenyns Innehåll. Öppnar rutan om den är stängd, rör den
// inte om den redan är öppen (ett andra klick hade stängt den).
export async function openContentPopover(page, which) {
  const trigger = page.locator(`[data-content-popover-trigger="${which}"]`);
  await trigger.waitFor({ state: 'visible', timeout: 30_000 });
  // Pekaren kan stå kvar över Katalog-ordet i huvudraden, vars hovermeny
  // (byt katalog) hänger ned över verktygsraden. En hand flyttar musen först.
  await page.mouse.move(640, 500);
  if ((await trigger.getAttribute('data-open')) !== 'true') await trigger.click();
  await page.locator(`[data-content-popover="${which}"]`).waitFor({ state: 'visible', timeout: 10_000 });
}
