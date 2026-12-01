import { test, expect } from './fixtures';

// Butiks-URL:en var byggd men OSYNLIG: motorn fanns, och den enda ytan som
// erbjöd den var gäst-onboardingen. Det här testet vaktar synligheten på de
// ytor där en användare faktiskt möter produkten — inte hämtningen (den har
// egna unit-test mot riktiga butiksfixturer), utan att dörren SYNS.
//
// Ingen nätverkstrafik behövs: valkortet ritas av classifyDrop innan något
// hämtas, och landningssidan är statisk copy.

test('en inklistrad butiks-adress erbjuder tre val, med "båda" först', async ({ page }) => {
  // /demo är en varumärkesväljare tills ett varumärke ÄR valt — utan det
  // finns varken editor eller tabell att mäta på.
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);

  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'https://allbirds.com');
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });

  // Värdnamnet kvitterar VAD vi tror att adressen är, innan något händer.
  await expect(page.getByText('allbirds.com', { exact: false }).first()).toBeVisible({ timeout: 10_000 });

  const labels = await page.evaluate(() => [...document.querySelectorAll('button')]
    .map((b) => b.innerText.split('\n')[0].trim())
    .filter((t) => /Both|Båda|Pull in the products|Hämta produkterna|Fetch my colours|Hämta mina färger/i.test(t)));

  expect(labels).toHaveLength(3);
  // Ordningen är budskapet: "båda" är hela säljargumentet — en färdig mockup
  // av din butik i en gest — och måste ligga överst.
  expect(labels[0]).toMatch(/Both|Båda/i);
  expect(labels[1]).toMatch(/products|produkterna/i);
});

test('verktygets CSV-meny leder med butiks-adressen, inte med filen', async ({ page }) => {
  // /demo är en varumärkesväljare tills ett varumärke ÄR valt — utan det
  // finns varken editor eller tabell att mäta på.
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  await page.goto('/demo/');
  // Menyn hette "CSV" till 2026-11-03; nu säger den vad den gör (tbl-one-language-say-what-happens).
  await expect(page.getByRole('button', { name: /^Import \/ save$/i })).toBeVisible({ timeout: 20_000 });

  const items = await page.evaluate(async () => {
    const csv = [...document.querySelectorAll('button')].find((b) => /^Import \/ save$/i.test(b.innerText.trim()));
    if (!csv) return null;
    csv.click();
    await new Promise((r) => setTimeout(r, 250));
    return [...document.querySelectorAll('button,[role=menuitem]')]
      .map((b) => b.innerText.trim())
      .filter((t) => /shop \/ feed|butik \/ feed|spreadsheet \(CSV\)/i.test(t));
  });

  expect(items).not.toBeNull();
  expect(items[0]).toMatch(/shop \/ feed|butik \/ feed/i);
});

test('landningssidan leder med butiken — inte med kalkylarket', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.readyState), { timeout: 20_000 }).toBe('complete');

  // Rubriken löd "Spreadsheet in." fram till 2026-08-25 (det svåraste steget
  // först), sedan "Your shop in.", och sedan 2026-11-16 säger den vad Produlog
  // ÄR ("A product catalog for every customer."). Dörren är fortfarande
  // butiken: fältet "Try it with your shop:" och inget kalkylark i hjälten.
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).not.toContainText(/spreadsheet|kalkylark|CSV/i);
  await expect(page.getByText(/Try it with your shop|Prova med din butik/).first()).toBeVisible();
});
