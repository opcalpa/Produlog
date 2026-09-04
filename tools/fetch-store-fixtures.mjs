// Hämtar och TRIMMAR butiksfixturer till tests/fixtures/stores/.
//
// Kortet `ingest-fixture-regression-suite`: Calles regel "förstör aldrig det som
// redan fungerar för goatlane" går inte att hålla med försiktighet — bara med
// ett test som faller när goatlane faller. Fixturerna är frysta kopior av
// dagens mätning (specs/plattformstest-2026-09-04.md), inte färskvara:
// `tools/ingest-doors-probe.mjs` är kvar som det levande verktyget mot nätet.
//
// TRIMNINGEN är hela poängen med skriptet. En Stutterheim-produktsida är 1,1 MB;
// det som behövs för dörrlogiken är <head> (JSON-LD + og:*) och början av body
// (h1 + produktgalleriet). Resten är tema-JS som bara gör repot tungt.
//
//   node tools/fetch-store-fixtures.mjs

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
const ROOT = 'tests/fixtures/stores';
const BODY_BUDGET = 60_000;   // räcker för h1 + galleriet, mätt på de fem sajterna

async function grab(url, accept = 'text/html') {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

/** <head> komplett + body nedskuren. Behåller varje ld+json-block oavsett var
 *  det låg, för vissa teman lägger produktnoden längst ned i body. */
function trimHtml(html) {
  const head = (html.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
  const bodyStart = html.search(/<body\b/i);
  const body = bodyStart >= 0 ? html.slice(bodyStart, bodyStart + BODY_BUDGET) : html.slice(0, BODY_BUDGET);
  const rest = html.slice(bodyStart + BODY_BUDGET);
  const lateLd = (rest.match(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || []).join('\n');
  // 🔑 h1 ligger ofta LÄNGRE NED än budgeten (mätt på stutterheim, vars
  // produktnamn kom först efter 60 kB tema-markup). Den är `pageFallbacks`
  // viktigaste fält — utan den mäter fixturen fel sak.
  const lateH1 = body.includes('<h1') ? '' : (rest.match(/<h1\b[\s\S]{0,400}?<\/h1>/i) || [''])[0];
  return `<!doctype html>\n<html>\n${head}\n${body}\n${lateH1}\n${lateLd}\n</body></html>\n`;
}

/** Sitemapar kan vara megabyte. Behåll de första N <loc> — urvalslogiken bryr
 *  sig om FORMEN på adresserna, inte om att de är fullständiga. */
function trimSitemap(xml, max = 60) {
  const locs = (xml.match(/<loc>[\s\S]*?<\/loc>/gi) || []).slice(0, max);
  const isIndex = /<sitemapindex/i.test(xml);
  const tag = isIndex ? 'sitemapindex' : 'urlset';
  const inner = isIndex ? locs.map((l) => `<sitemap>${l}</sitemap>`) : locs.map((l) => `<url>${l}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${inner.join('\n')}\n</${tag}>\n`;
}

const JOBS = [
  {
    dir: 'goatlane',
    note: 'Shopify — REFERENSEN. Faller den här, har vi brutit Gustavs import.',
    files: [
      ['products.json', 'https://goatlane.com/products.json?limit=3', 'application/json', (t) => {
        const j = JSON.parse(t);
        j.products = j.products.slice(0, 3).map((p) => ({ ...p, body_html: '', variants: (p.variants || []).slice(0, 2) }));
        return JSON.stringify(j, null, 1);
      }],
      ['meta.json', 'https://goatlane.com/meta.json', 'application/json', (t) => t.slice(0, 4000)],
    ],
  },
  {
    dir: 'tekla',
    note: 'Next.js/RSC — dörr 3 fungerar redan här (24/354).',
    files: [
      ['robots.txt', 'https://teklafabrics.com/robots.txt', 'text/plain', (t) => t.slice(0, 2000)],
      ['sitemap.xml', 'https://teklafabrics.com/sitemap.xml', 'application/xml', trimSitemap],
    ],
  },
  {
    dir: 'stutterheim',
    note: 'DAGENS NOLLA. Sitemapen ger /site-status m.fl.; produktsidan är läsbar. '
        + 'När `ingest-learn-product-path` byggs vänds förväntan i samma svit.',
    files: [
      ['robots.txt', 'https://stutterheim.com/robots.txt', 'text/plain', (t) => t.slice(0, 2000)],
      ['sitemap.xml', 'https://stutterheim.com/sitemap.xml', 'application/xml', trimSitemap],
      ['product.html', 'https://stutterheim.com/en-se/products/stockholm-lightweight-black', 'text/html', trimHtml],
    ],
  },
  {
    dir: 'byredo',
    note: 'Magento — mager JSON-LD, sidan bär resten (byredo-läxan 2026-08-26).',
    files: [
      ['sitemap.xml', 'https://byredo.com/sitemap.xml', 'application/xml', trimSitemap],
    ],
  },
];

for (const job of JOBS) {
  const dir = join(ROOT, job.dir);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'NOTE.md'), `# ${job.dir}\n\n${job.note}\n\nHämtad 2026-09-04 av tools/fetch-store-fixtures.mjs. Trimmad, inte redigerad för hand.\n`);
  for (const [name, url, accept, transform] of job.files) {
    try {
      const raw = await grab(url, accept);
      await writeFile(join(dir, name), transform(raw));
      console.log(`✓ ${job.dir}/${name}  ${(transform(raw).length / 1024).toFixed(1)} kB`);
    } catch (e) {
      console.log(`✗ ${job.dir}/${name}  ${e.message}`);
    }
  }
}
