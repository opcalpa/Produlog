import { test, expect } from './fixtures';

// Custom-studion (kort ur-goatlane-custom-proposal-deck): exempelskon ska få
// sin hälflik omfärgad och loggan på sidan, i webbläsaren, utan nätverk.
// Shopify-fotot ersätts med en syntetisk "sko" (vit yta + ljusgrå flik på
// samma plats som i Goatlanes foto), så testet varken beror på CDN:et eller
// lägger någon kunds bild i repot.

const FAKE_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1638" height="2048">
<rect width="1638" height="2048" fill="#f7f7f7"/>
<rect x="240" y="780" width="1160" height="360" fill="#ececec"/>
<rect x="262" y="800" width="130" height="140" fill="#d2ceca"/>
</svg>`;

test('exempelskon: hälfliken blir klubbens färg och loggan hamnar på sidan', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); localStorage.removeItem('pl-custom-studio-v1'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  // En färsk gäst möter demo-väljaren först; studion nås när ett demo är öppet.
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await page.locator('[data-custom-panel]').getByRole('button', { name: /Exempelsko|Example shoe/ }).click();

  const canvas = page.locator('[data-custom-canvas]');
  await expect(canvas).toBeVisible();
  // Hälfliken (330, 880) blir mörkblå (#1f3a5f × ljus), loggan (430, 1030) får klubbens färg.
  await expect.poll(() => canvas.evaluate((c) => {
    if (c.width !== 1638) return null;
    const px = (x, y) => Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
    return { heel: px(330, 880), logo: px(430, 1030), outside: px(1000, 400) };
  }), { timeout: 20_000 }).toMatchObject({ outside: [247, 247, 247] });

  const { heel, logo } = await canvas.evaluate((c) => {
    const px = (x, y) => Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
    return { heel: px(330, 880), logo: px(430, 1030) };
  });
  // Navy: blått klart över rött, och mörkt.
  expect(heel[2]).toBeGreaterThan(heel[0] + 30);
  expect(heel[0] + heel[1] + heel[2]).toBeLessThan(330);
  // Loggans mitt är inte längre den vita sidan.
  expect(logo[0] + logo[1] + logo[2]).toBeLessThan(600);

  // Håll in = originalet tillbaka.
  const hold = page.getByRole('button', { name: /Håll in|Hold/ });
  await hold.dispatchEvent('pointerdown');
  await expect.poll(() => canvas.evaluate((c) => Array.from(c.getContext('2d').getImageData(330, 880, 1, 1).data.slice(0, 3)))).toEqual([210, 206, 202]);
  await hold.dispatchEvent('pointerup');
});
