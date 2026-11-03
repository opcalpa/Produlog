import { test, expect } from './fixtures';

// Gästens väg TILLBAKA från en dålig inläsning (kort
// `ingest-url-revert-whole-import`).
//
// Calle, live i en investerardemo 2026-08-26: läste in en butiks-URL som gäst på
// Maja Linen Studio, resultatet blev dåligt, och det gick inte att komma tillbaka
// till demodatan. Tre hål samverkade — produktbenet låg utanför varje ångra-spår,
// toasten levde 12 sekunder, och reload behåller medvetet gästens import.
//
// Testet gör inte en riktig nätverksimport (den vore icke-deterministisk och
// skulle bränna gästkvoten, se reference_guest_quota_measurement). Det sätter i
// stället DISKLÄGET en import lämnar efter sig — vilket är exakt vad appen
// bootar från — och kräver att båda utgångarna fungerar.

const NAME = '[data-role="productName"]';
const MAJA = 'Lina Bedlinen Set';

/** Diskläget efter en URL-import: främmande rader + gäst-claim (+ ev. snapshot). */
async function seedImportedState(page, { withSnapshot }) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });

  await page.evaluate(async (withSnap) => {
    const mod = await import('/src/data/demoSeeds/index.js').catch(() => import('/src/data/demoSeeds.js'));
    const seedTable = mod.DEMO_SEEDS.maja.table;
    const headers = seedTable.headers;
    const row = (id, label) => ({ id, cells: headers.map((h, j) => (j === 0 ? label : '')) });

    if (withSnap) {
      // Snapshotten bär ett IGENKÄNNBART läge, så testet kan skilja "snapshotten
      // lades tillbaka" från "seeden kördes" — ordningen mellan de två är en
      // regel i sig: gästens eget arbete före importen måste vinna över seeden.
      localStorage.setItem('pl-ingest-undo', JSON.stringify({
        at: Date.now(), kind: 'ingestBoth', host: 'testbutik.se', demoBrandId: 'maja',
        table: { headers, rows: [row(1, 'ANGRAD-1'), row(2, 'ANGRAD-2')] },
        profile: null, catalog: null, uiPrefs: null, images: null,
      }));
    } else {
      localStorage.removeItem('pl-ingest-undo');
    }
    localStorage.setItem('produlog-data', JSON.stringify({ headers, rows: [row(900, 'ZZIMPORT900')] }));
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now(), kind: 'import', rows: 1 }));
  }, withSnapshot);

  await page.goto('/demo/catalog');
  // Importen ÖVERLEVER omladdningen — dagens (medvetna) beteende, och exakt
  // det som gör en väg tillbaka nödvändig.
  await expect(page.locator(NAME).filter({ hasText: 'ZZIMPORT900' }).first()).toBeVisible({ timeout: 45_000 });
}

test('gäst: "Ångra inläsningen" tar tillbaka läget före importen — och överlever en omladdning', async ({ page }) => {
  await seedImportedState(page, { withSnapshot: true });

  // Affordansen är KVARSTÅENDE, inte en toast: den finns kvar efter reload,
  // långt efter att en 12-sekunderstoast hade försvunnit.
  await expect(page.getByText(/Inläst från testbutik\.se|Imported from testbutik\.se/)).toBeVisible();

  await page.getByRole('button', { name: /Ångra inläsningen|Undo import/ }).click();

  await expect(page.locator(NAME).filter({ hasText: 'ANGRAD-1' }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(NAME).filter({ hasText: 'ZZIMPORT900' })).toHaveCount(0);

  // Den övergivna importen får inte adopteras vid en efterföljande registrering,
  // och det ska inte gå att "ångra" två gånger.
  const state = await page.evaluate(() => ({
    claim: localStorage.getItem('pl-guest-claim'),
    snapshot: localStorage.getItem('pl-ingest-undo'),
  }));
  expect(state.claim).toBeNull();
  expect(state.snapshot).toBeNull();
  await expect(page.getByRole('button', { name: /Ångra inläsningen|Undo import/ })).toHaveCount(0);
});

test('gäst: "Återställ demodata" fungerar UTAN snapshot — golvet för att komma ut', async ({ page }) => {
  await seedImportedState(page, { withSnapshot: false });

  // Ingen ångra-väg finns här. Före den här fixen var väljaren en no-op på det
  // varumärke man redan stod på (`id === current` → return), så enda utvägen var
  // att byta till ett annat demo-brand och tillbaka — vilket ingen hittar.
  await expect(page.getByRole('button', { name: /Ångra inläsningen|Undo import/ })).toHaveCount(0);

  page.on('dialog', () => { throw new Error('ingen systemruta ska visas'); });
  await page.getByRole('combobox', { name: /Demo brand|Demo-brand/ }).selectOption('__restore__');
  await page.locator('[data-dialog-confirm]').click();

  await expect(page.locator(NAME).filter({ hasText: MAJA }).first()).toBeVisible({ timeout: 45_000 });
  await expect(page.locator(NAME).filter({ hasText: 'ZZIMPORT900' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('pl-guest-claim'))).toBeNull();
});
