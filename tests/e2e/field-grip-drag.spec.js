import { test, expect } from './fixtures';

// Fältgreppet ska gå att TA TAG I med en riktig mus (kort
// `field-grip-discoverability`).
//
// Calle 2026-08-26, på live: "nej det funkar inte och nej det är inte tydligt
// visuellt heller". Skärmbilden visade en blå textmarkering — draget hade blivit
// webbläsarens eget text-drag, aldrig vårt. Mätt: greppet låg 3 px UTANFÖR
// fältet, och renderas bara medan pekaren är över fältet, så att korsa luften
// mot greppet avmonterade det innan man nådde fram.
//
// Det här testet gör det en människa gör — med Playwrights riktiga mus, inte
// syntetiska events: hovra texten, glid åt vänster till greppet, tryck, dra
// till priset, släpp. Tre saker måste stämma:
//   1. ordningen ändras på ALLA kort (katalogregel, inte per kort)
//   2. tolknings-overlayen tänder INTE (se dragTypes.js)
//   3. ingen text blir markerad (fel c i useFieldDrag)

const FIELD_ROLES = ['productName', 'productMeta', 'productPrice', 'productDesc'];

// 🔑 Bara korten PÅ SIDORNA. Pagineringen renderar en osynlig mät-kopia av
// korten utanför skärmen (reference_pagination_engine), och den ligger FÖRE
// sidorna i DOM:en — `first()` utan avgränsning träffade mät-kopian, som
// aldrig blir synlig. Det var första körningens fel, inte appens.
const VISIBLE_CARD = '[data-page] [data-role="productCard"]';

/** Fältordningen per synligt kort, som rollnamn i DOM-ordning. */
function readOrders(page) {
  return page.evaluate(({ roles, sel }) => {
    return [...document.querySelectorAll(sel)].map((card) =>
      [...card.querySelectorAll('[data-role]')]
        .map((el) => el.getAttribute('data-role'))
        .filter((r) => roles.includes(r)));
  }, { roles: FIELD_ROLES, sel: VISIBLE_CARD });
}

/**
 * Viewport-koordinater för ett elements mitt, mätta INNE i sidan. page.mouse
 * arbetar i just viewport-koordinater, så det här är den enda koordinatrymd
 * som garanterat stämmer med var Chrome hit-testar. Playwrights boundingBox()
 * gav ~70 px fel på den här canvasen (mätt 2026-08-26: fältets vänsterkant
 * 384 i sidan, 304 enligt boundingBox) och fick hover() att sikta under
 * sidopanelen — ett falskt "intercepts pointer events".
 */
async function centerOf(locator) {
  return locator.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
}

