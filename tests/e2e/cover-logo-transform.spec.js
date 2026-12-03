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

// Calle 2026-12-03, Studio Argile (delat omslag): att förstora loggan knuffade
// bildhalvan 378 px åt höger, och en logga som drogs över mitten hamnade bakom
// fotot. Bilden ska stå still och loggan ska ligga ovanpå.
test('delat omslag: förstorad och flyttad logga knuffar inte bilden och ligger ovanpå', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Studio Argile/ }).click();
  await page.goto('/demo/catalog');
  const logo = page.locator(LOGO).first();
  await expect(logo).toBeVisible({ timeout: 45_000 });
  const img = page.locator('[data-page] img[data-style-label="Cover image"]').first();
  const before = await img.boundingBox();

  await page.evaluate(async () => {
    const st = (await import('/src/store/useCatalogPageStore.js')).default;
    st.getState().setPageColors('page_front', { coverLayout: 'split-left' });
    st.getState().setOverride('front-logo', 'pageLogo', { logoScale: 3, dx: 300 });
  });
  await expect.poll(async () => (await logoOverride(page))?.logoScale).toBe(3);
  const after = await img.boundingBox();
  expect(Math.round(after.x)).toBe(Math.round(before.x));
  expect(Math.round(after.width)).toBe(Math.round(before.width));

  // Där loggan och fotot överlappar är det loggan som syns.
  const onTop = await page.evaluate((sel) => {
    const l = document.querySelector(sel);
    const i = document.querySelector('[data-page] img[data-style-label="Cover image"]');
    const r = l.getBoundingClientRect();
    const ir = i.getBoundingClientRect();
    const x = (Math.max(r.left, ir.left) + Math.min(r.right, ir.right)) / 2;
    return document.elementFromPoint(x, r.top + r.height / 2) === l;
  }, LOGO);
  expect(onTop).toBe(true);
});
