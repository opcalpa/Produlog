// Build the Tier-2 "claude-design-bar" reference pages — an honest one-shot
// premium furniture catalogue (cover + fullest product page), rendered at the
// same A4 element geometry the design-judge captures for candidates
// (794×1123 CSS × deviceScaleFactor 2 → 1588×2246 PNG). Images are embedded as
// base64 data URIs so the render is fully hermetic.

import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const imgDir = join(here, 'img');
const outDir = process.argv[2] || here;   // rendered PNGs land next to this script
mkdirSync(outDir, { recursive: true });

const dataUri = (file) => {
  const buf = readFileSync(join(imgDir, file));
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
};

const HERO = dataUri('p-8389903.jpg');   // sunlit dark-leather armchair (hero)
const S1 = dataUri('p-29917912.jpg');    // ash dining chair, muted green
const S2 = dataUri('p-7607461.jpg');     // round oak coffee table, marble
const S3 = dataUri('p-15743373.jpg');    // steel easy chair, airy room
const COVER = dataUri('c-6373478.jpg');  // cognac leather chair, tiled nook

const CSS = `
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { background:#54504a; }
  .page {
    width:794px; height:1123px; position:relative; overflow:hidden;
    background:#f6f2ea; color:#211e19;
    -webkit-font-smoothing:antialiased; text-rendering:geometricPrecision;
  }
  .serif { font-family:"Didot","Hoefler Text","Baskerville",Georgia,serif; }
  .sans  { font-family:"Helvetica Neue","Helvetica",Arial,sans-serif; }
  .eyebrow {
    font-family:"Helvetica Neue",Arial,sans-serif; font-size:9px; font-weight:500;
    letter-spacing:.26em; text-transform:uppercase; color:#8b8172;
  }
  .hair { height:1px; background:rgba(33,30,25,.22); }

  /* ---------- PRODUCT PAGE ---------- */
  .product { padding:52px 56px 44px; display:flex; flex-direction:column; }
  .masthead { display:flex; justify-content:space-between; align-items:baseline; }
  .product .hair.top { margin:13px 0 0; }

  .hero { margin-top:30px; }
  .hero-img {
    width:100%; height:368px; object-fit:cover; display:block;
    filter:saturate(.96) contrast(1.02);
  }
  .hero-cap { display:flex; justify-content:space-between; align-items:flex-start; margin-top:16px; }
  .pname { font-size:31px; font-weight:400; letter-spacing:.005em; line-height:1.02; }
  .pmeta { font-size:9.5px; letter-spacing:.05em; color:#8b8172; margin-top:8px; line-height:1.55; text-transform:uppercase; }
  .hc-right { text-align:right; padding-top:6px; white-space:nowrap; }
  .pprice { display:block; font-size:12px; letter-spacing:.08em; color:#211e19; }
  .pref { display:block; font-size:8px; letter-spacing:.18em; color:#a79f92; margin-top:7px; text-transform:uppercase; }

  .grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:28px; margin-top:34px; flex:1; align-content:start; }
  .cell { display:flex; flex-direction:column; }
  .cell-img { width:100%; height:238px; object-fit:cover; display:block; filter:saturate(.96) contrast(1.02); }
  .cell .cname { font-size:15.5px; font-weight:400; margin-top:13px; letter-spacing:.01em; line-height:1.05; }
  .cell .cmeta { font-size:8.5px; letter-spacing:.045em; color:#8b8172; margin-top:6px; line-height:1.6; text-transform:uppercase; }
  .cell .cprice { font-size:10px; letter-spacing:.07em; color:#211e19; margin-top:11px; }

  .foot { display:flex; justify-content:space-between; align-items:center; margin-top:22px; padding-top:14px; }
  .foot .fmark { font-size:11px; letter-spacing:.34em; }
  .foot .fnum { font-size:12px; letter-spacing:.05em; color:#211e19; }
  .foot .furl { font-size:8.5px; letter-spacing:.2em; color:#a79f92; text-transform:uppercase; }

  /* ---------- COVER ---------- */
  .cover { }
  .cv-bg { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
  .cv-scrim-top { position:absolute; top:0; left:0; right:0; height:300px;
    background:linear-gradient(180deg, rgba(28,22,16,.42), rgba(28,22,16,0)); }
  .cv-scrim-bot { position:absolute; bottom:0; left:0; right:0; height:340px;
    background:linear-gradient(0deg, rgba(28,22,16,.52), rgba(28,22,16,0)); }
  .cv-top { position:absolute; top:60px; left:0; right:0; text-align:center; color:#f4efe6; }
  .cv-mark { font-size:44px; font-weight:400; letter-spacing:.34em; text-indent:.34em; color:#f6f1e8;
    text-shadow:0 1px 22px rgba(20,14,8,.35); }
  .cv-rule { width:52px; height:1px; background:rgba(246,241,232,.7); margin:20px auto 0; }
  .cv-sub { font-family:"Helvetica Neue",Arial,sans-serif; font-size:9.5px; letter-spacing:.42em;
    text-transform:uppercase; color:#efe7da; margin-top:18px; text-indent:.42em; }
  .cv-bot { position:absolute; left:56px; bottom:52px; color:#f6f1e8; }
  .cv-vol { font-family:"Helvetica Neue",Arial,sans-serif; font-size:9px; letter-spacing:.34em;
    text-transform:uppercase; color:#e7ddce; }
  .cv-season { font-size:23px; font-weight:400; letter-spacing:.02em; margin-top:9px;
    text-shadow:0 1px 18px rgba(20,14,8,.3); }
`;

