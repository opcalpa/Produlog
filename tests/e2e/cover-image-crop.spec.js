import { test, expect } from './fixtures';

// Kort cover-image-crop-zoom (dom 2026-12-03): omslagsbilden beskärs i sin ruta.
// Dra = flytta utsnittet, zoomreglaget = zooma, Esc = klar, och utsnittet ligger
// kvar efter omladdning.

const IMG = '[data-page] img[data-style-label="Cover image"]';
const front = (page) => page.evaluate(async () => {
  const st = (await import('/src/store/useCatalogPageStore.js')).default;
  const p = st.getState().specialPages.page_front || {};
  return { x: p.heroPosX ?? 50, y: p.heroPosY ?? 50, s: p.heroScale ?? 1 };
});

test('omslagsbilden: beskär, zooma, Esc, och utsnittet ligger kvar efter omladdning', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Studio Argile/ }).click();
  await page.goto('/demo/catalog');
  const img = page.locator(IMG).first();
  await expect(img).toBeVisible({ timeout: 45_000 });

  // Klick på bilden markerar sidan; panelen har Beskär bilden i stället för Fokus.
  await img.click();
  const crop = page.getByTestId('crop-image');
  await expect(crop).toBeVisible({ timeout: 10_000 });
  await crop.click();
  await expect(page.locator('[data-cover-crop]')).toBeVisible();

  // Zooma först (annars finns inget att flytta på höjden), sedan dra nedåt (utsnittet flyttas mot bildens överkant).
  await page.getByTestId('crop-zoom').fill('180');
  await expect.poll(async () => (await front(page)).s).toBe(1.8);
  // Grepp i rutans övre del: cookie-raden ligger över nederkanten i testfönstret.
  const b = await page.locator('[data-cover-crop]').boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + 120;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(x - 5 * i, y + 10 * i);
  await page.mouse.up();
  const after = await front(page);
  expect(after.y).toBeLessThan(50);
  expect(await img.evaluate((el) => el.style.transform)).toBe('scale(1.8)');

  // Panelen är kvar under beskärningen, och Esc stänger läget.
  await expect(page.getByTestId('crop-zoom')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-cover-crop]')).toHaveCount(0);

  await page.reload();
  await expect(img).toBeVisible({ timeout: 45_000 });
  await expect.poll(async () => (await front(page)).s).toBe(1.8);
  expect((await front(page)).y).toBeCloseTo(after.y, 0);
});
