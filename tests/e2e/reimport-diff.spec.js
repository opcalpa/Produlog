import { test, expect } from './fixtures';

// Kort `tbl-reimport-shows-the-difference` (2026-11-16): samma sortiment
// inläst igen dubblerade varje produkt ("Lägg till") eller tog bort hennes egna
// kolumner ("Ersätt"). Nu visar importen vad som skiljer och uppdaterar.
//
// Testet läser ut demots egen tabell som CSV, ändrar ETT pris och lägger till
// EN produkt, och läser in filen igen via tabellmenyns CSV-import.

// Tabellen som appen har den i minnet: Vite serverar samma modul-URL, så
// importen ger samma store-instans som appen använder.
function tableNow(page) {
  return page.evaluate(async () => {
    const { headers, rows } = (await import('/src/store/useTableStore.js')).default.getState();
    return JSON.parse(JSON.stringify({ headers, rows }));
  });
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

test('samma kalkylark igen: en ändring och en ny produkt, inga dubbletter, egna värden kvar', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demovarumärke|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await expect(page.locator('input[type=file][accept=".csv"]').first()).toBeAttached({ timeout: 30_000 });

  const before = await tableNow(page);
  expect(before?.rows?.length).toBeGreaterThan(2);
  const names = before.headers.map((h) => h.name);
  const skuIdx = names.findIndex((n) => /^(sku|artikelnr|art\.?\s*nr)$/i.test(n));
  expect(skuIdx, `demot saknar artikelnummer: ${names.join(', ')}`).toBeGreaterThanOrEqual(0);
  const priceIdx = before.headers.findIndex((h) => h.type === 'price' || /price|pris/i.test(h.name));
  expect(priceIdx).toBeGreaterThanOrEqual(0);

  // Filen har bara artikelnummer, namn och pris: övriga kolumner är "hennes egna" och ska stå kvar.
  const nameIdx = names.findIndex((n) => /^(name|namn|product|produkt|title)/i.test(n));
  const cols = [skuIdx, nameIdx, priceIdx].filter((i, k, a) => i >= 0 && a.indexOf(i) === k);
  const rows = before.rows.map((r) => cols.map((c) => r.cells[c]));
  rows[0][cols.indexOf(priceIdx)] = '999';
  rows.push(cols.map((c) => (c === skuIdx ? 'NEW-001' : c === priceIdx ? '123' : 'Nyheten')));
  const csv = [cols.map((c) => csvCell(names[c])).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');

  await page.locator('input[type=file][accept=".csv"]').last().setInputFiles({ name: 'sortiment.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: /Continue|Fortsätt/ }).click();
  await page.getByRole('button', { name: /Continue|Fortsätt/ }).click();

  const review = page.locator('[data-reimport-review]');
  await expect(review).toBeVisible();
  await expect(review.locator('[data-reimport="new"]')).toBeChecked();
  await expect(review.locator('[data-reimport="changed"]')).toBeChecked();
  // Att ta bort är aldrig förvalt (och här saknas inget i filen).
  await expect(review.locator('[data-reimport="remove"]')).toHaveCount(0);
  const apply = page.locator('[data-reimport-apply]');
  await expect(apply).toHaveText(/(Update|Uppdatera) 2 (products|produkter)/i);
  await apply.click();

  const after = await tableNow(page);
  expect(after.rows.length).toBe(before.rows.length + 1);
  expect(after.rows[0].cells[priceIdx]).toBe('999');
  // En kolumn filen inte hade är orörd på första raden.
  const other = before.headers.findIndex((_, i) => !cols.includes(i) && String(before.rows[0].cells[i] || '').trim());
  if (other >= 0) expect(after.rows[0].cells[other]).toBe(before.rows[0].cells[other]);
  expect(after.rows.at(-1).cells[skuIdx]).toBe('NEW-001');
});
