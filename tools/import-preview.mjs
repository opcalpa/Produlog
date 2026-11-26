/* global document -- används bara inne i page.waitForFunction (körs i webbläsaren) */
// Visar vad startsidans butiksimport GER en besökare, lokalt och utan gästkvot.
//
// Mätningen inför LinkedIn (2026-11-26) brände 4 av 5 gästimporter på fyra
// butiker; kvoten är per IP och delas med Calles webbläsare. Varje rättning
// behöver mätas före och efter, så det måste gå utan kvot.
//
// Så här: produktdatan hämtas med SAMMA kaskad som `ingest-store` kör
// (`_shared/storeCascade.js`), direkt mot butiken som i ingest-doors-probe,
// och lämnas till den lokala appen i stället för edge-funktionens svar.
// Allt annat (loggan via /api/capture-site, generering, katalogen) är appens
// egen väg. Ut kommer skärmbilder av kundvyn (Presentera) i dator och mobil.
//
//   node tools/import-preview.mjs labruket.com ourlegacy.com
//   OUT=/sökväg BASE=http://localhost:5003 node tools/import-preview.mjs …

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { storeOriginFromUrl, storeScopeFromUrl } from '../supabase/functions/_shared/storeCrawl.js';
import { runStoreCascade } from '../supabase/functions/_shared/storeCascade.js';

const BASE = process.env.BASE || 'http://localhost:5003';
const OUT = process.env.OUT || 'test-results/import-preview';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';

async function fetchText(url, { timeoutMs = 15000, accept = 'text/html' } = {}) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: ac.signal, redirect: 'follow' });
    return { ok: res.ok, status: res.status, text: res.ok ? await res.text() : '', finalUrl: res.url || url };
  } catch (e) {
    return { ok: false, status: 0, text: '', error: e.name, finalUrl: url };
  } finally {
    clearTimeout(t);
  }
}

// Samma svar som ingest-store/index.ts done() eller felgrenen (422).
async function ingestPayload(site) {
  const origin = storeOriginFromUrl(site) || `https://${site}`;
  const r = await runStoreCascade({ origin, want: 24, scope: storeScopeFromUrl(site), fetchText });
  const host = new URL(origin).host;
  if (!r.ok) return { status: 422, body: { reason: r.reason, error: r.error, notes: r.notes } };
  return {
    status: 200,
    body: {
      platform: r.platform, engine: r.engine || r.platform, host, origin, items: r.items, count: r.items.length,
      total: r.total, currency: r.currency || '', shopName: r.shopName || '', coverCandidates: r.coverCandidates || [],
      collection: r.collection || '', scope: r.scope || null, elapsedMs: 0, guest: true, notes: r.notes, version: 'local',
    },
  };
}

async function shoot(browser, site, payload, { width, height, tag }) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: payload.status, contentType: 'application/json', body: JSON.stringify(payload.body),
  }));
  await page.goto(`${BASE}/`);
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).first().fill(site);
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).first().click();
  const gen = page.getByRole('button', { name: /GENERERA MIN KATALOG|GENERATE MY CATALOG/i });
  await page.waitForFunction(() => !/HÄMTAR…|FETCHING…/i.test(document.body.innerText), null, { timeout: 60_000 });
  // Loggan och färgerna läses efter produkterna; ge dem en chans som en besökare.
  await page.waitForFunction(() => !/Läser av din logga|Reading your logo/i.test(document.body.innerText), null, { timeout: 45_000 }).catch(() => {});
  // Ett felsvar från butiksdörren är inte slutet: golvet (en riktig webbläsare
  // via /api/capture-site) provar då själv. Utfallet är det besökaren ser.
  await page.waitForFunction(
    () => /GENERERA MIN KATALOG|GENERATE MY CATALOG/i.test(document.body.innerText) || /Inget fel på länken|Nothing wrong with your link|kunde inte|couldn't/i.test(document.body.innerText),
    null, { timeout: 90_000 },
  ).catch(() => {});
  const receipt = (await page.locator('body').innerText()).match(/(?:\d+ av \d+|\d+ of \d+)[\s\S]{0,300}?(?=GENERERA|GENERATE)/i)?.[0] || '';
  const failed = !(await gen.first().isVisible().catch(() => false));
  await page.screenshot({ path: join(OUT, `${host(site)}-${tag}-0-kvitto.png`), fullPage: false });
  if (failed) { await ctx.close(); return { receipt, failed }; }
  await gen.click();
  await page.waitForURL(/\/catalog/, { timeout: 30_000 });
  await page.waitForTimeout(2500);
  const present = page.getByRole('button', { name: 'Presentera' }).or(page.getByRole('button', { name: 'Present' })).first();
  // Dator: kundvyn (Presentera), en sida per bild. Mobil har ingen sådan knapp,
  // så där fotas det besökaren faktiskt ser: katalogen, rullad en skärm i taget.
  if (await present.isVisible().catch(() => false)) {
    await present.click();
    await page.waitForTimeout(1500);
    for (let i = 0; i < 3; i++) {
      await page.screenshot({ path: join(OUT, `${host(site)}-${tag}-${i + 1}.png`) });
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1000);
    }
  } else {
    // Sidväljaren längst ned (01, 02 …), som besökaren bläddrar med.
    const pages = ['01', '03', '05', '06'];
    for (let i = 0; i < pages.length; i++) {
      const btn = page.getByRole('button', { name: pages[i], exact: true }).first();
      if (await btn.isVisible().catch(() => false)) { await btn.click(); await page.waitForTimeout(1200); }
      await page.screenshot({ path: join(OUT, `${host(site)}-${tag}-${i + 1}.png`) });
    }
  }
  await ctx.close();
  return { receipt, failed };
}

const host = (s) => s.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

const sites = process.argv.slice(2);
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' }); // som e2e lokalt (playwright.config)
const summary = [];
for (const site of sites) {
  const payload = await ingestPayload(site);
  await writeFile(join(OUT, `${host(site)}-ingest.json`), JSON.stringify(payload.body).slice(0, 2_000_000));
  for (const v of [{ width: 1440, height: 900, tag: 'dator' }, { width: 390, height: 844, tag: 'mobil' }]) {
    try {
      const r = await shoot(browser, site, payload, v);
      summary.push({ site, view: v.tag, products: payload.body.count ?? 0, ...r });
      console.error(`${site.padEnd(22)} ${v.tag.padEnd(6)} dörren: ${payload.body.count ?? 0} produkter${payload.status !== 200 ? ' (' + payload.body.reason + ')' : ''} · besökaren: ${r.failed ? 'FELRAD' : 'katalog'} · ${(r.receipt || '').replace(/\s+/g, ' ').slice(0, 90)}`);
    } catch (e) {
      summary.push({ site, view: v.tag, error: String(e.message).slice(0, 160) });
      console.error(`${site.padEnd(22)} ${v.tag.padEnd(6)} FEL I FLÖDET: ${String(e.message).slice(0, 120)}`);
    }
  }
}
await browser.close();
await writeFile(join(OUT, 'summary.json'), JSON.stringify(summary, null, 1));
