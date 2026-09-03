// NATTLOOPEN — obemannad fyndjakt på Produlogs auth-fria ytor.
//
// Calles ja 2026-09-03: "kör nattloopen". Villkoren jag satte och som gäller:
//   · LOCALHOST, aldrig prod. Prod delar Supabase-data med riktiga konton och
//     har en gästkvot per IP som curl och Chrome äter ur samma skål.
//   · BARA FYND. Loopen skriver JSONL + ett BACKLOG-utkast. Den rör aldrig
//     källkod. Sex timmars oövervakade fixar mot prod-repot är inte värt det,
//     remote eller ej.
//
// VARFÖR PRODULOG GÅR ATT KÖRA OBEMANNAT: /demo/* är auth-fritt och renderar
// SAMMA komponenter som medlemsappen (TablePage, CatalogPage, ImagesPage,
// ProfilePage, OnboardingWizard). Det var precis inloggningen som blockerade
// Cowork i augusti — den väggen finns inte här.
//
// VAD DEN HITTAR (mätt klass, inte gissad — sex träffar dygnet 2026-09-02):
// kontroller som ljuger, konsolfel, osynlig text (färg ≈ bakgrund), horisontell
// scroll på mobilbredd, tomma vyer, tillstånd som inte överlever en omladdning.
// VAD DEN INTE HITTAR: om något KÄNNS rätt. Det är Coworks jobb och Calles.
//
// ── V2, 2026-09-04 ────────────────────────────────────────────────────────
// Första körningen KONVERGERADE: 20 varv, 1 fynd, och varv 2–20 hittade
// ingenting nytt. Slutsatsen är inte "ytorna är rena" utan "loopen såg allt den
// KUNDE se efter ett varv". Fler varv av samma sak är bränd CPU. V2 byter
// därför repetition mot TÄCKNING och lägger till de klasser dygnets riktiga
// buggar tillhörde:
//
//  1. DJUPET. Loopen stannade på sidans första skärm. Sex kontroller som SÅG ut
//     att fungera men var bortkopplade från renderaren (2026-09-02) bodde alla
//     bakom en dragspelssektion i sidomenyn — mark loopen aldrig beträdde. V2
//     öppnar varje sektion och kör om läsbarhets- och kontrollproven där inne.
//  2. FRÅNKOPPLAD KONTROLL (reference_disconnected_control). Starkare än
//     "död knapp": kontrollen ÄNDRAR sitt eget tillstånd — så dead-control-
//     provet ser en förändring och tiger — men KATALOGEN ändras inte. Mätt sex
//     gånger på ett dygn. V2 mäter `[data-page]`-innehållet före och efter.
//  3. SPRÅKMIXEN. Appen byter språk mitt i flödet (demo-väljaren hårdkodad
//     engelska, editorn autodetekterar svenska) — mätt på en riktig kund
//     2026-09-03 och fortfarande öppet. Mäts bara i APP-CHROMET, aldrig i
//     innehållet: seedens copy ÄR engelsk och det är inte en bugg.
//  4. OÖVERSATT NYCKEL. En saknad i18n-nyckel renderar sitt eget namn
//     (`obLogoReadFailed`) mitt i gränssnittet.
//  5. KONVERGENS. Tre varv utan ett enda nytt fynd = klart. Loopen säger det
//     och slutar, i stället för att köra vidare till deadline.
//  6. ROTATION. Varje varv väljer nästa demo-varumärke. Tre datamängder ser mer
//     än ett varumärke sett tre gånger.

import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.NATTLOOP_BASE || 'http://localhost:5003';
const OUT_DIR = path.resolve('.claude/nattloop');
const JSONL = path.join(OUT_DIR, 'fynd.jsonl');
const DRAFT = path.join(OUT_DIR, 'backlog-utkast.md');
const DEADLINE = Date.now() + Number(process.env.NATTLOOP_MINUTES || 300) * 60_000;

fs.mkdirSync(OUT_DIR, { recursive: true });

// Ytorna. Alla auth-fria. `/demo` behöver ett valt varumärke först — pick() nedan.
const SURFACES = [
  { id: 'landing', url: '/' },
  { id: 'pricing', url: '/pricing' },
  { id: 'privacy', url: '/privacy-policy' },
  { id: 'tos', url: '/tos' },
  { id: 'demo-picker', url: '/demo', fresh: true },
  { id: 'demo-table', url: '/demo/', pick: true },
  { id: 'demo-catalog', url: '/demo/catalog', pick: true },
  { id: 'demo-images', url: '/demo/images', pick: true },
  { id: 'demo-profile', url: '/demo/profile', pick: true },
  { id: 'demo-onboarding', url: '/demo/onboarding', pick: true },
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];
const THEMES = ['light', 'dark'];

