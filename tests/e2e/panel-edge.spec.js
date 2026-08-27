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

const EDGE = '[data-panel-edge]';
// 🔑 Kanterna adresseras på NAMN, inte på ordningstal. Sedan SIDOR-listen fick
// en egen kant (2026-08-27) finns det tre, och listen ligger FÖRST i DOM:en —
// ett `.first()` som menade vänstermenyn pekade plötsligt på listen.
const edgeOf = (page, name) => page.locator(`[data-panel-edge="${name}"]`);

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect.poll(() => page.locator(EDGE).count(), { timeout: 20_000 }).toBe(3);
}

/** Klick = mousedown + mouseup på samma punkt. Gesten avgörs i mouseup. */
async function clickEdge(page, name) {
  const edge = edgeOf(page, name);
  const box = await edge.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 200);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(400);
}

test('klick på kanten fäller ihop panelen — och lämnar bara linjen kvar', async ({ page }) => {
  await openCatalog(page);
  const left = edgeOf(page, 'sidebar');
  await expect(left).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('aside.pl-root')).toBeVisible();

  await clickEdge(page, 'sidebar');

  await expect(left).toHaveAttribute('aria-expanded', 'false');
  // Panelen renderas INTE. En 0-bredds-aside hade fortfarande legat kvar som ett
  // osynligt band över canvasens vänsterkant.
  await expect(page.locator('aside.pl-root')).toHaveCount(0);

  // Och det som är kvar är smalt. Måttet är kantens egen träffyta (12 px),
  // inte den 92 px-kolumn Inspektorn brukade lämna efter sig.
  const box = await left.boundingBox();
  expect(box.width).toBeLessThanOrEqual(14);

  await clickEdge(page, 'sidebar');
  await expect(left).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('aside.pl-root')).toBeVisible();
});

test('hopfälld Inspektor lämnar ingen tom spalt, och sidan står stilla i mitten', async ({ page }) => {
  await openCatalog(page);
  const right = edgeOf(page, 'inspector');

  const centre = () => page.evaluate(() => {
    const r = document.querySelector('[data-page]').getBoundingClientRect();
    return Math.round(r.left + r.width / 2);
  });
  const before = await centre();

  await clickEdge(page, 'inspector');
  await expect(right).toHaveAttribute('aria-expanded', 'false');

  // 🔑 Det här är fyndet Calle rapporterade: hopfälld var panelen en 92 px bred
  // kolumn där bara en kort knapp låg högst upp. Nu ska nästan ingenting ligga
  // till höger om kanten.
  const space = await page.evaluate(() => {
    const e = document.querySelector('[data-panel-edge="inspector"]').getBoundingClientRect();
    return Math.round(window.innerWidth - e.left);
  });
  expect(space, 'ingen bred tom spalt till höger om kanten').toBeLessThanOrEqual(20);

  // Canvasen håller undan lika mycket som panelen tog, så sidan inte hoppar.
  expect(Math.abs((await centre()) - before)).toBeLessThanOrEqual(2);
});

test('valet överlever både en markering och en omladdning', async ({ page }) => {
  await openCatalog(page);
  await clickEdge(page, 'sidebar');
  await clickEdge(page, 'inspector');
  await expect(edgeOf(page, 'sidebar')).toHaveAttribute('aria-expanded', 'false');
  await expect(edgeOf(page, 'inspector')).toHaveAttribute('aria-expanded', 'false');

  // En effekt nollställde förut Inspektorns läge vid VARJE markering, så ett
  // hopfällt läge varade till nästa klick i katalogen.
  await page.locator('[data-page] [data-role="productCard"]').first().click({ force: true });
  await page.waitForTimeout(600);
  await expect(edgeOf(page, 'inspector'), 'en markering får inte fälla ut en panel man stängt').toHaveAttribute('aria-expanded', 'false');

  await page.reload();
  await expect.poll(() => page.locator(EDGE).count(), { timeout: 45_000 }).toBe(3);
  await expect(edgeOf(page, 'sidebar')).toHaveAttribute('aria-expanded', 'false');
  await expect(edgeOf(page, 'inspector')).toHaveAttribute('aria-expanded', 'false');
});

