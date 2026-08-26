import { test, expect } from './fixtures';

// Kortet `cowork-field-menu-move-up-down` (Coworks fynd 9): fältmenyn kunde
// dölja ett fält och byta ordningsläge, men inte flytta ETT fält. "Vill man
// lägga priset under namnet men behålla allt annat måste man dra."
//
// 🔑 Menyn måste arbeta i SAMMA ordning som draget. Skulle den härleda en egen
// hade "Flytta upp" betytt något annat än att dra ett steg uppåt — två bilder
// av samma regel, den klass av fel som kostat oss fyra gånger.

const CARD = '[data-page] [data-role="productCard"]';

function fieldsOnCard(page) {
  return page.evaluate((sel) => {
    const card = document.querySelector(sel);
    return card
      ? [...card.querySelectorAll('[data-role]')]
        .map((e) => e.getAttribute('data-role'))
        .filter((r) => r.startsWith('product') && r !== 'productCard' && r !== 'productImage')
        .join(',')
      : '';
  }, CARD);
}

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 30_000 });
}

test('"Flytta ner" flyttar fältet ett steg — på ALLA kort, och går att ångra', async ({ page }) => {
  await openCatalog(page);

  const before = (await fieldsOnCard(page)).split(',');
  expect(before.length, 'kortet måste ha minst två textfält att byta plats på').toBeGreaterThan(1);

  // Första fältet: "Flytta upp" ska vara omöjligt, "Flytta ner" möjligt.
  const first = page.locator(`${CARD} [data-role="${before[0]}"]`).first();
  await first.scrollIntoViewIfNeeded();
  await first.click({ button: 'right' });

  const up = page.getByRole('button', { name: /^(Move up|Flytta upp)$/ });
  const down = page.getByRole('button', { name: /^(Move down|Flytta ner)$/ });
  await expect(up, 'översta fältet kan inte flyttas upp').toBeDisabled();
  await expect(down).toBeEnabled();
  await down.click();

  const after = (await fieldsOnCard(page)).split(',');
  expect(after[0]).toBe(before[1]);
  expect(after[1]).toBe(before[0]);

  // Katalogregel, inte kortregel: varje kort ska ha bytt.
  const allCards = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((card) => [...card.querySelectorAll('[data-role]')]
    .map((e) => e.getAttribute('data-role'))
    .filter((r) => r.startsWith('product') && r !== 'productCard' && r !== 'productImage')
    .join(',')), CARD);
  const distinct = [...new Set(allCards)];
  expect(distinct, 'ordningen måste vara densamma på varje kort').toHaveLength(1);

  // Samma ångra-historik som draget (undoBus).
  const undo = page.locator('button[title*="Undo"], button[title*="Ångra"]').first();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect.poll(() => fieldsOnCard(page), { timeout: 15_000 }).toBe(before.join(','));
});

test('exakt ett fält kan inte flyttas upp, och exakt ett kan inte flyttas ner', async ({ page }) => {
  await openCatalog(page);

  // 🔑 TVÅ ANTAGANDEN FÖLL PÅ MÄTNING HÄR, BÅDA I TESTET:
  //   1. "sista fältet i DOM:en är sist i ordningen" — nej: PreviewCards ritar
  //      priset i en EGEN gren utanför `cardTextOrder.map`.
  //   2. "en roll = ett element" — nej: Majas kort har TVÅ `productMeta`, så
  //      `.first()` klickade samma element två gånger och det sista fältet
  //      nåddes aldrig. Mätt i DOM:en: [productImage, productName, productMeta,
  //      productMeta, colorVariants].
  // Testet väljer därför på INDEX, och prövar invarianten i stället för en
  // gissad ändpunkt: ändarna finns, och det är precis två av dem.
  //   3. …och `CARD` matchar VARJE kort, inte ett. Utan `.first()` räknade
  //      testet 24 fält över åtta kort och fick åtta ändpunkter i vardera
  //      riktningen. Mätt: per kort är ordningen [namn, SKU, pris], och det är
  //      namnet som inte kan flyttas upp och priset som inte kan flyttas ner.
  const fields = page.locator(CARD).first()
    .locator('[data-role^="product"]:not([data-role="productCard"]):not([data-role="productImage"])');
  const count = await fields.count();
  expect(count).toBeGreaterThan(1);

  let noUp = 0;
  let noDown = 0;
  for (let i = 0; i < count; i += 1) {
    const el = fields.nth(i);
    await el.scrollIntoViewIfNeeded();
    await el.click({ button: 'right' });
    const up = page.getByRole('button', { name: /^(Move up|Flytta upp)$/ });
    const down = page.getByRole('button', { name: /^(Move down|Flytta ner)$/ });
    await expect(up).toBeVisible();
    if (await up.isDisabled()) noUp += 1;
    if (await down.isDisabled()) noDown += 1;
    await page.keyboard.press('Escape');
  }

  expect(noUp, 'precis ett fält ligger överst').toBe(1);
  expect(noDown, 'precis ett fält ligger nederst').toBe(1);
});