// Känd godartad brus — samma lista som e2e-fixturen, plus dev-serverns eget.
const BENIGN = [
  /ResizeObserver loop/i, /Failed to fetch/i, /NetworkError/i, /Load failed/i,
  /\[vite\]/i, /Download the React DevTools/i, /favicon/i,
  /PostHog|posthog|analytics|gtag/i,
  // net::-fel säger något om MASKINEN, inte om appen: en sandlåda utan utgående
  // nät ger ERR_NAME_NOT_RESOLVED på varje extern bild. Loopen kan inte skilja
  // "fel adress i koden" från "ingen internetanslutning", och att rapportera
  // båda som buggar hade fyllt morgonpasset med miljöbrus.
  /net::ERR_/i,
];

// 🔑 KLICKA ALDRIG DESSA. Loopen är läsande; en knapp som raderar, exporterar
// eller hämtar över nätet bryter både det löftet och gästkvoten per IP.
const FORBIDDEN = /radera|delete|ta bort|remove|logga ut|sign out|log out|export|exportera|betal|pay|upgrade|uppgradera|hämta|fetch|import|generera|generate|återställ|reset|publicera|publish|skicka|send|dela|share/i;

const findings = [];
let round = 0;

function record(f) {
  // Nyckeln utelämnar `ctx` (bredd/tema) MED FLIT: samma osynliga text
  // rapporterades fyra gånger i provkörningen, en per bredd × tema. Det är ETT
  // fynd sett fyra gånger, inte fyra fynd — och en rapport som blåser upp sin
  // egen längd är svårare att triagera, inte mer värd.
  const key = `${f.surface}|${f.kind}|${f.detail}`.slice(0, 300);
  if (findings.some((x) => x.key === key)) return; // dedupe över varv
  const rec = { ...f, key, round, at: new Date().toISOString() };
  findings.push(rec);
  fs.appendFileSync(JSONL, JSON.stringify(rec) + '\n');
  console.log(`FYND [${f.kind}] ${f.surface}: ${f.detail.slice(0, 120)}`);
}

// Rotationen (v2). Tre datamängder ser mer än ett varumärke sett tre gånger:
// olika kolumnuppsättningar, olika mallar, olika bildmängder — och därmed olika
// grenar i renderaren. `round % BRANDS.length` väljer per varv.
const BRANDS = [/Maja Linen Studio/, /Nordbrenn/, /Argile/];

/** Välj ett demo-varumärke så /demo/* har data att rendera. */
async function pickBrand(page) {
  await page.goto(`${BASE}/demo`, { waitUntil: 'domcontentloaded' });
  const wanted = BRANDS[(round - 1) % BRANDS.length];
  for (const re of [wanted, ...BRANDS]) {
    const btn = page.getByRole('button', { name: re }).first();
    try {
      await btn.waitFor({ timeout: re === wanted ? 15_000 : 3_000 });
      await btn.click();
      await page.waitForTimeout(2500);
      return true;
    } catch { /* nästa varumärke — ett saknat seed är inte ett fynd */ }
  }
  return false;
}

/**
 * 🔑 TVÅ MÄTNINGAR, INTE EN (v2, kalibrerat 2026-09-04).
 *
 * Kalibreringskörningen rapporterade `"Dining" 1.18:1` på demo-tabellen. Mätt
 * för hand i samma vy: texten är rgb(24,24,27) på rgb(250,250,247) — 17:1, fullt
 * läsbar. Fyndet var alltså en ögonblicksbild MITT I temaomslaget: `.app-themed`
 * målas om när katalogens stilar hydreras, och under den halvsekunden bär
 * elementet den ena temans förgrund mot den andras bakgrund.
 *
 * Samma familj som glyferna och enstaka bokstäverna som föll i förra
 * kalibreringen — de MÄTS som osynliga för att de just då ÄR det. Fixen är
 * generell och billig: mät två gånger med 1,2 s mellan, och behåll bara det som
 * står kvar i BÅDA. En riktig svart-på-svart-bugg går inte över av sig själv.
 */
async function findInvisibleText(page) {
  const first = await measureInvisibleText(page);
  if (!first.length) return [];
  await page.waitForTimeout(1200);
  const second = await measureInvisibleText(page);
  const stable = new Set(second.map((t) => t.text));
  return first.filter((t) => stable.has(t.text));
}