test('drag ändrar bredden, och drar man tillräckligt långt snäpper panelen ihop', async ({ page }) => {
  await openCatalog(page);
  const width = () => page.evaluate(() => Math.round(document.querySelector('aside.pl-root')?.getBoundingClientRect().width || 0));
  const start = await width();

  const drag = async (dx) => {
    const box = await edgeOf(page, 'sidebar').boundingBox();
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
  await expect(edgeOf(page, 'sidebar')).toHaveAttribute('aria-expanded', 'true');

  // Långt inåt betyder "bort med den", inte "smalast möjliga".
  await drag(-400);
  await expect(edgeOf(page, 'sidebar')).toHaveAttribute('aria-expanded', 'false');
});

// ── SIDOR-listen fick samma kant (Calle 2026-08-27) ────────────────────────
//
// "jag vill faktiskt ha en liknande linje så jag kan justera på samma sätt
// bredd och dölja helt även Page/sidor railsen till vänster om vänster menyn,
// kan vi ordna en exakt lika dan där?"
//
// Listen var den enda panelen i editorn som varken gick att bredda eller dölja.

const RAIL = '[data-page-rail]';

test('SIDOR-listen fälls ihop av ett klick och lämnar bara linjen', async ({ page }) => {
  await openCatalog(page);
  const rail = edgeOf(page, 'pageRail');
  await expect(rail).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(RAIL)).toBeVisible();

  await clickEdge(page, 'pageRail');

  await expect(rail).toHaveAttribute('aria-expanded', 'false');
  // Listen renderas INTE — samma regel som vänstermenyn. En 0-bredds-div hade
  // fortfarande fångat pekaren längs canvasens vänsterkant.
  await expect(page.locator(RAIL)).toHaveCount(0);
  const box = await rail.boundingBox();
  expect(box.width, 'hopfälld ska bara kantens träffyta vara kvar').toBeLessThanOrEqual(14);

  await clickEdge(page, 'pageRail');
  await expect(rail).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(RAIL)).toBeVisible();
});

test('SIDOR-listen går att dra bredare, och bredden överlever en omladdning', async ({ page }) => {
  await openCatalog(page);
  const railWidth = () => page.evaluate((sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().width || 0), RAIL);
  const start = await railWidth();
  expect(start).toBeGreaterThan(60);

  const box = await edgeOf(page, 'pageRail').boundingBox();
  const y = box.y + 200;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) await page.mouse.move(box.x + box.width / 2 + (70 * i) / 12, y);
  await page.mouse.up();
  await page.waitForTimeout(400);

  const wider = await railWidth();
  expect(wider, 'draget ska ändra bredden, inte toggla').toBeGreaterThan(start);
  await expect(edgeOf(page, 'pageRail')).toHaveAttribute('aria-expanded', 'true');

  // Miniatyrerna följer bredden — annars är breddandet bara tomrum.
  const thumb = await page.evaluate((sel) => {
    const t = document.querySelector(`${sel} [data-page-thumb]`);
    return t ? Math.round(t.getBoundingClientRect().width) : 0;
  }, RAIL);
  expect(thumb, 'miniatyren ska växa med listen').toBeGreaterThan(60);

  await page.reload();
  await expect.poll(() => page.locator(EDGE).count(), { timeout: 45_000 }).toBe(3);
  expect(Math.abs((await railWidth()) - wider), 'bredden ska överleva en omladdning').toBeLessThanOrEqual(2);
});

test('drar man listen långt inåt snäpper den ihop', async ({ page }) => {
  await openCatalog(page);
  const box = await edgeOf(page, 'pageRail').boundingBox();
  const y = box.y + 200;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) await page.mouse.move(box.x + box.width / 2 - (300 * i) / 12, y);
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(edgeOf(page, 'pageRail')).toHaveAttribute('aria-expanded', 'false');
});
