import { test, expect } from './fixtures';

// Kort `tbl-column-resize-crash` (Calle 2026-11-23, prod, Goatlane inläst):
// dra i en kolumnkant → hela tabellen blir "This panel hit an error",
// konsolen säger `Cannot read properties of null (reading 'colIndex')`.
//
// Roten: musflyttens setState-uppdaterare läste `resizingRef.current.colIndex`.
// Uppdateraren körs först när React renderar, och hann musknappen släppas
// emellan hade onMouseUp redan nollat ref:en. Fixen läser kolumnen ur
// funktionens eget argument.
//
// 🔑 VARFÖR FLYTT + SLÄPP I SAMMA evaluate: det är just det fönstret buggen
// bor i. Båda händelserna skickas synkront innan React hinner rendera, så
// uppdateraren körs garanterat EFTER att ref:en nollats. Med den gamla raden
// faller testet varje gång, inte bara ibland som för en människa.
//
// 🔑 VARFÖR TVÅ FLYTTAR: ett första utkast med EN flytt var vakuöst (grönt
// även utan fixen). React räknar ut den första uppdateraren direkt när kön är
// tom ("eager state"); först den andra hamnar i kön och körs vid renderingen.
// En riktig mus skickar många flyttar per bildruta, därför slog det till i prod.

test('dra och släpp en kolumnkant snabbt: tabellen står kvar och kolumnen blir bredare', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('td').count(), { timeout: 30_000 }).toBeGreaterThan(10);

  const result = await page.evaluate(() => {
    const handle = document.querySelector('.pl-resize-handle');
    if (!handle) return { error: 'ingen kolumnkant' };
    const th = handle.parentElement;
    const before = th.getBoundingClientRect().width;
    const r = handle.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const opts = (cx) => ({ bubbles: true, cancelable: true, clientX: cx, clientY: y, button: 0 });
    handle.dispatchEvent(new MouseEvent('mousedown', opts(x)));
    document.dispatchEvent(new MouseEvent('mousemove', opts(x + 40)));
    document.dispatchEvent(new MouseEvent('mousemove', opts(x + 80)));
    document.dispatchEvent(new MouseEvent('mouseup', opts(x + 80)));
    return { before };
  });
  expect(result.error).toBeUndefined();

  await expect(page.getByText('This panel hit an error')).toHaveCount(0);
  await expect.poll(() => page.locator('td').count()).toBeGreaterThan(10);
  const after = await page.locator('.pl-resize-handle').first().evaluate((h) => h.parentElement.getBoundingClientRect().width);
  expect(after).toBeGreaterThan(result.before + 40);
});