async function measureInvisibleText(page) {
  return page.evaluate(() => {
    // 🔑 TVÅ FÄRGRYMDER, INTE EN (roten till kalibreringens enda "hög"-fynd,
    // mätt 2026-09-04). Loopen rapporterade `"Dining" 1.18:1` två körningar i
    // rad, och fyndet överlevde till och med dubbelmätningen — men var falskt.
    //
    // Chrome svarar INTE alltid med `rgb(r, g, b)`. För en färg som gått genom
    // en modern färgfunktion får man `color(srgb 0.962667 0.962667 0.951373)`,
    // med komponenterna i 0–1 i stället för 0–255. Den gamla parsern plockade
    // ut talen med en siffer-regex och läste 0.96 som 0.96 AV 255 — alltså
    // nästan svart. Varje ljus yta med en modern färg blev därmed "osynlig
    // text", och just den ytan är hela demo-tabellen.
    //
    // En falsk klass som fyrar på en HEL YTA är värre än ingen klass: den
    // dränker morgonpasset i brus som ser ut som en riktig svart-på-svart-bugg,
    // och den familjen har vi faktiskt haft sex gånger. Därför parsas båda
    // syntaxerna, och allt som varken är rgb() eller color(srgb …) hoppas över
    // hellre än gissas.
    const parse = (c) => {
      const s = String(c || '');
      const srgb = s.match(/^color\(srgb\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)(?:\s*\/\s*([\d.eE+-]+))?\s*\)$/);
      if (srgb) {
        return {
          r: parseFloat(srgb[1]) * 255,
          g: parseFloat(srgb[2]) * 255,
          b: parseFloat(srgb[3]) * 255,
          a: srgb[4] === undefined ? 1 : parseFloat(srgb[4]),
        };
      }
      const m = s.match(/^rgba?\(([^)]+)\)$/);
      if (!m) return null;
      const n = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      if (n.length < 3 || n.some(Number.isNaN)) return null;
      return { r: n[0], g: n[1], b: n[2], a: n[3] === undefined ? 1 : n[3] };
    };
    const lum = (c) => {
      const p = parse(c);
      if (!p || p.a < 0.1) return null;
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(p.r) + 0.7152 * f(p.g) + 0.0722 * f(p.b);
    };
    // 🔑 TEXT ÖVER BILD GÅR INTE ATT MÄTA SÅ HÄR. Provkörningen dömde ut
    // omslagets "Long days, slow cloth." som osynlig (1:1 mot vitt) — men den
    // ligger på ett foto och är fullt läsbar. Ett färgvärde kan inte se en
    // bakgrundsbild, så de fallen SKIPPAS hellre än gissas. Katalogen är full
    // av text på foto; utan det här hade halva rapporten varit falsk.
    // Två sätt att ligga på en bild, och BÅDA måste fångas: en CSS-bakgrund på
    // en förfader, ELLER ett <img> som råkar ligga under i staplingen. Andra
    // fallet är katalogens vanligaste — omslagets hjältebild är ett <img>, inte
    // en background — och det överlevde första rättningen: "Long days, slow
    // cloth." dömdes fortfarande ut som osynlig fast den ligger läsbar på ett
    // foto. Träffprövning ser vad ögat ser; DOM-vandring gissar.
    const overImage = (el) => {
      let n = el;
      while (n && n !== document.documentElement) {
        const s = getComputedStyle(n);
        if (s.backgroundImage && s.backgroundImage !== 'none') return true;
        n = n.parentElement;
      }
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return false;
      return document.elementsFromPoint(cx, cy)
        .some((e) => e !== el && /^(IMG|CANVAS|SVG|VIDEO|PICTURE)$/.test(e.tagName));
    };
    // 🔑 GENOMSKINLIGA LAGER MÅSTE BLANDAS, INTE HOPPAS ÖVER.
    // "most popular" är `.pl-chip.acid`: accentfärgad text på `--accent-tint`,
    // alltså accent med ~8 % opacitet. Att behandla den som antingen "solid
    // accent" (→ 1:1, falskt larm) eller "finns inte" (→ fel förfader) ger båda
    // fel svar. Rätt svar är att komponera lagren som webbläsaren gör: varje
    // halvgenomskinligt lager blandas mot det som ligger under.
    // Samma parser som ovan — bakgrundslagren bar `color(srgb …)` i just det
    // fall som gav det falska fyndet, så de två får aldrig läsa färg olika.
    const rgba = parse;
    const bgOf = (el) => {
      const layers = [];
      let n = el;
      while (n && n !== document.documentElement) {
        const c = rgba(getComputedStyle(n).backgroundColor);
        if (c && c.a > 0) { layers.push(c); if (c.a >= 0.999) break; }
        n = n.parentElement;
      }
      let base = { r: 255, g: 255, b: 255 };
      const root = rgba(getComputedStyle(document.documentElement).backgroundColor);
      if (root && root.a >= 0.999) base = root;
      // Bakifrån och fram: under-lagret först, sedan varje lager ovanpå.
      for (const c of layers.reverse()) {
        base = {
          r: c.r * c.a + base.r * (1 - c.a),
          g: c.g * c.a + base.g * (1 - c.a),
          b: c.b * c.a + base.b * (1 - c.a),
        };
      }
      return lum(`rgb(${base.r}, ${base.g}, ${base.b})`);
    };
    const out = [];
    for (const el of document.querySelectorAll('button, a, p, span, div, label, h1, h2, h3, li, td, th')) {
      const txt = (el.textContent || '').trim();
      // 🔑 TRÖSKELN ÄR SATT AV BRUSET, INTE AV WCAG. Första provkörningen gav
      // fem fynd på landningssidan och alla fem var falska: en dekorativ glyf
      // (◳) och enstaka bokstäver (H, S, E) fångade mitt i en fade-in — de MÄTS
      // som osynliga för att de just då ÄR det. Kortare än tre tecken är därför
      // aldrig ett fynd. Den riktiga buggen (loggmenyns rgb(237,237,236) på
      // vitt) låg på 1.05:1, så 1.3 fångar den med marginal utan att svepa in
      // avsiktligt dämpad text på ~1.5. Ett morgonpass av falsklarm är värre än
      // inget morgonpass.
      if (!txt || txt.length < 3 || txt.length > 120) continue;
      if (el.children.length) continue;            // bara bladnoder
      const r = el.getBoundingClientRect();
      // 🔑 MINIATYRERNA ÄR INTE SIDAN. Mätt: "Long days, slow cloth." dömdes ut
      // tre rättningar i rad, och elementet visade sig vara 37×8 px — en
      // nedskalad sidminiatyr i SIDOR-raden, där hjältebilden inte följer med i
      // träffprövningen. Den riktiga framsidan renderar texten läsbart på sitt
      // foto. Läsbar text är minst ~10 px hög; allt under är en förhandsvisning,
      // en ikon eller en mätkopia, och inget av dem är ett läsbarhetsfynd.
      if (r.width < 24 || r.height < 10) continue;
      const st = getComputedStyle(el);
      // opacity < 0.6 = mitt i en animation eller avsiktligt nedtonad; båda är
      // fel att rapportera som osynlig text.
      if (st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) < 0.6) continue;
      if (overImage(el)) continue;
      const fg = lum(st.color);
      if (fg === null) continue;
      const bg = bgOf(el);
      const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      if (ratio < 1.3) out.push({ text: txt.slice(0, 60), ratio: Math.round(ratio * 100) / 100, color: st.color });
    }
    return out.slice(0, 8);
  });
}

