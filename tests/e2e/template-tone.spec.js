import { test, expect } from './fixtures';

// Kort template-colour-mode-swap (dom 2026-12-01): Design ▾ → Ton · Ljus | Mörk.
// Nordbrenn (Luxury Noir) blir ljus utan att något annat byts, valet står kvar
// efter omladdning, och samma växel i inspektorn visar samma läge.

const pageBg = (page) => page.evaluate(() => {
  const p = document.querySelectorAll('[data-page]')[2] || document.querySelector('[data-page]');
  const m = getComputedStyle(p).backgroundColor.match(/\d+/g).map(Number);
  return (m[0] + m[1] + m[2]) / 3;
});

test('Ton: Nordbrenn blir ljus från Design-menyn och står kvar', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/catalog');
  await expect(page.locator('[data-page]').first()).toBeVisible({ timeout: 45_000 });
  expect(await pageBg(page)).toBeLessThan(60);
  const font = await page.locator('[data-role="productName"]').first().evaluate((e) => getComputedStyle(e).fontFamily);

  await page.locator('[data-design-menu-trigger]').click();
  const tone = page.locator('[data-design-tone]');
  await expect(tone.getByRole('radio', { name: 'Mörk' }).or(tone.getByRole('radio', { name: 'Dark' }))).toHaveAttribute('aria-checked', 'true');
  await tone.locator('[data-template-look-option="light"]').click();

  await expect.poll(() => pageBg(page), { timeout: 5_000 }).toBeGreaterThan(200);
  expect(await page.locator('[data-role="productName"]').first().evaluate((e) => getComputedStyle(e).fontFamily)).toBe(font);

  await page.reload();
  await expect(page.locator('[data-page]').first()).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => pageBg(page), { timeout: 10_000 }).toBeGreaterThan(200);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('produlog:inspector-root', { detail: 'template' })));
  await expect(page.locator('[data-template-look-toggle] [data-template-look-option="light"]')).toHaveAttribute('aria-checked', 'true');
});
