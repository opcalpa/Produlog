#!/usr/bin/env node
// run.mjs — DESIGN-LINT: den deterministiska, 0-credit halvan av katalog-
// kvalitets-evalsen. Renderar varje fixture (seed × mall) headless via
// /__preview/catalog, och auditerar den renderade DOM:en för objektiva
// polish-defekter (kontrast, overflow/trunkering, orphan-kort, bild-aspect,
// oversized-sidor). Speglar evals/conductor: --only/--verbose, error-strängar,
// exit(fail ? 1 : 0). Ingen LLM, ingen API-nyckel → CI-bar.
//
//   node evals/design-lint/run.mjs [--only <fixture-id>] [--verbose]
//
// Regel (samma som conductor): varje verklig katalog-fulhet blir ett case HÄR.
// Hermetiskt: alla icke-localhost-bilder blockeras i browsern → majas remote
// Pexels-kategoribilder kan aldrig flaka körningen (produktbilder är lokala).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ensureServer, launchBrowser } from '../lib/harness.mjs';
import { auditInPage } from './lib/audit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const evalsDir = join(here, '..');

const fixturesCfg = JSON.parse(readFileSync(join(evalsDir, 'design-fixtures.json'), 'utf8'));
const golden = JSON.parse(readFileSync(join(here, 'golden.json'), 'utf8'));

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const verbose = args.includes('--verbose');

const T = golden.thresholds;
const allowById = Object.fromEntries((golden.fixtures || []).map((f) => [f.id, f.allow || {}]));

// — Scorer: report + trösklar/ratchet → error-strängar (som conductor) —
function scoreLint(fixture, report) {
  const allow = allowById[fixture.id] || {};
  const allowIds = new Set(allow.lowContrastElementIds || []);
  const allowRoles = new Set(allow.lowContrastRoles || []);
  const errors = [];

  // A violation is ratcheted-out if its exact element-id is allowed, OR its role
  // is accepted for this fixture (systemic muted furniture / deliberate accent).
  const realContrast = (report.contrastViolations || []).filter(
    (v) => !((v.elementId && allowIds.has(v.elementId)) || (v.role && allowRoles.has(v.role)))
  );
  for (const v of realContrast) {
    errors.push(
      `kontrast ${v.ratio} < ${v.required} (${v.role || '?'} "${v.text}") id=${v.elementId || '?'}`
    );
  }

  for (const o of report.overflowPages || []) {
    errors.push(`overflow/trunkering på sida ${o.page} (+${o.overflowPx}px, overflow:hidden)`);
  }

  for (const b of report.blurTextShadows || []) {
    errors.push(`suddig text-skugga på sida ${b.page} ("${b.text}") rastreras till en platta i PDF:en`);
  }
  if (report.orphan && !allow.orphanOk) {
    errors.push(`orphan: sista datasidan (${report.orphan.page}) har 1 ensamt kort av ${report.orphan.totalCards}`);
  }

  if ((report.aspect?.samples || 0) > 1 && report.aspect.stdev > T.aspectStdevMax) {
    errors.push(`bild-aspect spretar (stdev ${report.aspect.stdev} > ${T.aspectStdevMax}, n=${report.aspect.samples})`);
  }

  if ((report.oversizedPages?.length || 0) > T.maxOversizedPages) {
    errors.push(`${report.oversizedPages.length} oversized-sidor (max ${T.maxOversizedPages}): ${report.oversizedPages.join(',')}`);
  }

  // Selekterbarhets-kontraktet: text och dekor-linjer MÅSTE ha precis identitet
  // (data-element-id + icke-container-roll), annars kan användaren inte klicka
  // och styla dem — det var exakt buggen med kortens överrad + avdelare.
  // Bilder rapporteras men fäller inte (omslagets hjältebild väljer omslaget by
  // design; tabellradernas produktbilder är en känd, backloggad lucka).
  const allowLabels = new Set(allow.unidentified || []);
  for (const u of report.unidentified || []) {
    if (u.kind === 'image') continue;
    if (allowLabels.has(u.label)) continue;
    errors.push(
      `oselekterbart objekt (${u.kind}) "${u.label}" — ${u.onlyRole ? `bara ${u.onlyRole}` : 'ingen identitet'} på sida ${u.page}`
    );
  }

  return errors;
}