/** Horisontell scroll = layouten spricker på bredden. */
async function findOverflow(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    if (de.scrollWidth <= de.clientWidth + 2) return null;
    const wide = [];
    for (const el of document.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.right > de.clientWidth + 4 && r.width > 40 && r.height > 4) {
        wide.push(`${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''} (${Math.round(r.right)}px)`);
      }
      if (wide.length >= 4) break;
    }
    return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, culprits: wide };
  });
}

/**
 * KONTROLLER SOM LJUGER — kvällens viktigaste klass. En knapp som ser ut att
 * göra något men lämnar DOM, URL och lagring orörda. Mätt via MutationObserver
 * i stället för en gissning om vad knappen "borde" göra.
 */
async function findDeadControls(page, surface) {
  const buttons = await page.$$('button:visible, [role="button"]:visible');
  const dead = [];
  for (const b of buttons.slice(0, 25)) {
    let label = '';
    try { label = ((await b.innerText()) || (await b.getAttribute('aria-label')) || '').trim(); } catch { continue; }
    if (!label || label.length > 60) continue;
    if (FORBIDDEN.test(label)) continue;
    // Avstängd knapp är inget fynd, och en submit-knapp i ett formulär med tomt
    // required-fält gör INGENTING med flit — webbläsarens egen validering äger
    // det. Båda dömdes felaktigt i provkörningen (/pricing, tre falsklarm).
    try {
      const skip = await b.evaluate((el) => el.disabled
        || (el.type === 'submit' && !el.closest('form')?.checkValidity()));
      if (skip) continue;
    } catch { continue; }
    try {
      const before = await page.evaluate(() => ({
        url: location.href,
        html: document.body.innerHTML.length,
        ls: JSON.stringify(localStorage).length,
        // Scroll och full text måste med: /pricing-knapparna SATTE tillstånd
        // och scrollade till formuläret långt ned — osynligt för ett mått som
        // bara räknar HTML-längd. Tre falsklarm ur den enda luckan.
        scroll: Math.round(window.scrollY),
        text: document.body.innerText.length,
      }));
      await page.evaluate(() => {
        window.__nlMut = 0;
        window.__nlObs?.disconnect();
        window.__nlObs = new MutationObserver((m) => { window.__nlMut += m.length; });
        window.__nlObs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      });
      await b.click({ timeout: 2000, force: false });
      await page.waitForTimeout(650);
      const after = await page.evaluate(() => ({
        url: location.href,
        html: document.body.innerHTML.length,
        ls: JSON.stringify(localStorage).length,
        scroll: Math.round(window.scrollY),
        text: document.body.innerText.length,
        mut: window.__nlMut || 0,
      }));
      const changed = after.url !== before.url || after.mut > 0
        || after.html !== before.html || after.ls !== before.ls
        || Math.abs(after.scroll - before.scroll) > 8 || after.text !== before.text;
      if (!changed) dead.push(label);
      if (after.url !== before.url) return { dead, navigatedAway: true };
    } catch { /* täckt/avmonterad knapp — inte ett fynd */ }
  }
  return { dead, navigatedAway: false };
}

