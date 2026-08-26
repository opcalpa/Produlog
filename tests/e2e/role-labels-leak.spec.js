import { test, expect } from './fixtures';

// Kortet `cowork-technical-labels-leak` (Coworks fynd 7): hover-brickan skrev
// rollnamnet ihopskrivet ("PRODUCTNAME", "COLORVARIANTS") och Inspektorns
// rubrik visade element-id:t (`col-h1::title`). "Just den sortens detalj som
// avgör om ett verktyg känns premium eller som någons interna admin-panel."
//
// Vakten läser ::after-innehållet ur den RENDERADE stilen, inte ur attributet:
// det är det enda som bevisar att den mänskliga etiketten faktiskt vann över
// `content: attr(data-role)` i index.css.

const CARD = '[data-page] [data-role="productCard"]';

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 30_000 });
}

test('hover-brickan visar en mänsklig etikett, aldrig ett variabelnamn', async ({ page }) => {
  await openCatalog(page);

  const labels = await page.evaluate((sel) => {
    const card = document.querySelector(sel);
    const out = [];
    for (const el of card.querySelectorAll('[data-element-id][data-role]')) {
      const content = getComputedStyle(el, '::after').content;
      out.push({ role: el.getAttribute('data-role'), content });
    }
    return out;
  }, CARD);

  expect(labels.length, 'kortet måste ha selekterbara objekt att märka').toBeGreaterThan(0);

  for (const { role, content } of labels) {
    // "none"/"normal" = ingen bricka på den rollen; det är inte ett läckage.
    if (!content || content === 'none' || content === 'normal') continue;
    const text = content.replace(/^["']|["']$/g, '');
    expect(text, `rollen ${role} visar sitt maskinnamn`).not.toBe(role);
    // camelCase = ett variabelnamn som slunkit igenom.
    expect(text, `rollen ${role} visar camelCase: "${text}"`).not.toMatch(/[a-z][A-Z]/);
    // Ett attr()-fallback skulle ge exakt rollsträngen; en riktig etikett har
    // ett mellanslag eller är ett eget ord ("Price", "Product name").
    expect(text.length).toBeGreaterThan(0);
  }
});

test('Inspektorns rubrik visar rollen, inte element-id:t', async ({ page }) => {
  await openCatalog(page);

  const name = page.locator(`${CARD} [data-role="productName"]`).first();
  await name.scrollIntoViewIfNeeded();
  await name.click();

  // Rubriken ska INTE innehålla adressen. Före fixen föll en ENSAM markering
  // alltid till `primary.id` — `sameRole` kräver `multi`.
  const inspector = page.locator('text=/row-|col-|::/');
  await expect(inspector, 'ett element-id får aldrig stå som rubrik').toHaveCount(0);

  // …och den mänskliga etiketten ska synas någonstans i Inspektorn.
  await expect(page.getByText(/Product name|Produktnamn/i).first()).toBeVisible({ timeout: 10_000 });
});