// — Kör —
const port = fixturesCfg.port || 5013;
const renderPath = fixturesCfg.renderPath || '/__preview/catalog';
console.log('design-lint evals · deterministisk · 0 credits\n');

const server = await ensureServer(port);
if (server.spawned) console.log(`  (startade vite på :${port})`);
else console.log(`  (återanvänder vite på :${port})`);

const browser = await launchBrowser();
// Tall viewport so every page fits on-screen → elementsFromPoint (used by the
// contrast audit to read the real paint stack behind each text node) works for
// all pages, not just the first fold.
const context = await browser.newContext({ viewport: { width: 1440, height: 14000 } });
// Suppress the GDPR consent banner (fixed overlay) so it never contaminates the
// rendered pages — set before any page JS runs. Dev-render only; no product code touched.
await context.addInitScript(() => {
  try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
});

// Hermetiskt: släpp localhost/data:/blob: igenom. Remote BILDER fulfillas med en
// 1×1-pixel (så de "laddar" direkt → __produlog_ready stallar inte på majas
// remote Pexels-kategoribilder), allt annat externt abortas. Produktbilderna är
// lokala → aspect-auditen ser äkta proportioner.
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
await context.route('**', (route) => {
  const url = route.request().url();
  if (url.startsWith('http://localhost') || url.startsWith('data:') || url.startsWith('blob:')) {
    return route.continue();
  }
  if (route.request().resourceType() === 'image') {
    return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL_PNG });
  }
  return route.abort();
});

const reportsDir = join(here, 'reports');
mkdirSync(reportsDir, { recursive: true });

let pass = 0;
let fail = 0;

const fixtures = (fixturesCfg.fixtures || []).filter((f) => !only || f.id === only);

for (const fixture of fixtures) {
  const page = await context.newPage();
  try {
    // `chapters` (valfri): seedar gruppering + kapitelstilar så en fixture kan
    // grinda en katalog där två kapitel har OLIKA layout (chapter-scoped-layout).
    const chaptersParam = fixture.chapters
      ? `&chapters=${encodeURIComponent(JSON.stringify(fixture.chapters))}`
      : '';
    const url = `${server.url}${renderPath}?seed=${encodeURIComponent(fixture.seed)}&template=${encodeURIComponent(fixture.template)}${chaptersParam}`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__produlog_ready === true, { timeout: 30000 });

    const report = await page.evaluate(auditInPage, T);
    writeFileSync(join(reportsDir, `${fixture.id}.json`), JSON.stringify(report, null, 2));

    const errors = scoreLint(fixture, report);
    if (!errors.length) {
      pass += 1;
      console.log(`  ✓ ${fixture.id}`);
      if (verbose) {
        const unidImgs = (report.unidentified || []).filter((u) => u.kind === 'image').length;
        console.log(
          `      → ${report.dataPageCount} datasidor, ${report.totalCards} kort, ` +
            `aspect-stdev ${report.aspect?.stdev}, ${report.unjudgeable} obedömbara text-noder` +
            (unidImgs ? `, ${unidImgs} bilder utan egen identitet (rapporterat, fäller ej)` : '')
        );
      }
    } else {
      fail += 1;
      console.log(`  ✗ ${fixture.id}`);
      for (const e of errors) console.log(`      ${e}`);
    }
  } catch (err) {
    fail += 1;
    console.log(`  ✗ ${fixture.id} — körfel: ${err.message}`);
  } finally {
    await page.close();
  }
}

await browser.close();
server.kill();

console.log(`\n${pass} gröna, ${fail} röda`);
process.exit(fail === 0 ? 0 : 1);