/**
 * 🔑 KONTROLLEN SOM LJUGER PÅ RIKTIGT (v2) — reference_disconnected_control.
 *
 * `findDeadControls` fångar en knapp som inte gör NÅGONTING. Den missar den
 * dyrare klassen: kontrollen som ändrar sitt EGET tillstånd (kryssrutan bockas
 * i, reglaget flyttar sig, DOM:en ändras — så dead-control-provet tiger) medan
 * KATALOGEN står still, för att renderaren aldrig läser nyckeln. Sex sådana
 * mättes på ett dygn (2026-09-02), och varenda en hade en grön svit bakom sig.
 *
 * Provet: klicka en kontroll i sidomenyn/inspektorn, mät `[data-page]`-trädets
 * innehåll före och efter. Ändras panelen men inte sidorna är det ett fynd.
 *
 * MEDVETNA BEGRÄNSNINGAR (annars blir det brus, jfr kalibreringen 22→21):
 *  · Bara kontroller INNE i sidomenyn. En knapp i toppraden ska inte rita om
 *    katalogen.
 *  · Bara kryssrutor, radioknappar och select — de LOVAR en synlig effekt.
 *    En "öppna undermeny"-knapp gör det inte.
 *  · Ett fynd kräver att panelen faktiskt ändrades. Hände ingenting alls är det
 *    dead-control-provets bord, inte det här.
 */
async function findDisconnectedControls(page, surface, url) {
  const controls = await page.$$(
    '[data-sidebar-section] ~ * input[type="checkbox"]:visible, '
    + '[data-sidebar-section] ~ * input[type="radio"]:visible, '
    + '[data-sidebar-section] ~ * select:visible',
  );
  for (const c of controls.slice(0, 14)) {
    let label = '';
    try {
      label = await c.evaluate((el) => {
        const byId = el.id && document.querySelector(`label[for="${el.id}"]`);
        const t = (byId?.textContent || el.closest('label')?.textContent
          || el.getAttribute('aria-label') || el.getAttribute('name') || '').trim();
        return t.slice(0, 60);
      });
    } catch { continue; }
    if (!label || FORBIDDEN.test(label)) continue;
    try {
      const snap = () => page.evaluate(() => ({
        pages: Array.from(document.querySelectorAll('[data-page]'))
          .map((p) => p.innerHTML.length).join(','),
        panel: document.querySelector('[data-sidebar-section]')?.parentElement?.innerHTML.length || 0,
      }));
      const before = await snap();
      if (!before.pages) return; // ingen katalog renderad — inget att jämföra mot
      const tag = await c.evaluate((el) => el.tagName);
      if (tag === 'SELECT') {
        const opts = await c.evaluate((el) => Array.from(el.options).map((o) => o.value));
        const next = opts.find((v) => v !== null && v !== undefined);
        if (opts.length < 2) continue;
        await c.selectOption(opts[opts.indexOf(next) === 0 ? 1 : 0]).catch(() => {});
      } else {
        await c.click({ timeout: 2000 });
      }
      await page.waitForTimeout(1200);
      const after = await snap();
      if (after.panel !== before.panel && after.pages === before.pages) {
        record({
          surface, kind: 'disconnected-control',
          detail: `"${label}" ändrar panelen men INTE katalogen — renderaren läser sannolikt aldrig nyckeln.`,
          severity: 'hög', url,
        });
      }
      // Ställ tillbaka, så nästa kontroll mäts mot ett orört utgångsläge.
      if (tag !== 'SELECT') await c.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(500);
    } catch { /* avmonterad eller täckt kontroll — inte ett fynd */ }
  }
}

