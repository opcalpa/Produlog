import { test, expect } from './fixtures';

// Calle 2026-12-01: "jätte svårt att ändra size och vrida etc på loggan på
// framsidan". Mätt med riktig mus: dragningen i ett hörn gjorde ingenting.
// Lassot (useMarqueeSelect) lyssnar nativt på kanvasen och startade på
// handtaget, tömde markeringen efter 4 px och handtaget tappade loggan.
// Klicket efter en dragning avmarkerade dessutom loggan, så vridknappen
// försvann före nästa grepp.

const LOGO = '[data-page] [data-element-id="front-logo"]';

async function drag(page, locator, dx, dy) {
  const b = await locator.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
  await page.mouse.up();
}

const logoOverride = (page) => page.evaluate(async () => {
  const st = (await import('/src/store/useCatalogPageStore.js')).default;
  return st.getState().overrides['front-logo']?.overrides || null;
});

test('loggan på framsidan går att förstora och vrida med handtagen', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  const logo = page.locator(LOGO).first();
  await expect(logo).toBeVisible({ timeout: 45_000 });
  const before = await logo.boundingBox();

  await logo.click();
  const corner = page.locator('[data-transform-handle="se"]');
  await expect(corner).toBeVisible({ timeout: 10_000 });
  // Ett snabbt drag nästan rakt åt sidan ska också förstora (förut räknades
  // bara den lodräta delen).
  await drag(page, corner, 60, 4);

  await expect.poll(async () => (await logoOverride(page))?.logoScale ?? 1, { timeout: 5_000 }).toBeGreaterThan(1.2);
  expect((await logo.boundingBox()).height).toBeGreaterThan(before.height * 1.2);

  // Och den kan bli större än loggfilen själv (svg 280×104): ingen gräns vid
  // filens egen storlek.
  await drag(page, corner, 160, 120);
  await expect.poll(async () => (await logo.boundingBox()).height, { timeout: 5_000 }).toBeGreaterThan(110);

  // Loggan är fortfarande markerad: vridknappen står kvar utan nytt klick.
  const knob = page.locator('[data-transform-handle="rotate"]');
  await expect(knob).toBeVisible();
  await drag(page, knob, 80, 30);
  await expect.poll(async () => (await logoOverride(page))?.rotation ?? 0, { timeout: 5_000 }).not.toBe(0);
});
