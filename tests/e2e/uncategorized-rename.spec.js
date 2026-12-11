import { test, expect } from './fixtures';
import { goToPlace, openLadder } from './contentPopover';

// Att döpa om kapitlet "(Uncategorized)" ska ÄNDRA katalogen
// (kortet `cat-rename-uncategorized-noop`, Calle 2026-09-03).
//
// Calle markerade bandet, skrev "Caps" i DATA ▸ NAME — och ingenting hände.
// Två tysta rötter, båda av samma sort: bandet bar en PÅHITTAD ETIKETT i
// stället för sitt värde.
//   1. Raderna bär en TOM cell; jämförelsen '' === '(Uncategorized)' gav noll.
//   2. Inspektorn föll tillbaka på ett objekt utan `colIndex`, kolumnuppslaget
//      landade på strängen "(Uncategorized)", och `renameCategoryValue` gjorde
//      `if (colIdx < 0) return` — utan ett ljud.
//
// 🔑 DET HÄR TESTET MÅSTE VARA ETT E2E. Unit-testerna i uncategorizedRename
// bevisar bucketen och storen var för sig; det som faktiskt var trasigt var
// LEDNINGEN mellan dem — vilken kategori inspektorn skickar vidare. Precis den
// sortens hål [reference_tests_prove_parts] handlar om.

const BAND = '[data-page] [data-role="sectionTitle"]';

async function openCatalogWithUncategorized(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);

  // Maja-seeden har kategori på ALLA åtta rader, så tomrummet måste skapas.
  // Samma seed-väg som category-meta-keys.spec redan använder.
  await page.evaluate(async () => {
    const { default: useTableStore } = await import('/src/store/useTableStore.js');
    const st = useTableStore.getState();
    const catIdx = st.headers.findIndex((h) => h.role === 'category-1' || h.type === 'category');
    const rows = st.rows.map((r, i) => (i < 2 ? { ...r, cells: r.cells.map((c, ci) => (ci === catIdx ? '' : c)) } : r));
    useTableStore.setState({ rows });
  });

  await goToPlace(page, 'catalog');
  await page.getByRole('button', { name: /^Layout$/i }).first().click();
  // Editorn öppnar på Hela katalogen (kort `insp-root-as-start`): Gruppera efter bor i Produktsidor.
  await openLadder(page);
  await page.locator('[data-ladder] [data-rung="page"]').click();
  await page.getByRole('button', { name: /^(Group by|Gruppera efter)$/i }).first().click();
  await page.locator('[data-groupby-col]').first().click({ force: true });
  await expect.poll(() => page.locator(BAND).count(), { timeout: 30_000 }).toBeGreaterThan(0);
}

/** Texterna i katalogens kapitelband, som en läsare ser dem. */
function bandTexts(page) {
  return page.locator(BAND).allInnerTexts();
}

test('tomrummet renderas som ett eget kapitelband', async ({ page }) => {
  await openCatalogWithUncategorized(page);
  const texts = await bandTexts(page);
  expect(texts.join(' | ')).toMatch(/Uncategorized|\bOther\b|Övrigt/i);
});

test('ett namn på tomrummet ändrar rubriken i katalogen — inte bara i fältet', async ({ page }) => {
  await openCatalogWithUncategorized(page);

  const band = page.locator(BAND).filter({ hasText: /Uncategorized|\bOther\b|Övrigt/i }).first();
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await expect(page.locator('[data-layout-picker="section-style"]')).toBeVisible({ timeout: 15_000 });

  // Växeln till DATA — samma genväg som category-band-inspector.spec dokumenterar.
  await page.locator('[data-section-edit-data]').click();
  const nameInput = page.locator('[data-category-name-input]');
  await expect(nameInput).toBeVisible({ timeout: 15_000 });

  // Fältet står TOMT med en uppmaning: tomrummet har inget namn att skriva
  // över, det ska namnges. Att förifylla "(Uncategorized)" var precis vad som
  // fick det att se ut som ett vanligt namnbyte som tyst misslyckades.
  await expect(nameInput).toHaveValue('');
  await expect(nameInput).toHaveAttribute('placeholder', /name this chapter/i);

  await nameInput.fill('Caps');
  await nameInput.press('Enter');

  // DOMEN: rubriken på canvas. Inget annat räknas.
  // Skiftlägesokänsligt med flit: bandet RENDERAS i versaler (`labelStyle:
  // 'caps'`), så ett /Caps/-mönster hade fällt en fungerande fix.
  await expect.poll(async () => (await bandTexts(page)).join(' | '), { timeout: 15_000 })
    .toMatch(/caps/i);
  expect((await bandTexts(page)).join(' | ')).not.toMatch(/Uncategorized|\bOther\b|Övrigt/i);
});

test('omdöpningen skriver de faktiska cellerna, inte bara etiketten', async ({ page }) => {
  await openCatalogWithUncategorized(page);
  const band = page.locator(BAND).filter({ hasText: /Uncategorized|\bOther\b|Övrigt/i }).first();
  await band.scrollIntoViewIfNeeded();
  await band.click({ force: true });
  await page.locator('[data-section-edit-data]').click();
  const nameInput = page.locator('[data-category-name-input]');
  await expect(nameInput).toBeVisible({ timeout: 15_000 });
  await nameInput.fill('Caps');
  await nameInput.press('Enter');

  const filled = await page.evaluate(async () => {
    const { default: useTableStore } = await import('/src/store/useTableStore.js');
    const st = useTableStore.getState();
    const catIdx = st.headers.findIndex((h) => h.role === 'category-1' || h.type === 'category');
    return st.rows.filter((r) => !r._groupHeader).map((r) => r.cells[catIdx]);
  });
  // Två rader tömdes i uppställningen — båda ska nu bära det nya namnet.
  expect(filled.filter((v) => v === 'Caps')).toHaveLength(2);
  expect(filled.filter((v) => !String(v || '').trim())).toHaveLength(0);
});