test('greppet går att ta tag i med musen och flyttar fältet på alla kort', async ({ page }) => {
  // Cookie-bannern ligger fixed längst ner med extremt z-index och skulle
  // täcka målet. En besökare som redan tagit ställning ser den inte.
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);

  const card = page.locator(VISIBLE_CARD).first();
  await card.scrollIntoViewIfNeeded();
  const name = card.locator('[data-role="productName"]').first();
  // 🔑 Priset bär INTE rollen productPrice i den täthet demon renderar
  // (`minimal`): grenen skriver `isName ? ROLE.name : ROLE.meta`, så priset
  // är ett productMeta med "kr" i. Det är kortet
  // `price-not-own-object-on-normal-cards` i miniatyr — inte det här testets
  // sak att lösa. Målet är därför "sista fältet på kortet", vilket är det som
  // faktiskt syns, i stället för en roll som inte finns.
  const target = card.locator('[data-role="productMeta"]').last();
  await expect(name).toBeVisible();
  await expect(target).toBeVisible();

  const before = await readOrders(page);
  expect(before.length, 'behöver flera kort att bevisa katalogregeln på').toBeGreaterThan(1);
  const nameIdxBefore = before[0].indexOf('productName');
  expect(nameIdxBefore, 'namnet måste finnas på kortet').toBeGreaterThanOrEqual(0);
  expect(before[0].length, 'behöver minst två fält att byta plats på').toBeGreaterThan(1);
  // Alla kort ska starta i SAMMA ordning — annars kan slutkontrollen inte
  // skilja "katalogregeln höll" från "korten var redan olika".
  for (const order of before) expect(order.indexOf('productName')).toBe(nameIdxBefore);

  // 🔑 KOORDINATER RÄKNAS ALDRIG UT HÄR. Canvasen kör CSS `zoom`, och
  // boundingBox() ger en annan koordinatrymd än den Chrome hit-testar i
  // (reference_measure_dont_derive: "offsetWidth EJ gBCR pga zoom"). Första
  // varianten räknade ut greppets mitt ur boundingBox — och sonden visade att
  // det låg scroll-behållaren där, inte greppet. Playwrights locator.hover()
  // siktar på elementet självt och VERIFIERAR att det tar emot pekaren; är
  // greppet täckt får vi "intercepts pointer events" i stället för ett tyst
  // miss. Det är också närmare vad en hand gör.

  // 1) Hovra TEXTEN — greppet finns inte förrän då. Koordinater ur sidan,
  //    aldrig ur boundingBox (se centerOf).
  const nc = await centerOf(name);
  await page.mouse.move(nc.x, nc.y);
  // Etiketten är i18n: sv "Dra för att flytta fältet på alla kort", en "Drag to
  // reorder this field on every card". Matcha båda — inte hookens interna
  // reservtext "Reorder field", som aldrig når skärmen när i18n är laddad.
  const grip = card.getByRole('button', { name: /flytta fältet|reorder/i }).first();
  await expect(grip, 'greppet ska dyka upp vid hover').toBeVisible({ timeout: 3_000 });

  // 2) Greppet får inte täcka en enda BOKSTAV — och måste ändå vara gripbart.
  //
  //    🔑 DEN HÄR ASSERTIONEN BYTTE FORM 2026-08-27, och det är värt en rad om
  //    varför. Fram till dess krävde den att greppets MITT låg inne i fältet.
  //    Det var aldrig ett mål i sig — det var en PROXY för "greppet får inte
  //    klippas bort av en förfader", vilket var buggen d40e723 löste. Cowork
  //    mätte sedan priset för proxyn: greppet ritades ovanpå textens början
  //    ("LINA BEDLINEN SET" lästes som "▪NA BEDLINEN SET"). Fältgreppet mäter
  //    numera rännstenen och lägger sig utanför texten — antingen i en rännsten
  //    som redan finns (tabellrubrikerna) eller i en det skjuter fram med en
  //    transform (korten). Proxyn blev då falsk medan kravet bakom den står
  //    kvar, så testet prövar nu kravet DIREKT: ingen bokstav täckt, och
  //    greppets egen mittpunkt träffar greppet (= varken klippt eller täckt).
  const placement = await grip.evaluate((g) => {
    const field = g.parentElement;
    // Textens första tecken, inte fältets ruta: frågan är om en BOKSTAV göms.
    // Greppets egen ⠿-glyf ligger i samma element och måste därför hoppas över.
    const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (g.contains(n) ? NodeFilter.FILTER_REJECT
        : (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)),
    });
    let letter = null;
    let n;
    while ((n = walker.nextNode())) {
      const r = document.createRange();
      r.setStart(n, 0); r.setEnd(n, 1);
      const b = r.getBoundingClientRect();
      if (b.width || b.height) { letter = b; break; }
    }
    const me = g.getBoundingClientRect();
    const cx = me.left + me.width / 2;
    const cy = me.top + me.height / 2;
    return {
      coversLetter: letter ? me.right > letter.left + 0.5 : null,
      hitsGrip: document.elementFromPoint(cx, cy) === g,
      measured: !!letter,
    };
  });
  expect(placement.measured, 'kunde inte mäta textens första tecken').toBe(true);
  expect(placement.coversLetter, 'greppet får inte ligga över textens första bokstav').toBe(false);
  expect(placement.hitsGrip, 'greppets mitt måste träffa greppet — annars är det klippt eller täckt').toBe(true);

  // 3) Glid från texten TILL greppet i små steg — som en hand — och kräv att
  //    greppet är det som faktiskt ligger under pekaren när vi är framme.
  //    Är det klippt eller täckt säger felet VAD som ligger där i stället.
  const gc = await centerOf(grip);
  for (let x = nc.x; x >= gc.x; x -= 3) await page.mouse.move(x, gc.y);
  await page.mouse.move(gc.x, gc.y);
  const under = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    const grip = document.querySelector('[data-page] span[draggable][title]');
    const field = grip?.parentElement;
    const gr = grip?.getBoundingClientRect();
    const stack = document.elementsFromPoint(x, y).slice(0, 4)
      .map((e) => `${e.tagName}${e.getAttribute('data-role') ? '#' + e.getAttribute('data-role') : ''}${e === grip ? '=GRIP' : ''}`).join(' > ');
    return {
      isGrip: el === grip,
      what: el ? `${el.tagName}${el.getAttribute('data-role') ? '#' + el.getAttribute('data-role') : ''}` : 'null',
      diag: `grepp i DOM=${!!grip} fältets overflow=${field ? getComputedStyle(field).overflow : '-'} ` +
        `grepp@${gr ? `${Math.round(gr.left)}-${Math.round(gr.right)},${Math.round(gr.top)}-${Math.round(gr.bottom)}` : '-'} pekare@${Math.round(x)},${Math.round(y)} stack: ${stack}`,
    };
  }, gc);
  expect(under.isGrip, `greppet ska ligga under pekaren vid sin egen mitt — där ligger: ${under.what} — ${under.diag}`).toBe(true);
  await expect(grip, 'greppet ska överleva att pekaren når det').toBeVisible();

  // 4) Tryck, dra till sista fältet, släpp. Riktiga musevent → riktig HTML5-DnD.
  //    Rensa ev. gammal markering först, så kontrollen nedan mäter DRAGET.
  await page.evaluate(() => {
    window.getSelection()?.removeAllRanges();
    // Sond: VAR i DnD-kedjan bryts det? Räknas i capture-fas så inget
    // stopPropagation kan gömma ett steg.
    const s = { dragstart: 0, dragover: 0, drop: 0, dropRole: null, dragend: 0 };
    window.__dnd = s;
    window.addEventListener('dragstart', () => { s.dragstart += 1; }, true);
    window.addEventListener('dragover', () => { s.dragover += 1; }, true);
    window.addEventListener('drop', (e) => { s.drop += 1; s.dropRole = e.target?.closest?.('[data-role]')?.getAttribute('data-role') || null; }, true);
    window.addEventListener('dragend', () => { s.dragend += 1; }, true);
  });
  const nameText = (await name.innerText()).trim();
  await page.mouse.down();
  // Chromium startar HTML5-drag efter första rörelsen med knappen nere; de
  // följande stegen ger dragover på målet. Koordinater ur sidan.
  const tc = await centerOf(target);
  await page.mouse.move(gc.x + 2, gc.y + 2, { steps: 2 });
  await page.mouse.move(tc.x, tc.y, { steps: 10 });
  await page.mouse.move(tc.x + 1, tc.y, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(500);

  const dnd = await page.evaluate(() => window.__dnd);
  expect(dnd.dragstart, `DnD startade aldrig från greppet: ${JSON.stringify(dnd)}`).toBeGreaterThan(0);
  expect(dnd.drop, `inget drop nådde ett fält: ${JSON.stringify(dnd)}`).toBeGreaterThan(0);

  // 5) Tolkningen får inte ha tänt, och ingen text får vara markerad.
  // 🔑 Matcha overlayens EXAKTA rubrik (i18n-nyckel ingestDropTitle), inte
  // lösa ord: "link" finns i vanlig copy ("Send the catalog as a link") och
  // gav ett falskt larm i första körningen.
  const side = await page.evaluate(() => ({
    ingestArmed: ['Drop to add to your catalog', 'Släpp för att lägga till i din katalog']
      .some((w) => document.body.innerText.includes(w)),
    selectedText: String(window.getSelection && window.getSelection()).trim(),
  }));
  expect(side.ingestArmed, 'tolknings-overlayen ska INTE tända av ett fältdrag').toBe(false);
  // Fel c: att dra i fältet får inte bli en TEXTMARKERING av fältet (den blå
  // överstrykningen i Calles skärmbild). Mäts som "namnet är inte markerat" —
  // inte som "inget alls är markerat", för en muspekare som passerar sidkanten
  // kan nudda rälsens sidnummer utan att det har med fältet att göra.
  expect(side.selectedText, 'fältets text får inte markeras av ett fältdrag').not.toContain(nameText);

  // 6) Namnet flyttade — och på VARJE kort, inte bara det jag drog i.
  //    (Tabell-lägets kolumndrag har ett eget test längst ner i filen.)
  //    Mäts som namnets POSITION bland fälten: två fält delar rollen
  //    productMeta, så en ren rollsekvens räcker inte för att se flytten.
  const after = await readOrders(page);
  const nameIdxAfter = after[0].indexOf('productName');
  expect(nameIdxAfter, 'namnet ska ha flyttat på första kortet').not.toBe(nameIdxBefore);
  for (let i = 1; i < after.length; i++) {
    expect(after[i].indexOf('productName'), `kort ${i} ska ha namnet på samma nya plats som kort 0`).toBe(nameIdxAfter);
  }
});