function productHTML() {
  return `<div class="page product serif">
    <div class="masthead">
      <span class="eyebrow">Aulna — Collection Two</span>
      <span class="eyebrow">Seating &amp; Tables</span>
    </div>
    <div class="hair top"></div>

    <div class="hero">
      <img class="hero-img" src="${HERO}" alt="">
      <div class="hero-cap">
        <div class="hc-left">
          <div class="pname">Halden Lounge Chair</div>
          <div class="pmeta">Design Jens Riis, 2019 · Aniline leather, oiled oak</div>
        </div>
        <div class="hc-right">
          <span class="pprice">24 900 kr</span>
          <span class="pref">No. 04 · 01</span>
        </div>
      </div>
    </div>

    <div class="grid3">
      <div class="cell">
        <img class="cell-img" src="${S1}" alt="">
        <div class="cname">Sävar Chair</div>
        <div class="cmeta">Solid ash, hand-woven cane</div>
        <div class="cprice">6 400 kr</div>
      </div>
      <div class="cell">
        <img class="cell-img" src="${S2}" alt="">
        <div class="cname">Norn Table</div>
        <div class="cmeta">Oiled oak, Carrara marble</div>
        <div class="cprice">12 800 kr</div>
      </div>
      <div class="cell">
        <img class="cell-img" src="${S3}" alt="">
        <div class="cname">Eklund Easy Chair</div>
        <div class="cmeta">Powder-coated steel, wool bouclé</div>
        <div class="cprice">9 200 kr</div>
      </div>
    </div>

    <div class="foot">
      <span class="fmark serif">AULNA</span>
      <span class="fnum serif">04</span>
      <span class="furl">aulna.se</span>
    </div>
  </div>`;
}

function coverHTML() {
  return `<div class="page cover serif">
    <img class="cv-bg" src="${COVER}" alt="">
    <div class="cv-scrim-top"></div>
    <div class="cv-scrim-bot"></div>
    <div class="cv-top">
      <div class="cv-mark">AULNA</div>
      <div class="cv-rule"></div>
      <div class="cv-sub">Furniture &amp; Objects</div>
    </div>
    <div class="cv-bot">
      <div class="cv-vol">Volume Two · Catalogue</div>
      <div class="cv-season serif">Autumn / Winter 2026</div>
    </div>
  </div>`;
}

const doc = (inner) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${inner}</body></html>`;

// --- render ---
const { createRequire } = await import('node:module');
const req = createRequire(join(process.cwd(), 'noop.js'));
const { chromium } = req('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 794, height: 1123 } });

async function shoot(name, html) {
  const page = await context.newPage();
  await page.setContent(doc(html), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const el = page.locator('.page').first();
  const out = join(outDir, `${name}.png`);
  await el.screenshot({ path: out });
  await page.close();
  console.log('  📸', out);
}

await shoot('cd-aulna-product', productHTML());
await shoot('cd-aulna-cover', coverHTML());
await browser.close();
console.log('klart.');
