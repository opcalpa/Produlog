// Build the FLOOR reference for the "claude-design-bar" tier — a competent but
// deliberately GENERIC one-shot catalogue page (the kind a quick, un-refined
// Claude generation yields): white ground, Helvetica, an even product grid, no
// editorial hierarchy or hero photography. It is meant to sit BELOW the shipped
// templates, so "beats claude-design" becomes a meaningful pass/fail line.
// (The polished Aulna pages are the aspirational 'claude-design-high' tier.)
// Same A4 element geometry as the judge capture (794×1123 × DSF 2 → 1588×2246).

import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const imgDir = join(here, 'floor-img');
const outDir = process.argv[2] || here;
mkdirSync(outDir, { recursive: true });

const dataUri = (file) => `data:image/jpeg;base64,${readFileSync(join(imgDir, file)).toString('base64')}`;

const G1 = dataUri('f-11112727.jpg'); // brown leather cube chair
const G2 = dataUri('f-11112742.jpg'); // rustic wood armchair
const G3 = dataUri('f-4627515.jpg');  // pine rocking chair
const G4 = dataUri('f-7803380.jpg');  // dark ant chair
const HERO = dataUri('f-11112735.jpg'); // grey velvet armchair (cover)

const CSS = `
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { background:#8a8a8a; }
  .page { width:794px; height:1123px; position:relative; overflow:hidden;
    background:#ffffff; color:#242424;
    font-family:"Helvetica Neue","Helvetica",Arial,sans-serif;
    -webkit-font-smoothing:antialiased; }

  /* product page */
  .product { padding:48px; display:flex; flex-direction:column; }
  .head { display:flex; justify-content:space-between; align-items:baseline;
    padding-bottom:16px; border-bottom:1px solid #e2e2e2; }
  .head .h-title { font-size:16px; font-weight:600; letter-spacing:.01em; }
  .head .h-sub { font-size:11.5px; color:#8a8a8a; letter-spacing:.02em; }

  .grid { display:grid; grid-template-columns:1fr 1fr; gap:38px 40px; margin-top:38px; flex:1; align-content:start; }
  .card { display:flex; flex-direction:column; align-items:center; }
  .card .box { width:100%; height:288px; background:#f4f4f4; display:flex; align-items:center; justify-content:center; }
  .card .box img { max-width:82%; max-height:82%; object-fit:contain; }
  .card .nm { font-size:15px; font-weight:500; margin-top:15px; text-align:center; }
  .card .pr { font-size:13px; color:#767676; margin-top:6px; }

  .pfoot { display:flex; justify-content:space-between; align-items:center;
    margin-top:20px; padding-top:14px; border-top:1px solid #e2e2e2;
    font-size:11px; color:#9a9a9a; letter-spacing:.02em; }

  /* cover */
  .cover { display:flex; flex-direction:column; align-items:center; padding:0; }
  .cv-top { padding-top:96px; text-align:center; }
  .cv-mark { font-size:36px; font-weight:700; letter-spacing:.16em; text-indent:.16em; }
  .cv-sub { font-size:13px; color:#8a8a8a; margin-top:14px; letter-spacing:.05em; }
  .cv-hero { flex:1; width:100%; display:flex; align-items:center; justify-content:center; padding:44px 60px; }
  .cv-hero img { max-width:100%; max-height:100%; object-fit:contain; }
  .cv-foot { padding-bottom:56px; font-size:12px; color:#9a9a9a; letter-spacing:.08em; }
`;

const card = (img, nm, pr) =>
  `<div class="card"><div class="box"><img src="${img}" alt=""></div><div class="nm">${nm}</div><div class="pr">${pr}</div></div>`;

function productHTML() {
  return `<div class="page product">
    <div class="head"><span class="h-title">Chairs</span><span class="h-sub">New Arrivals · 2026</span></div>
    <div class="grid">
      ${card(G1, 'Boxy Lounge Chair', '8 990 kr')}
      ${card(G2, 'Rustica Armchair', '5 490 kr')}
      ${card(G3, 'Classic Rocking Chair', '4 290 kr')}
      ${card(G4, 'Stackable Dining Chair', '1 990 kr')}
    </div>
    <div class="pfoot"><span>Nordhem Furniture</span><span>nordhem.se</span></div>
  </div>`;
}

function coverHTML() {
  return `<div class="page cover">
    <div class="cv-top">
      <div class="cv-mark">NORDHEM</div>
      <div class="cv-sub">Furniture Collection 2026</div>
    </div>
    <div class="cv-hero"><img src="${HERO}" alt=""></div>
    <div class="cv-foot">nordhem.se</div>
  </div>`;
}

const doc = (inner) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${inner}</body></html>`;

const { createRequire } = await import('node:module');
const req = createRequire(join(process.cwd(), 'noop.js'));
const { chromium } = req('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 794, height: 1123 } });

async function shoot(name, html) {
  const page = await context.newPage();
  await page.setContent(doc(html), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const out = join(outDir, `${name}.png`);
  await page.locator('.page').first().screenshot({ path: out });
  await page.close();
  console.log('  📸', out);
}

await shoot('cd-nordhem-product', productHTML());
await shoot('cd-nordhem-cover', coverHTML());
await browser.close();
console.log('klart.');