/**
 * DJUPET (v2). Sidomenyns sektioner är dragspel, och allt loopen såg var den
 * översta. Öppna var och en, låt den rendera, och kör om läsbarhetsprovet där
 * inne — den ljusa popupen i det mörka chromet bor precis där.
 */
async function sweepSections(page, surface, url, tag) {
  const heads = await page.$$('[data-sidebar-section]');
  for (const h of heads.slice(0, 8)) {
    let id = '';
    try {
      id = await h.getAttribute('data-sidebar-section');
      if ((await h.getAttribute('data-sidebar-open')) !== 'true') await h.click({ timeout: 2000 });
      await page.waitForTimeout(900);
    } catch { continue; }
    for (const t of await findInvisibleText(page)) {
      record({
        surface, kind: 'invisible-text',
        detail: `[sektion ${id}] "${t.text}" har kontrast ${t.ratio}:1 mot sin bakgrund — textfärgen är ${t.color}`,
        ctx: tag, severity: 'hög', url,
      });
    }
    for (const k of await findUntranslatedKeys(page)) {
      record({
        surface, kind: 'untranslated-key',
        detail: `[sektion ${id}] "${k}" renderas som text — saknad översättningsnyckel.`,
        ctx: tag, severity: 'medel', url,
      });
    }
  }
}

/**
 * OÖVERSATT NYCKEL (v2). En saknad post i translations.js renderar nyckelns
 * eget namn. Mönstret är smalt med flit: camelCase utan mellanslag, minst nio
 * tecken, ingen siffra i slutet — så att SKU:er, klassnamn och riktiga ord som
 * "Lookbook" inte sveps in.
 */
async function findUntranslatedKeys(page) {
  return page.evaluate(() => {
    const KEY = /^[a-z]{2,}[A-Z][A-Za-z]{5,}$/;
    const out = new Set();
    for (const el of document.querySelectorAll('button, a, p, span, label, h1, h2, h3, li, td, th, option')) {
      if (el.children.length) continue;
      const t = (el.textContent || '').trim();
      if (t.length < 9 || t.length > 40 || /\s/.test(t)) continue;
      if (KEY.test(t)) out.add(t);
    }
    return Array.from(out).slice(0, 6);
  });
}

/**
 * SPRÅKMIXEN (v2). Mätt på en riktig kund 2026-09-03: appen byter språk mitt i
 * flödet — demo-väljaren är hårdkodad engelska medan editorn autodetekterar
 * svenska. Ett förtroendetapp precis i wow-ögonblicket.
 *
 * 🔑 MÄTS BARA I APP-CHROMET. Demo-seedarnas copy ÄR engelsk ("Heritage linen,
 * woven slowly") och en engelsk produkttext i en svensk app är inte en bugg —
 * det är hennes data. Därför: bara knappar, etiketter och `.pl-mono`-raderna,
 * och aldrig något inuti `[data-page]` eller en tabellcell.
 */
async function findLanguageMix(page) {
  return page.evaluate(() => {
    const SV = /\b(och|för|med|inte|din|dina|eller|från|välj|lägg|spara|ändra|sidor|bilder|varumärke|katalog)\b/i;
    const EN = /\b(and|for|with|not|your|or|from|choose|add|save|change|pages|images|brand|catalog)\b/i;
    const sv = new Set(); const en = new Set();
    for (const el of document.querySelectorAll('button, label, [class*="pl-mono"], [class*="pl-caps"]')) {
      if (el.closest('[data-page]') || el.closest('td') || el.closest('th')) continue;
      const t = (el.textContent || '').trim();
      if (!t || t.length > 60) continue;
      if (SV.test(t)) sv.add(t.slice(0, 40));
      if (EN.test(t) && !SV.test(t)) en.add(t.slice(0, 40));
    }
    if (sv.size < 2 || en.size < 2) return null;
    return { sv: Array.from(sv).slice(0, 3), en: Array.from(en).slice(0, 3) };
  });
}

