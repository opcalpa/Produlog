import { test, expect } from './fixtures';

// Kortet `mood-image-chooser`: sajtens egna kampanjbilder ska vara ETT kryss
// från att ligga i biblioteket — och rutan får aldrig vara en grind.
//
// Testet fäster på data-attribut, aldrig etiketttext (smoke blev röd
// 2026-08-27 på just det).
//
// Kandidaterna seedas via localStorage i stället för att köra en riktig
// URL-import: importen är nätverksberoende och långsam, och det vi vaktar här
// är VAD SOM HÄNDER MED KANDIDATERNA — att de överlever till rutan, att ett
// avbockat kryss faktiskt utesluter bilden, och att resten landar i
// biblioteket. Skörden själv har sina egna vakter (siteImageVariantParity).
// Adresserna pekar på appens egna demo-assets, så bilderna laddas på riktigt
// utan att lämna localhost.

const PATHS = [
  '/demo-assets/maja/life-1.jpg',
  '/demo-assets/maja/life-2.jpg',
  '/demo-assets/maja/cover.jpg',
];

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';

/** Adresserna byggs ur sidans origin — testporten är inte dev-porten. */
function srcsOf(page) {
  const origin = new URL(page.url()).origin;
  return PATHS.map((p) => new URL(p, origin).href);
}

async function openAddMenu(page) {
  await page.addInitScript((paths) => {
    try {
      localStorage.setItem('pl-analytics-consent', 'denied');
      const raw = localStorage.getItem('produlog-ui-prefs');
      const prefs = raw ? JSON.parse(raw) : {};
      prefs.siteImageCandidates = {
        host: 'goatlane.com',
        images: paths.map((p, i) => ({
          src: new URL(p, location.origin).href,
          alt: `Candidate ${i + 1}`,
          w: 1200,
          h: 800,
        })),
      };
      localStorage.setItem('produlog-ui-prefs', JSON.stringify(prefs));
    } catch { /* storage blocked */ }
  }, PATHS);
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);

  // Raden bor under + Add sedan 2026-11-30 (vänstermenyns Resurser är borta).
  await page.locator('[data-add-menu-trigger]').click();
}

/**
 * Bildernas src som de FAKTISKT syns i katalogens bildpanel.
 *
 * 🔑 Läses ur DOM:en, inte ur localStorage: i gästläge skriver bildstoren
 * varken localStorage eller IDB (`persist()` returnerar direkt när guestMode är
 * satt), så en lagringsavläsning hade varit tom oavsett om funktionen fungerade
 * eller inte — ett test som alltid faller av fel skäl. Panelen är dessutom det
 * användaren ser, och det är påståendet: bilden är valbar där bilder väljs.
 */
async function panelImageSrcs(page) {
  // Biblioteket nås genom + Add → Image (rutan med bildbiblioteket).
  if (!(await page.locator('[data-library-picker]').count())) {
    await page.locator('[data-add-menu-trigger]').click();
    await page.locator('[data-add-item="image"]').click();
    await page.locator('[data-library-picker]').waitFor({ state: 'visible', timeout: 10_000 });
  }
  return page.locator('[data-library-picker] img').evaluateAll((els) => els.map((e) => e.src));
}

// Demots bibliotek har redan samma bilder (kandidaterna pekar på demots egna
// filer), så testet räknar FÖRÄNDRINGEN per adress, inte förekomsten.
const countOf = (srcs, url) => srcs.filter((s) => s === url).length;
async function baseline(page) {
  const srcs = await panelImageSrcs(page);
  await page.keyboard.press('Escape');
  await page.locator('[data-library-picker]').waitFor({ state: 'hidden', timeout: 10_000 });
  return srcs;
}

test('raden öppnar rutan, avbockat utesluts, resten hamnar i biblioteket', async ({ page }) => {
  await openAddMenu(page);
  await page.keyboard.press('Escape');
  const before = await baseline(page);
  await page.locator('[data-add-menu-trigger]').click();

  // Ingången är EN tyst rad, inte en tredje knapp bredvid Upload/Pixabay.
  const entry = page.locator('[data-site-images-entry]');
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('3');
  await expect(entry).toContainText('goatlane.com');

  await entry.click();
  const box = page.locator('[data-site-image-picker]');
  await expect(box).toBeVisible();

  // 🔑 ALLA FÖRVALDA. Mätt på goatlane.com: 7 av 7 kandidater var användbara,
  // så att kräva sju ikryssningar vore att beskatta det rätta svaret.
  await expect(box.locator('[data-site-image][data-picked="true"]')).toHaveCount(3);

  // Bocka AV en bild.
  const urls = srcsOf(page);
  const dropped = urls[1];
  await box.locator(`[data-site-image="${dropped}"]`).click();
  await expect(box.locator(`[data-site-image="${dropped}"]`)).toHaveAttribute('data-picked', 'false');
  await expect(box.locator('[data-site-images-add]')).toContainText('2');

  await box.locator('[data-site-images-add]').click();
  await expect(box).toBeHidden();

  // Exakt de ikryssade ligger i biblioteket — den avbockade gör det inte.
  await expect.poll(async () => {
    const srcs = await panelImageSrcs(page);
    return {
      kept: countOf(srcs, urls[0]) === countOf(before, urls[0]) + 1 && countOf(srcs, urls[2]) === countOf(before, urls[2]) + 1,
      dropped: countOf(srcs, dropped) !== countOf(before, dropped),
    };
  }, { timeout: 10_000 }).toEqual({ kept: true, dropped: false });

  // Frågan är besvarad: raden under + Add tystnar.
  await page.keyboard.press('Escape');
  await page.locator('[data-library-picker]').waitFor({ state: 'hidden', timeout: 10_000 });
  await page.locator('[data-add-menu-trigger]').click();
  await expect(page.locator('[data-add-item="image"]')).toBeVisible();
  await expect(page.locator('[data-site-images-entry]')).toHaveCount(0);
});

test('rutan är ingen grind — "Inte nu" stänger den utan att lägga till något', async ({ page }) => {
  await openAddMenu(page);
  await page.keyboard.press('Escape');
  const before = await baseline(page);
  await page.locator('[data-add-menu-trigger]').click();
  await page.locator('[data-site-images-entry]').click();
  const box = page.locator('[data-site-image-picker]');
  await expect(box).toBeVisible();

  await box.locator('[data-site-images-skip]').click();
  await expect(box).toBeHidden();

  const srcs = await panelImageSrcs(page);
  for (const url of srcsOf(page)) expect(countOf(srcs, url), url).toBe(countOf(before, url));
  await expect(page.locator('[data-site-images-entry]')).toHaveCount(0);
});
