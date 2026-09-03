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

/** Välj ett demo-varumärke så /demo/* har data att rendera. */
async function pickBrand(page) {
  await page.goto(`${BASE}/demo`, { waitUntil: 'domcontentloaded' });
  const btn = page.getByRole('button', { name: /Maja Linen Studio/ });
  try {
    await btn.waitFor({ timeout: 15_000 });
    await btn.click();
    await page.waitForTimeout(2500);
    return true;
  } catch { return false; }
}

/** Text som är (nästan) osynlig mot sin bakgrund — buggen i loggmenyn. */
async function findInvisibleText(page) {
  return page.evaluate(() => {
    const lum = (c) => {
      const m = c.match(/\d+(\.\d+)?/g);
      if (!m || m.length < 3) return null;
      if (m[3] !== undefined && parseFloat(m[3]) < 0.1) return null; // transparent
      const [r, g, b] = m.slice(0, 3).map(Number);
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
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
    const rgba = (c) => {
      const m = c.match(/\d+(\.\d+)?/g);
      if (!m || m.length < 3) return null;
      return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : parseFloat(m[3]) };
    };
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
      record({ surface: surface.id, kind: 'invisible-text', detail: `"${t.text}" har kontrast ${t.ratio}:1 mot sin bakgrund (${t.color})`, ctx: tag, severity: 'hög', url: surface.url });
    }

    // 4. Horisontell scroll
    const ov = await findOverflow(page);
    if (ov) {
      record({ surface: surface.id, kind: 'overflow-x', detail: `${ov.scrollWidth}px innehåll i ${ov.clientWidth}px vy. Bovar: ${ov.culprits.join(', ') || 'okänd'}`, ctx: tag, severity: viewport.name === 'mobile' ? 'hög' : 'medel', url: surface.url });
    }

    // 5. Döda kontroller — bara desktop/light, en gång per yta (klick är dyrt
    //    och resultatet är inte tema- eller breddberoende).
    if (viewport.name === 'desktop' && theme === 'light') {
      const { dead } = await findDeadControls(page, surface.id);
      for (const label of dead) {
        record({ surface: surface.id, kind: 'dead-control', detail: `Knappen "${label}" ändrar varken DOM, URL eller lagring vid klick.`, severity: 'hög', url: surface.url });
      }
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
  md += `Kördes mot ${BASE} (aldrig prod), ${round} varv, ${SURFACES.length} ytor × 2 bredder × 2 teman.\n`;
  md += `Loopen är LÄSANDE — den skrev aldrig kod. ${findings.length} unika fynd, deduplicerade över varven.\n\n`;
  md += `Klasserna den kan se: kontroller som ljuger · konsolfel · osynlig text · horisontell scroll ·\n`;
  md += `tomma vyer · tillstånd som inte överlever omladdning. Den kan INTE se om något känns rätt.\n\n`;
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

while (Date.now() < DEADLINE) {
  round++;
  console.log(`— varv ${round} —`);
  for (const s of SURFACES) {
    for (const vp of VIEWPORTS) {
      for (const th of THEMES) {
        if (Date.now() > DEADLINE) break;
        await visit(browser, s, vp, th);
      }
    }
  }
  writeDraft();
  console.log(`varv ${round} klart · ${findings.length} unika fynd`);
  // Varven är inte identiska: nya fynd uppstår när appen ändras under natten
  // eller när ett tidsberoende race faller åt andra hållet. Men kör inte varv
  // på varv utan paus — det bränner CPU utan att öka täckningen.
  await new Promise((r) => setTimeout(r, 60_000));
}

writeDraft();
await browser.close();
console.log(`KLART. ${findings.length} fynd i ${JSONL}\nUtkast: ${DRAFT}`);
