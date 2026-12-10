import { test, expect } from './fixtures';

// Kort `tbl-health-strip` (2026-11-01), omgjort i `tbl-one-help-slot-kaisa`
// (2026-11-16): hjälpen bor i cellerna och hos Kaisa, inte i en ruta.

const LONG = 'Handsydd i tvättat linne från Litauen. '.repeat(10);

test('luckan syns i cellen, Kaisa listar med namn och filtrerar tabellen', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 20_000 });

  await page.evaluate(async (long) => {
    const st = (await import('/src/store/useTableStore.js')).default.getState();
    st.importData(
      [
        { id: 'h1', name: 'SKU', type: 'text' },
        { id: 'h2', name: 'Produktnamn', type: 'text' },
        { id: 'h3', name: 'Beskrivning', type: 'text' },
        { id: 'h4', name: 'Pris', type: 'price' },
        { id: 'h5', name: 'Bild', type: 'image-library', imageRole: 'main' },
      ],
      [
        { id: 'r1', cells: ['A-1', 'Alfa', 'Kort.', '100', 'https://x.example/a.jpg'] },
        { id: 'r2', cells: ['A-2', 'Beta', long, '', 'https://x.example/b.jpg'] },
        { id: 'r3', cells: ['A-3', 'Gamma', long, '', 'https://x.example/c.jpg'] },
      ],
    );
  }, LONG);

  // Calle 2026-11-16: ingen ruta ovanför tabellen. Luckan syns i cellen, och
  // listan med namn kommer från Kaisa när man frågar ("Vad saknas?").
  await expect(page.locator('[data-table-health]')).toHaveCount(0);
  await expect(page.locator('[data-gap-list]')).toHaveCount(0);
  await expect(page.locator('tbody tr').filter({ hasText: 'Beta' }).locator('[data-cell-missing]')).toHaveCount(1);

  // Kakrutan ligger över Kaisas knapp i nederkanten.
  const decline = page.getByRole('button', { name: /^(No thanks|Nej tack)$/ });
  if (await decline.isVisible().catch(() => false)) await decline.click();
  await page.locator('[data-tour="assistant"]').click();
  await page.locator('[data-kaisa-gap-chip]').click();
  const price = page.locator('[data-kaisa-gap="missingPrice"]');
  await expect(price).toContainText(/Beta (och|and) Gamma/);
  await expect(page.locator('[data-kaisa-gap="longDescription"]')).toBeVisible();
  await expect(page.locator('[data-kaisa-gap="missingImage"]')).toHaveCount(0);

  // "Visa i tabellen" = bara de raderna, och en rad som säger hur man kommer tillbaka.
  await price.getByRole('button').click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Alfa' })).toHaveCount(0);
  await expect(page.locator('tbody tr').filter({ hasText: 'Beta' })).toHaveCount(1);
  const strip = page.locator('[data-table-health]');
  await expect(strip).toBeVisible();
  await strip.getByRole('button', { name: /^(Visa alla rader|Show all rows)$/ }).click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Alfa' })).toHaveCount(1);
  await expect(strip).toHaveCount(0);
});