// TABELL-LÄGET: dra en kolumnrubrik → kolumnen flyttar. Calle 2026-08-26, direkt
// efter att kortens grepp börjat fungera: "verkar jag inte kunna flytta om
// kolumner i Table läge". Mätt: det fanns inget drag alls på canvasen i
// tabell-läget — bara vänstermenyns kolumnlista. Nu sitter samma grepp på
// kolumnrubrikerna, och ordningen skrivs till catalogSelectedColumns (tabellens
// egen sanning), inte till kortens cardFieldOrder.
test('tabell-läget: dra en kolumnrubrik flyttar kolumnen', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);

  // Byt till tabell-läget SOM EN ANVÄNDARE: Design → Layout → "Table".
  // (window.__produlogDev finns bara på /__preview-fixturen, och den renderar
  // bare-läget utan drag-handtag — så det måste vara riktiga klick här.)
  await page.locator('[data-rail-word]').filter({ hasText: /^(Catalog|Katalog)$/i }).click();
  await page.getByRole('button', { name: /^Layout$/i }).first().click();
  // Miniatyrväljaren (2026-08-27): beskrivningen är en hover-titel, inte text.
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();
  const ths = page.locator('[data-page] th[data-role="tableColumnHeader"]');
  await expect.poll(() => ths.count(), { timeout: 30_000 }).toBeGreaterThan(1);

  const headerTexts = () => page.evaluate(() =>
    [...document.querySelectorAll('[data-page] th[data-role="tableColumnHeader"]')].map((th) => th.innerText.replace(/⠿/g, '').trim()));
  const before = await headerTexts();
  const first = ths.first();
  const target = ths.nth(1);

  // Tabellen kan ligga under vecket efter lägesbytet — en pekare utanför
  // viewporten hovrar ingenting.
  await first.scrollIntoViewIfNeeded();
  const fc = await centerOf(first);
  await page.mouse.move(fc.x, fc.y);
  const grip = first.getByRole('button', { name: /flytta kolumnen|move this column/i });
  await expect(grip, 'greppet ska dyka upp på kolumnrubriken vid hover').toBeVisible({ timeout: 3_000 });

  const gc = await centerOf(grip);
  for (let x = fc.x; x >= gc.x; x -= 3) await page.mouse.move(x, gc.y);
  await page.mouse.move(gc.x, gc.y);
  await page.mouse.down();
  const tc = await centerOf(target);
  await page.mouse.move(gc.x + 2, gc.y + 2, { steps: 2 });
  await page.mouse.move(tc.x, tc.y, { steps: 10 });
  await page.mouse.move(tc.x + 1, tc.y, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(600);

  const after = await headerTexts();
  expect(after, 'kolumnordningen ska ha ändrats').not.toEqual(before);
  expect(after[1], 'första kolumnen ska nu ligga på plats två').toBe(before[0]);
  // Ingen import-overlay, ingen textmarkering — samma skydd som på korten.
  const side = await page.evaluate(() => ({
    ingestArmed: ['Drop to add to your catalog', 'Släpp för att lägga till i din katalog'].some((w) => document.body.innerText.includes(w)),
    selected: String(window.getSelection && window.getSelection()).trim(),
  }));
  expect(side.ingestArmed).toBe(false);
  expect(side.selected).not.toContain(before[0]);
});
