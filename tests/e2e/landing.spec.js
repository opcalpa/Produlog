import { test, expect } from './fixtures';

test('landing page renders for signed-out visitors', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Spreadsheet in.', { timeout: 20_000 });
});
