import { test, expect } from './fixtures';

// Panelkanten gör allt (kort `editor-panels-edge-collapse`).
//
// Calle 2026-08-26, om den hopfällda Inspektorn: "det blir massa white space
// under för att texten Inspector måste få plats ovanför, vill få bort denna
// white space helt" — och om vänstermenyn: "om man bara klickar en gång på
// linjen så collapsar den istället, och finns kvar som tunn linje mot kanten."
//
// Tre saker måste hålla, och alla tre var trasiga före 2026-08-27:
//   1. Hopfälld panel lämnar BARA kanten — ingen bred tom kolumn.
//   2. Klick fäller, klick fäller ut. Samma linje, ingen extra knapp.
//   3. Läget överlever en omladdning OCH nästa markering i katalogen.

const EDGE = '[role="button"][aria-expanded]';

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect.poll(() => page.locator(EDGE).count(), { timeout: 20_000 }).toBe(2);
}

/** Klick = mousedown + mouseup på samma punkt. Gesten avgörs i mouseup. */
async function clickEdge(page, which) {
  const edge = page.locator(EDGE).nth(which);
  const box = await edge.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 200);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(400);
}

test('klick på kanten fäller ihop panelen — och lämnar bara linjen kvar', async ({ page }) => {
  await openCatalog(page);
  const left = page.locator(EDGE).first();
  await expect(left).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('aside.pl-root')).toBeVisible();

  await clickEdge(page, 0);

  await expect(left).toHaveAttribute('aria-expanded', 'false');
  // Panelen renderas INTE. En 0-bredds-aside hade fortfarande legat kvar som ett
  // osynligt band över canvasens vänsterkant.
  await expect(page.locator('aside.pl-root')).toHaveCount(0);

  // Och det som är kvar är smalt. Måttet är kantens egen träffyta (12 px),
  // inte den 92 px-kolumn Inspektorn brukade lämna efter sig.
  const box = await left.boundingBox();
  expect(box.width).toBeLessThanOrEqual(14);

  await clickEdge(page, 0);
  await expect(left).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('aside.pl-root')).toBeVisible();
});

test('hopfälld Inspektor lämnar ingen tom spalt, och sidan står stilla i mitten', async ({ page }) => {
  await openCatalog(page);
  const right = page.locator(EDGE).last();

  const centre = () => page.evaluate(() => {
    const r = document.querySelector('[data-page]').getBoundingClientRect();
    return Math.round(r.left + r.width / 2);
  });
  const before = await centre();

  await clickEdge(page, 1);
  await expect(right).toHaveAttribute('aria-expanded', 'false');

  // 🔑 Det här är fyndet Calle rapporterade: hopfälld var panelen en 92 px bred
  // kolumn där bara en kort knapp låg högst upp. Nu ska nästan ingenting ligga
  // till höger om kanten.
  const space = await page.evaluate((sel) => {
    const els = [...document.querySelectorAll(sel)];
    const e = els[els.length - 1].getBoundingClientRect();
    return Math.round(window.innerWidth - e.left);
  }, EDGE);
  expect(space, 'ingen bred tom spalt till höger om kanten').toBeLessThanOrEqual(20);

  // Canvasen håller undan lika mycket som panelen tog, så sidan inte hoppar.
  expect(Math.abs((await centre()) - before)).toBeLessThanOrEqual(2);
});

test('valet överlever både en markering och en omladdning', async ({ page }) => {
  await openCatalog(page);
  await clickEdge(page, 0);
  await clickEdge(page, 1);
  await expect(page.locator(EDGE).first()).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator(EDGE).last()).toHaveAttribute('aria-expanded', 'false');

  // En effekt nollställde förut Inspektorns läge vid VARJE markering, så ett
  // hopfällt läge varade till nästa klick i katalogen.
  await page.locator('[data-page] [data-role="productCard"]').first().click({ force: true });
  await page.waitForTimeout(600);
  await expect(page.locator(EDGE).last(), 'en markering får inte fälla ut en panel man stängt').toHaveAttribute('aria-expanded', 'false');

  await page.reload();
  await expect.poll(() => page.locator(EDGE).count(), { timeout: 45_000 }).toBe(2);
  await expect(page.locator(EDGE).first()).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator(EDGE).last()).toHaveAttribute('aria-expanded', 'false');
});

test('drag ändrar bredden, och drar man tillräckligt långt snäpper panelen ihop', async ({ page }) => {
  await openCatalog(page);
  const width = () => page.evaluate(() => Math.round(document.querySelector('aside.pl-root')?.getBoundingClientRect().width || 0));
  const start = await width();

  const drag = async (dx) => {
    const box = await page.locator(EDGE).first().boundingBox();
    const y = box.y + 200;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) {
      await page.mouse.move(box.x + box.width / 2 + (dx * i) / 12, y);
    }
    await page.mouse.up();
    await page.waitForTimeout(400);
  };

  await drag(80);
  expect(await width(), 'dragget ska ändra bredden, inte toggla').toBeGreaterThan(start);
  await expect(page.locator(EDGE).first()).toHaveAttribute('aria-expanded', 'true');

  // Långt inåt betyder "bort med den", inte "smalast möjliga".
  await drag(-400);
  await expect(page.locator(EDGE).first()).toHaveAttribute('aria-expanded', 'false');
});
