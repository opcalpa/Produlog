import { test, expect } from './fixtures';

// Kort template-journey-preview-revert (dom 2026-12-01, ritat 12-02):
// raden under mallen säger vad den ändrar, klick = prova utan att spara,
// Använd fastställer och lägger Min version först, som tar tillbaka exakt.
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('produlog-catalog-pages') || '{}').documentStyles);

test('prova en mall på datorn: inget sparas, Tillbaka och Min version ger exakt det förra', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).first().click();
  await page.goto('/demo/catalog');
  const section = page.locator('[data-tour="section-template"]');
  await expect(section).toBeVisible({ timeout: 30_000 });
  if ((await section.getAttribute('data-collapsible')) !== 'open') await section.locator('button').first().click();

  await expect(page.locator('[data-template-card="luxury-noir"] [data-template-line]')).toHaveText(/Mörk|Dark/);
  const before = await saved(page);

  await page.locator('[data-template-try="warm-sand"]').click();
  await expect(page.locator('[data-template-trial="warm-sand"]')).toBeVisible();
  expect((await saved(page)).templateId).toBe(before.templateId);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-template-trial]')).toHaveCount(0);
  expect(await saved(page)).toEqual(before);

  await page.locator('[data-template-try="warm-sand"]').click();
  await page.locator('[data-template-trial] [data-trial-apply]').click();
  await expect.poll(async () => (await saved(page)).templateId).toBe('warm-sand');

  await page.locator('[data-template-try="mine"]').click();
  await page.locator('[data-template-trial="mine"] [data-trial-apply]').click();
  await expect.poll(() => saved(page)).toEqual(before);
});

// Tillägg 1 punkt 4: mallen står kvar som val när hon justerar, och det syns.
test('en justerad mall säger "· ändrad", och Tillbaka till mallens original sparar hennes version', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).first().click();
  await page.goto('/demo/catalog');
  const section = page.locator('[data-tour="section-template"]');
  await expect(section).toBeVisible({ timeout: 30_000 });
  if ((await section.getAttribute('data-collapsible')) !== 'open') await section.locator('button').first().click();

  const active = page.locator('[data-template-state="active"]');
  await expect(active).toBeVisible();
  // Nyss seedad mall = oförändrad.
  await expect(page.locator('[data-template-original]')).toHaveCount(0);
  await page.evaluate(async () => {
    const store = (await import('/src/store/useCatalogPageStore.js')).default;
    store.getState().setDocumentStyle({ fontSize: (store.getState().documentStyles.fontSize || 10) + 5 });
  });
  await expect(active).toContainText(/ändrad|edited/);
  await page.locator('[data-template-original]').click();
  await expect(page.locator('[data-template-trial]')).toBeVisible();
  await page.locator('[data-template-trial] [data-trial-apply]').click();
  await expect(page.locator('[data-template-original]')).toHaveCount(0);
  await expect(page.locator('[data-template-card="mine"]')).toBeVisible();
});

// Tillägg 1 punkt 2: hennes justeringar kan följa med till nästa mall, med ett klick.
test('Behåll mina justeringar slår om katalogen under provet, och Tillbaka ger exakt det förra', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).first().click();
  await page.goto('/demo/catalog');
  const section = page.locator('[data-tour="section-template"]');
  await expect(section).toBeVisible({ timeout: 30_000 });
  if ((await section.getAttribute('data-collapsible')) !== 'open') await section.locator('button').first().click();
  await expect(page.locator('[data-template-state="active"]')).toBeVisible();

  const font = () => page.evaluate(async () => (await import('/src/store/useCatalogPageStore.js')).default.getState().documentStyles.fontSize);
  await page.evaluate(async () => {
    const store = (await import('/src/store/useCatalogPageStore.js')).default;
    store.getState().setDocumentStyle({ fontSize: 31 });
  });
  await page.locator('[data-template-try="warm-sand"]').click();
  const keep = page.locator('[data-template-trial] [data-trial-keep]');
  await expect(keep).toHaveAttribute('aria-pressed', 'false');
  expect(await font()).not.toBe(31);
  await keep.click();
  await expect(keep).toHaveAttribute('aria-pressed', 'true');
  expect(await font()).toBe(31);
  await page.locator('[data-trial-back]').click();
  expect((await saved(page)).fontSize).toBe(31);
  expect((await saved(page)).templateId).not.toBe('warm-sand');
});

// Läge 2026-12-07 (UX-rond): allt man ändrade medan man provade en mall försvann vid Använd.
test('en ändring gjord under provet följer med vid Använd och står kvar efter omladdning', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).first().click();
  await page.goto('/demo/catalog');
  const section = page.locator('[data-tour="section-template"]');
  await expect(section).toBeVisible({ timeout: 30_000 });
  if ((await section.getAttribute('data-collapsible')) !== 'open') await section.locator('button').first().click();

  await page.locator('[data-template-try="warm-sand"]').click();
  await expect(page.locator('[data-template-trial="warm-sand"]')).toBeVisible();
  // Samma väg som panelens kontroller: storens setDocumentStyle.
  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useCatalogPageStore.js'));
    (await import(url)).default.getState().setDocumentStyle({ accentColor: '#0a7d4f' });
  });
  await expect(page.locator('[data-template-trial] [data-trial-back]')).toHaveText(/kastar 1|drops 1/);
  await page.locator('[data-template-trial] [data-trial-apply]').click();
  await expect.poll(async () => (await saved(page)).accentColor).toBe('#0a7d4f');
  await page.reload();
  await expect.poll(async () => (await saved(page)).templateId).toBe('warm-sand');
  expect((await saved(page)).accentColor).toBe('#0a7d4f');
});
