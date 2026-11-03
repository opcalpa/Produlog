// SKALBUTIKSPANELEN — kort `ingest-shell-store-panel`
// (specs/universell-butiksdorr-2026-11-03.md §5).
//
// Tretton riktiga butiker, frusna av tools/freeze-shell-store.mjs, spelas upp
// genom DEN DELADE KASKADEN (samma kod som ingest-store kör i prod) och genom
// klientens normaliserare (storeToTable). Noll nätverk: en svit som hämtar från
// nätet är inte en vakt, den är väder.
//
// 🔑 SVITEN LÅSER NULÄGET, ÄVEN DÄR NULÄGET ÄR NOLL. Varje butik har ett golv
// (förväntad poäng). Ett läsar-kort som höjer en butik höjer dess golv HÄR, i
// samma commit. Ett kort som sänker en butik blir rött. Summan över panelen är
// måttet, inte en enskild butik.
//
// Poängen per butik (0/1 per komponent, produktdelen av WOW-poängen):
//   produkter · bild · pris · kategori
// Golvets komponenter (logotyp, omslag, färg, kapitel, kollektion, berättelse)
// mäts när `ingest-brand-book-floor` byggs; de kräver den renderade sajten.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';
import { storeToTable } from '../../src/agent/sourceAdapters/storeProducts.js';

const DIR = 'tests/fixtures/shell-stores';

function load(file) {
  return JSON.parse(gunzipSync(readFileSync(`${DIR}/${file}`)).toString('utf8'));
}

async function replay(fx) {
  const fetchText = async (url) => {
    const r = fx.recording[url];
    if (!r) return { ok: false, status: 404, text: '', finalUrl: url };
    return { ok: r.ok, status: r.status, text: r.text, finalUrl: r.finalUrl || url };
  };
  // Klockan står still: tidsbudgeten får aldrig göra uppspelningen slumpmässig.
  return runStoreCascade({ origin: fx.origin, want: 24, fetchText, now: () => 0 });
}

function score(result, origin) {
  const s = { produkter: 0, bild: 0, pris: 0, kategori: 0, rader: 0 };
  if (!result.ok) return s;
  const { headers, rows } = storeToTable(result.items, result.platform, origin, { currency: result.currency });
  const col = (re) => headers.findIndex((h) => re.test(h.name || h));
  const cell = (r, i) => (i < 0 ? '' : String((r.cells || r)[i] ?? '').trim());
  const iImg = col(/^Bild$/);
  const iPrice = col(/^Pris$/);
  const iCat = headers.findIndex((h) => /kategori|category|produkttyp/i.test(h.name || h));
  const half = (n) => n >= Math.max(1, Math.ceil(rows.length / 2));
  s.rader = rows.length;
  s.produkter = rows.length > 0 ? 1 : 0;
  s.bild = half(rows.filter((r) => cell(r, iImg)).length) ? 1 : 0;
  s.pris = half(rows.filter((r) => cell(r, iPrice)).length) ? 1 : 0;
  s.kategori = iCat >= 0 && half(rows.filter((r) => cell(r, iCat)).length) ? 1 : 0;
  return s;
}

// Golvet per butik: dagens uppmätta poäng (0–4). Höj här när en läsare höjer.
const FLOOR = {
  'goatlane.com': 4,       // Shopify, referensen som aldrig får bli sämre
  'toteme.com': 4,         // Shopify
  'eytys.com': 4,          // Shopify
  'byredo.com': 3,         // Magento, JSON-LD via ProductGroup
  'nudiejeans.com': 4,     // Centra, JSON-LD
  'axelarigato.com': 4,    // Centra/Next, ProductGroup med pris i varianterna
  'ourlegacy.com': 3,      // Centra/Next, INBÄDDAT TILLSTÅND (läsare 2, 0 → 3 i dag)
  'asket.com': 4,          // Centra, window.__INITIAL_STATE__ (läsare 2, 0 → 4 i dag)
  'stutterheim.com': 0,    // Centra, JSON-LD finns, men stickprovet i inspelningen 2026-11-03 nådde inga produktsidor (learn:none:no-ldx10). Live gav samma dag 6/6: urvalet är ett lotteri här
  'vanbruun.com': 0,       // Centra, egen källa i tre JSON-filer (klass C)
  'happysocks.com': 0,     // Nuxt 2, tillståndet är en funktion
  'bellroy.com': 0,        // egen storefront, klientrenderad
  'troubadourgoods.com': 0, // nekar oss (403)
};

const files = readdirSync(DIR).filter((f) => f.endsWith('.json.gz')).sort();

describe('skalbutikspanelen — produktpoäng per butik, uppspelad utan nät', () => {
  const table = [];

  for (const file of files) {
    const fx = load(file);
    it(`${fx.host} håller minst sitt golv`, async () => {
      const result = await replay(fx);
      const s = score(result, fx.origin);
      const total = s.produkter + s.bild + s.pris + s.kategori;
      table.push({ butik: fx.host, poäng: total, ...s, dörr: result.ok ? result.platform : `– ${result.reason}`, noter: (result.notes || []).join(' ') });
      expect(FLOOR[fx.host], `${fx.host} saknar golv i FLOOR — lägg till det`).toBeTypeOf('number');
      expect(total, `${fx.host}: ${JSON.stringify(s)} ${result.notes?.join(' ')}`).toBeGreaterThanOrEqual(FLOOR[fx.host]);
    });
  }

  it('summan över panelen skrivs ut (måttet varje läsar-kort ska höja)', () => {
    const sum = table.reduce((n, r) => n + r.poäng, 0);
    console.table(table);
    console.log(`PANELSUMMA ${sum} av ${table.length * 4}`);
    expect(table.length).toBe(files.length);
  });
});
