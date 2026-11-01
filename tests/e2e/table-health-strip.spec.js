import { test, expect } from './fixtures';

// Kort `tbl-health-strip` (2026-11-01): raden ovanför tabellen säger vad som
// fattas, varje del filtrerar, och "Låt Kaisa korta dem" öppnar Kaisa med
// frågan förifylld (inte skickad).

const LONG = 'Handsydd i tvättat linne från Litauen. '.repeat(10);

test('hälsoraden räknar, filtrerar och lämnar över till Kaisa', async ({ page }) => {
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

  const strip = page.locator('[data-table-health]');
  await expect(strip).toBeVisible();
  await expect(strip.locator('[data-health-item="missingPrice"]')).toHaveText(/^2 (saknar pris|without a price)$/);
  await expect(strip.locator('[data-health-item="longDescription"]')).toHaveText(/^2 /);
  await expect(strip.locator('[data-health-item="missingImage"]')).toHaveCount(0);

  // Klick = bara de raderna.
  await strip.locator('[data-health-item="missingPrice"]').click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Alfa' })).toHaveCount(0);
  await expect(page.locator('tbody tr').filter({ hasText: 'Beta' })).toHaveCount(1);
  await strip.getByRole('button', { name: /^(Visa alla rader|Show all rows)$/ }).click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Alfa' })).toHaveCount(1);

  // Kaisa öppnas med frågan förifylld, inget skickas.
  await strip.locator('[data-health-kaisa]').click();
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input, textarea')].map((el) => el.value).join('|')), { timeout: 10_000 })
    .toMatch(/korta ner alla beskrivningar|shorten all descriptions/);
  // Förifylld, inte skickad: tabellen är orörd.
  await expect(page.locator('tbody tr').filter({ hasText: 'Beta' })).toContainText('Handsydd');
});
