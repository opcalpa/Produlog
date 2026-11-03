import { test, expect } from './fixtures';

// Kort `lib-products-view` (specen specs/bibliotek-produkt-forst-2026-11-03.md).
// Bilder öppnade med mappar och roller; inte en enda produkt syntes (mätt i
// prod 2026-11-03). Nu öppnar sidan med en rad per produkt och dess bilder,
// huvudbilden utskriven med ord, och mapparna finns kvar under Mappar.

async function openLibrary(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/images');
  await expect(page.locator('[data-products-view]')).toBeVisible({ timeout: 20_000 });
}

test('Bilder öppnar med produkterna och deras bilder, huvudbilden med ord', async ({ page }) => {
  await openLibrary(page);
  await expect(page.locator('[data-product-row]')).toHaveCount(8);
  await expect(page.locator('[data-products-summary]')).toContainText(/8 (products|produkter)/);
  // Varje Maja-produkt har tre bilder och exakt en huvudbild.
  const first = page.locator('[data-product-row="ML-101"]');
  await expect(first.locator('[data-product-image]')).toHaveCount(3);
  await expect(first.getByText(/^(Main image|Huvudbild)$/)).toHaveCount(1);
  await expect(page.getByText(/^(Main image|Huvudbild)$/)).toHaveCount(8);
  // Varumärkets tre bilder utan SKU ligger sist, inte på en produkt.
  await expect(page.locator('[data-products-unassigned] [data-product-image]')).toHaveCount(3);
  // Mappknapparna hör till Mappar, inte till förstavyn.
  await expect(page.getByRole('button', { name: /^(New folder|Ny mapp)$/i })).toHaveCount(0);
});

test('produkter utan bild syns och räknas, och filtret visar bara dem', async ({ page }) => {
  // Ett eget gästvarumärke med två produkter och inga bilder, skrivet genom
  // appens publika actions (samma väg som demo-save-survives). Sedan laddas
  // Bilder, som läser varumärket från dess eget utrymme.
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);
  await page.evaluate(async () => {
    const { startOwnStoreBrand } = await import('/src/lib/guestBrands.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    startOwnStoreBrand('teklafabrics.com');
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'SKU', type: 'text' }],
      [{ id: 'r1', cells: ['Percale Duvet Cover', 'TK-1'] }, { id: 'r2', cells: ['Percale Sheet', 'TK-2'] }],
    );
  });
  await page.goto('/demo/images');
  await expect(page.locator('[data-products-view]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-products-summary]')).toContainText(/2 (without an image|saknar bild)/);
  await expect(page.locator('[data-product-row="TK-1"] [data-product-noimage]')).toBeVisible();
  await page.getByLabel(/Only products without an image|Visa bara de som saknar bild/).check();
  await expect(page.locator('[data-product-row]')).toHaveCount(2);
});

test('Mappar visar dagens mappar, och valet sitter kvar efter omladdning', async ({ page }) => {
  await openLibrary(page);
  await page.locator('[data-images-view]').getByRole('button', { name: /^(Folders|Mappar)$/i }).click();
  await expect(page.getByRole('button', { name: /^(New folder|Ny mapp)$/i })).toBeVisible();
  await expect(page.getByText('Products').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^(New folder|Ny mapp)$/i })).toBeVisible({ timeout: 20_000 });
});

// ── Kort `lib-products-view-add`: lägga till, släppa, välja huvudbild ──

async function dropFile(page, target, name) {
  const dt = await page.evaluateHandle(async (fileName) => {
    const c = document.createElement('canvas');
    c.width = 80; c.height = 80;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#a63'; ctx.fillRect(0, 0, 80, 80);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
    const d = new DataTransfer();
    d.items.add(new File([blob], fileName, { type: 'image/jpeg' }));
    return d;
  }, name);
  await target.dispatchEvent('dragover', { dataTransfer: dt });
  await target.dispatchEvent('drop', { dataTransfer: dt });
}

test('en bild släppt på en produktrad hamnar på den produkten, utan AI-fråga', async ({ page }) => {
  page.on('dialog', () => { throw new Error('ingen systemruta ska visas'); });
  await openLibrary(page);
  const row = page.locator('[data-product-row="ML-102"]');
  await expect(row.locator('[data-product-image]')).toHaveCount(3);
  await dropFile(page, row, 'helt-okant-namn.jpg');
  await expect(row.locator('[data-product-image]')).toHaveCount(4);
  await expect(row.locator('[data-role-chip]').filter({ hasText: /^(Detail|Detalj)$/ })).toHaveCount(2);
  await expect(page.getByText(/Would you like AI|Vill du att AI/)).toHaveCount(0);
});

test('släppt på ytan avgör filnamnet produkten, och raden säger vad som hände', async ({ page }) => {
  await openLibrary(page);
  await dropFile(page, page.locator('[data-products-view]'), 'ML-105_closeup.jpg');
  await expect(page.locator('[data-product-row="ML-105"] [data-product-image]')).toHaveCount(4);
  await expect(page.locator('[data-notice]')).toContainText(/1 (image|bild).* 1 (product|produkt)/);
});

test('ett klick gör bilden till huvudbild, och den förra blir en detaljbild', async ({ page }) => {
  await openLibrary(page);
  const row = page.locator('[data-product-row="ML-101"]');
  const second = row.locator('[data-product-image]').nth(1);
  const secondId = await second.getAttribute('data-product-image');
  await second.locator('button').first().click();
  await expect(row.locator('[data-product-image]').first()).toHaveAttribute('data-product-image', secondId);
  await expect(row.getByText(/^(Main image|Huvudbild)$/)).toHaveCount(1);
  await expect(page.locator('[data-notice]')).toContainText(/Lina Bedlinen Set/);
});

test('+ Lägg till: en inklistrad bildadress hamnar på produkten', async ({ page }) => {
  await openLibrary(page);
  const row = page.locator('[data-product-row="ML-103"]');
  await row.locator('[data-add-image]').click();
  await row.locator('[data-add="url"]').click();
  await page.locator('[data-dialog-field]').fill('https://example.com/hanna-apron-back.jpg');
  await page.locator('[data-dialog-field]').press('Enter');
  await expect(row.locator('[data-product-image]')).toHaveCount(4);
});
