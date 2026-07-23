import { test, expect } from './fixtures';

test('unknown share link shows the not-found state', async ({ page }) => {
  await page.goto('/share/smoke-test-nonexistent-id');
  await expect(page.getByText('This share link does not exist.')).toBeVisible({ timeout: 20_000 });
});
