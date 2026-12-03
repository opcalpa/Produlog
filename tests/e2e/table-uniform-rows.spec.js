import { test, expect } from './fixtures';

// Calle 2026-12-03 (skärmbild: kategoritabellen bröt Beskrivning på fyra rader
// medan produkttabellen klippte): lång text klipps till EN rad i båda tabellerna,
// hela texten finns i hovringen, och ett klick öppnar fältet.
test('kategoritabellen: en rad text, lika höga rader, hela texten vid hovring och klick', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).first().click();
  const desc = page.locator('[data-cat-desc]');
  await expect(desc.first()).toBeVisible({ timeout: 30_000 });

  const heights = await desc.evaluateAll((els) => els.map((e) => Math.round(e.closest('tr').getBoundingClientRect().height)));
  expect(new Set(heights).size).toBe(1);
  const clamp = await desc.first().evaluate((e) => getComputedStyle(e).webkitLineClamp);
  expect(clamp).toBe('1');
  await expect(desc.first()).toHaveAttribute('title', /Fixtures designed for the considered interior/);

  await desc.first().click();
  await expect(page.getByPlaceholder(/^(Beskriv kategorin|Category description)$/).first()).toHaveValue(/Fixtures designed/);
});