/** Överlever tillståndet en omladdning? Testar bara LÄSBART tillstånd. */
async function checkReloadSurvival(page, surface, url) {
  const before = await page.evaluate(() => ({
    pages: document.querySelectorAll('[data-page]').length,
    cards: document.querySelectorAll('[data-role="productCard"]').length,
    rows: document.querySelectorAll('tr').length,
  }));
  if (!before.pages && !before.cards && !before.rows) return;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const after = await page.evaluate(() => ({
    pages: document.querySelectorAll('[data-page]').length,
    cards: document.querySelectorAll('[data-role="productCard"]').length,
    rows: document.querySelectorAll('tr').length,
  }));
  for (const k of ['pages', 'cards', 'rows']) {
    if (before[k] > 0 && after[k] === 0) {
      record({
        surface, kind: 'reload-lost',
        detail: `${k}: ${before[k]} före omladdning → 0 efter. Tillståndet överlever inte en reload.`,
        severity: 'hög', url,
      });
    }
  }
}

async function visit(browser, surface, viewport, theme) {
  const ctx = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: theme,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e?.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

  const tag = `${surface.id} · ${viewport.name} · ${theme}`;
  try {
    if (surface.pick) {
      const ok = await pickBrand(page);
      if (!ok) { record({ surface: surface.id, kind: 'blocked', detail: 'Kunde inte välja demo-varumärke — /demo/* har ingen data att rendera.', severity: 'medel', url: surface.url }); await ctx.close(); return; }
    }
    await page.goto(BASE + surface.url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForTimeout(surface.id.startsWith('demo-cat') ? 9000 : 4500);

    // 1. Tom vy
    const bodyLen = (await page.evaluate(() => document.body.innerText.trim().length));
    if (bodyLen < 120) {
      record({ surface: surface.id, kind: 'empty-view', detail: `Sidan renderar bara ${bodyLen} tecken text — ser tom ut.`, ctx: tag, severity: 'hög', url: surface.url });
    }

    // 2. Konsolfel
    for (const e of errs) {
      if (BENIGN.some((re) => re.test(e))) continue;
      record({ surface: surface.id, kind: 'console-error', detail: `${e.slice(0, 220)}`, ctx: tag, severity: 'hög', url: surface.url });
    }

    // 3. Osynlig text
    for (const t of await findInvisibleText(page)) {
      record({ surface: surface.id, kind: 'invisible-text', detail: `"${t.text}" har kontrast ${t.ratio}:1 mot sin bakgrund — textfärgen är ${t.color}`, ctx: tag, severity: 'hög', url: surface.url });
    }

    // 4. Horisontell scroll
    const ov = await findOverflow(page);
    if (ov) {
      record({ surface: surface.id, kind: 'overflow-x', detail: `${ov.scrollWidth}px innehåll i ${ov.clientWidth}px vy. Bovar: ${ov.culprits.join(', ') || 'okänd'}`, ctx: tag, severity: viewport.name === 'mobile' ? 'hög' : 'medel', url: surface.url });
    }

    // 5. Oöversatt nyckel — billigt, körs på varje yta.
    for (const k of await findUntranslatedKeys(page)) {
      record({ surface: surface.id, kind: 'untranslated-key', detail: `"${k}" renderas som text — saknad översättningsnyckel.`, ctx: tag, severity: 'medel', url: surface.url });
    }

    // 6. Språkmix i app-chromet.
    const mix = await findLanguageMix(page);
    if (mix) {
      record({ surface: surface.id, kind: 'language-mix', detail: `Svenska och engelska sida vid sida i chromet. SV: ${mix.sv.join(' · ')} | EN: ${mix.en.join(' · ')}`, ctx: tag, severity: 'medel', url: surface.url });
    }

    // 7. Döda kontroller, djupet och den frånkopplade kontrollen — bara
    //    desktop/light, en gång per yta (klick är dyrt och resultatet är
    //    varken tema- eller breddberoende).
    if (viewport.name === 'desktop' && theme === 'light') {
      const { dead } = await findDeadControls(page, surface.id);
      for (const label of dead) {
        record({ surface: surface.id, kind: 'dead-control', detail: `Knappen "${label}" ändrar varken DOM, URL eller lagring vid klick.`, severity: 'hög', url: surface.url });
      }
      // Djupet först (öppnar sektionerna), sedan kontrollerna som nu är nådda.
      await sweepSections(page, surface.id, surface.url, tag);
      await findDisconnectedControls(page, surface.id, surface.url);
      await checkReloadSurvival(page, surface.id, surface.url);
    }
  } catch (e) {
    record({ surface: surface.id, kind: 'crash', detail: `${String(e?.message || e).slice(0, 200)}`, ctx: tag, severity: 'hög', url: surface.url });
  } finally {
    await ctx.close().catch(() => {});
  }
}

function writeDraft() {
  const bySurface = {};
  for (const f of findings) (bySurface[f.surface] ||= []).push(f);
  const d = new Date().toISOString().slice(0, 10);
  let md = `## Nattloop ${d} — obemannad fyndjakt på de auth-fria ytorna\n\n`;
  md += `Kördes mot ${BASE} (aldrig prod), ${round} varv, ${SURFACES.length} ytor × 2 bredder × 2 teman,\n`;
  md += `med demo-varumärket roterat per varv.\n`;
  md += `Loopen är LÄSANDE — den skrev aldrig kod. ${findings.length} unika fynd, deduplicerade över varven.\n\n`;
  md += `Klasserna den kan se: döda kontroller · FRÅNKOPPLADE kontroller (panelen ändras, katalogen inte) ·\n`;
  md += `konsolfel · osynlig text (även inne i sidomenyns sektioner) · horisontell scroll · tomma vyer ·\n`;
  md += `tillstånd som inte överlever omladdning · oöversatta nycklar · språkmix i app-chromet.\n`;
  md += `Den kan INTE se om något känns rätt. Det är Coworks jobb och Calles.\n\n`;
  md += `⚠️ VARJE FYND ÄR EN HYPOTES. Kalibreringen 2026-09-02 gav 22 fynd varav 21 falska — mät i koden\n`;
  md += `innan något blir ett kort, och särskilt \`language-mix\`, som kan fånga seedens egen engelska copy.\n\n`;
  if (!findings.length) { md += `Inga fynd. Det betyder att de mekaniska klasserna är rena — inte att ytorna är bra.\n`; }
  for (const [s, list] of Object.entries(bySurface)) {
    md += `### ${s} (${list.length})\n`;
    for (const f of list) md += `- **${f.kind}** [${f.severity}] ${f.detail}${f.ctx ? `  \n  _först sedd: ${f.ctx}_` : ''}\n`;
    md += `\n`;
  }
  fs.writeFileSync(DRAFT, md);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
console.log(`nattloop → ${BASE}, deadline ${new Date(DEADLINE).toLocaleTimeString('sv-SE')}`);

// 🔑 KONVERGENS (v2). Första körningen gjorde 20 varv och hittade sitt sista
// nya fynd på varv 1. Nitton varv CPU för noll information. Loopen roterar
// varumärke per varv, så tre tysta varv i rad betyder att alla tre datamängder
// gav noll nytt — då är klasserna uttömda och rätt svar är att sluta och SÄGA
// det, inte att köra till deadline.
const QUIET_ROUNDS_TO_STOP = 3;
let quiet = 0;
let converged = false;

while (Date.now() < DEADLINE && quiet < QUIET_ROUNDS_TO_STOP) {
  round++;
  const before = findings.length;
  console.log(`— varv ${round} (varumärke ${(round - 1) % BRANDS.length + 1}/${BRANDS.length}) —`);
  for (const s of SURFACES) {
    for (const vp of VIEWPORTS) {
      for (const th of THEMES) {
        if (Date.now() > DEADLINE) break;
        await visit(browser, s, vp, th);
      }
    }
  }
  const fresh = findings.length - before;
  quiet = fresh === 0 ? quiet + 1 : 0;
  writeDraft();
  console.log(`varv ${round} klart · ${fresh} nya · ${findings.length} unika totalt · tysta varv: ${quiet}`);
  if (quiet >= QUIET_ROUNDS_TO_STOP) { converged = true; break; }
  // Varven är inte identiska: nya fynd uppstår när appen ändras under natten
  // eller när ett tidsberoende race faller åt andra hållet. Men kör inte varv
  // på varv utan paus — det bränner CPU utan att öka täckningen.
  await new Promise((r) => setTimeout(r, 60_000));
}

writeDraft();
await browser.close();
console.log(
  converged
    ? `KONVERGERAT efter ${round} varv (${QUIET_ROUNDS_TO_STOP} tysta i rad, alla tre varumärken). `
      + `${findings.length} fynd i ${JSONL}\nUtkast: ${DRAFT}`
    : `KLART (deadline). ${round} varv, ${findings.length} fynd i ${JSONL}\nUtkast: ${DRAFT}`,
);
