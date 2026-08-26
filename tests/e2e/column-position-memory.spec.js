import { test, expect } from './fixtures';

// Kortet `cowork-hidden-field-loses-position` (Coworks fynd 3): "Category låg
// på plats 4; dölj → bocka i igen → hamnar näst sist."
//
// Roten: urvalet är en LISTA av index och inget mer. `filter(c => c !== index)`
// glömmer platsen och `[...selected, index]` kan bara lägga sist — ingen av dem
// har någonsin vetat var fältet stod. Platsen bor nu i ett minne bredvid
// urvalet (src/lib/columnOrderMemory.js).
//
// "Dölj" ska kännas som en STRÖMBRYTARE, inte som "ta bort och lägg till sist".

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

/** Kolumnurvalets ordning, som appen faktiskt sparar den. */
function selection(page) {
  return page.evaluate(() => {
    try {
      const raw = localStorage.getItem('produlog-ui-prefs');
      return raw ? (JSON.parse(raw).catalogSelectedColumns || null) : null;
    } catch { return null; }
  });
}

test('ett dolt fält kommer tillbaka på SIN plats, inte sist', async ({ page }) => {
  await openCatalog(page);

  // 🔑 Kolumnlistan ligger i en HOPFÄLLD sektion, och ett första utkast av det
  // här testet föll på "…intercepts pointer events". Att klicka på ett
  // produktnamn öppnar Innehåll → Produktinfo (kortet
  // `selection-reveals-left-menu-row`) — alltså exakt den väg en användare tar
  // dit, i stället för att testet knackar på panelrubriker.
  const name = page.locator('[data-page] [data-role="productCard"] [data-role="productName"]').first();
  await expect(name).toBeVisible({ timeout: 30_000 });
  await name.scrollIntoViewIfNeeded();
  await name.click();

  // 🔑 KOLUMNRADERNA ADRESSERAS PÅ INDEX, INTE PÅ KRYSSRUTORNAS ORDNINGSTAL.
  // Ett första utkast räknade `input[type=checkbox]:checked` — men listan
  // börjar med "Select All" och slutar med bildmapparnas rutor, så
  // ordningstal 3 var inte kolumn 3. Raderna bär `data-column-index`.
  const rows = page.locator('[data-column-index]');
  await expect.poll(() => rows.count(), { timeout: 30_000 }).toBeGreaterThan(3);

  const boxOf = (colIndex) => page.locator(`[data-column-index="${colIndex}"] input[type="checkbox"]`);
  const orderInMenu = () => page.evaluate(() => [...document.querySelectorAll('[data-column-index]')]
    .map((el) => Number(el.getAttribute('data-column-index'))));

  // EN FÄRSK DEMO STÅR I AUTO-LÄGE: `catalogSelectedColumns` är null tills
  // användaren rör listan. Materialisera den först, annars finns ingen sparad
  // ordning att pröva emot.
  const menu = await orderInMenu();
  const last = menu[menu.length - 1];
  await boxOf(last).scrollIntoViewIfNeeded();
  await boxOf(last).uncheck();
  await boxOf(last).check();

  const before = await selection(page);
  expect(before, 'urvalet ska nu vara en riktig lista').not.toBeNull();
  expect(before.length, 'demot måste ha minst fyra valda kolumner').toBeGreaterThan(3);
  const gone = before[3];

  await boxOf(gone).scrollIntoViewIfNeeded();
  await boxOf(gone).uncheck();

  const hidden = await selection(page);
  expect(hidden, 'att bocka av ska ta bort exakt den kolumnen').not.toContain(gone);
  expect(hidden.length).toBe(before.length - 1);

  await boxOf(gone).scrollIntoViewIfNeeded();
  await boxOf(gone).check();

  const after = await selection(page);
  expect(after, 'kolumnen ska vara tillbaka').toContain(gone);
  // 🔑 SJÄLVA FYNDET: före fixen låg den sist (eller näst sist bakom en pinnad
  // bildroll-kolumn). Nu ska den ligga där den stod.
  expect(after.indexOf(gone), `kolumnen hamnade på plats ${after.indexOf(gone) + 1} i stället för 4`).toBe(3);
});
