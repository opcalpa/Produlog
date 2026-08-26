import { test, expect } from './fixtures';

// Regressionsvakt för Coworks F8 (kort `cowork-grid-keystrokes-while-panel-open`).
//
// BUGGEN: DataTable lyssnar på `document` och hör därför VARJE tangenttryck på
// sidan. Den gamla vakten frågade "är målet en input/textarea?" — och det räcker
// inte, för ett klick INNE i Kaisas panel som missar textarean (headern, ett
// meddelande, paddingen) lämnar fokus på en vanlig div eller på <body>, exakt
// som ett klick i en rutnätscell gör. De två fallen går inte att skilja åt på
// fokus. Följden: det man skrev till assistenten hamnade i den aktiva cellen och
// skrev över produktdata, och Enter la till en spökrad — tyst. Värsta sortens
// bugg: offret upptäcker den inte.
//
// FIXEN spårar senaste POINTERDOWN i stället för fokus. Ytor som äger
// tangentbordet märker sig med `data-keyboard-scope`.
//
// 🔑 VARFÖR TESTET FINNS FASTÄN BUGGEN ÄR FIXAD: kortet stängdes 2026-08-25 på
// en MANUELL A/B-körning, och Coworks pass 3 kunde inte återskapa buggen — två
// observationer som båda är färskvara. Kortet bad självt om "en formell
// regressionstest innan den stängs helt ur bevakningen". Det här är den.
//
// 🔑 VARFÖR DET ÄR ETT A/B OCH INTE EN ENSAM ASSERTION: första utkastet var
// VAKUÖST — det passerade även med vakten avstängd, för uppställningen (Escape
// efter cellklicket) rensade markeringen, och skrivvägen kräver
// `ctx.anchor && sel.size`. Ett grönt utfall bevisade ingenting. Nu gör
// KONTROLLFASEN samma gest utan Kaisa och KRÄVER att datat ändras; slutar den
// fasen fungera faller testet på uppställningen i stället för att tyst sluta
// vakta.
//
// 🔑 ORDNINGEN ÄR MEDVETEN: vaktfasen körs FÖRST. Kontrollfasen ändrar data,
// vilket i demoläge fäller upp gäst-modalen ("Sign up to save your changes")
// som täcker hela skärmen och blockerar alla följande klick. Med kontrollen
// sist behöver testet aldrig avfärda den.

/** Radantal + cellinnehåll — exakt det buggen förstörde. */
function snapshot(page) {
  return page.evaluate(() => ({
    rows: document.querySelectorAll('tbody tr').length,
    cells: [...document.querySelectorAll('td')].map((c) => c.innerText.trim()).join('|'),
  }));
}

async function openMajaTable(page) {
  // /demo är en varumärkesväljare tills ett varumärke ÄR valt.
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('td').count(), { timeout: 30_000 }).toBeGreaterThan(10);
}

/** Assistentens knapp bär stjärnikonen; den har ingen egen testkrok. */
async function openAssistant(page) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button[aria-label]')]
      .find((x) => x.querySelector('svg path[d^="M12 3l1.7"]'));
    b?.click();
  });
  // Lokaliseras via en EGEN krok, aldrig via `data-keyboard-scope`: ett test som
  // hittar panelen genom vakten faller på att lokatorn försvann i stället för på
  // att produktdata skrevs över, och bevisar då ingenting.
  const panel = page.locator('[data-testid="assistant-panel"]');
  await expect(panel).toBeVisible({ timeout: 15_000 });
  return panel;
}

test('tangenttryck som hör till Kaisa når aldrig rutnätet', async ({ page }) => {
  await openMajaTable(page);
  const cell = page.locator('td').filter({ hasText: /^[A-Za-zÅÄÖåäö]/ }).first();

  // ── FAS 1 · VAKTEN ──────────────────────────────────────────────────────
  // Markera en cell, öppna Kaisa, och klicka sedan där Cowork klickade: inne i
  // panelen men UTANFÖR textarean (överkanten). Det är hela buggen i en gest.
  await cell.click();
  const panel = await openAssistant(page);
  await panel.click({ position: { x: 40, y: 8 } });

  const beforeGuard = await snapshot(page);
  expect(beforeGuard.rows, 'behöver rader att skydda').toBeGreaterThan(0);

  await page.keyboard.type('fyll i beskrivningarna');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);

  const afterGuard = await snapshot(page);
  expect(afterGuard.rows, 'Enter fick INTE skapa en spökrad').toBe(beforeGuard.rows);
  expect(afterGuard.cells, 'ingen cell fick skrivas över').toBe(beforeGuard.cells);

  // ── FAS 2 · KONTROLL ────────────────────────────────────────────────────
  // Samma gest utan att Kaisa äger tangentbordet. MÅSTE ändra datat — annars
  // vaktade fas 1 ingenting och testet ska falla högljutt.
  await page.getByRole('button', { name: /^(Stäng|Close)$/ }).click();
  await expect(panel).toBeHidden({ timeout: 10_000 });

  const beforeControl = await snapshot(page);
  await cell.click();
  await page.keyboard.type('Kontroll');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);

  const afterControl = await snapshot(page);
  expect(
    afterControl.cells,
    'KONTROLL: rutnätet måste ta emot tangenter när panelen är stängd — annars vaktar fas 1 ingenting',
  ).not.toBe(beforeControl.cells);
});
