/* global process, console */
// Demobutiken Maja Linen Studio, en riktig liten butikssajt med egen adress.
//
// VARFÖR DEN FINNS (Calle 2026-12-08): LinkedIn-inlägget säger "I pasted a store
// URL". Den meningen måste vara sann, och en riktig butik får inte visas utan
// ägarens ja. Maja är vårt eget påhittade varumärke (egen logga, Pexels-bilder,
// se public/demo-assets/CREDITS.md), så den här sajten kan visas fritt och
// Produlogs vanliga import läser den: robots.txt → sitemap → produktsidor →
// JSON-LD Product (dörr 3 i supabase/functions/_shared/storeCascade.js).
// Läsaren av inlägget kan klistra in samma adress och se samma sak hända.
//
// Bygg:   node demo-store/maja/build.mjs
// Deploy: npx wrangler pages deploy demo-store/maja/dist --project-name maja-linen
// Data:   samma åtta produkter som src/data/demoSeeds/maja.js.

import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'dist');
const ASSETS = join(HERE, '../../public/demo-assets/maja');
const ORIGIN = process.env.ORIGIN || 'https://maja-linen.pages.dev';
const PX = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1200`;

const products = [
  { sku: 'ML-101', handle: 'lina-bedlinen-set', name: 'Lina Bedlinen Set', room: 'Bedroom', type: 'Bedlinen', fabric: 'Stonewashed linen 165g', color: 'Sand', price: 189, more: [7794365, 2029719],
    desc: 'Duvet cover and two pillowcases in stonewashed linen. Soft from the first night, and softer every wash after that.' },
  { sku: 'ML-102', handle: 'astrid-tablecloth', name: 'Astrid Tablecloth', room: 'Dining', type: 'Tablecloths', fabric: 'Heavy linen 245g', color: 'Oat', price: 129, more: [7794355, 8762876],
    desc: 'Heavy linen, long enough for the holiday table. Mitred corners, finished by hand at the Halland mill.' },
  { sku: 'ML-103', handle: 'hanna-apron', name: 'Hanna Apron', room: 'Kitchen', type: 'Aprons', fabric: 'Linen blend 210g', color: 'Clay', price: 59, more: [7794364, 6603475],
    desc: 'A full apron built for the working kitchen, with crossed back straps and one deep pocket.' },
  { sku: 'ML-104', handle: 'saga-tea-towel', name: 'Saga Tea Towel', room: 'Kitchen', type: 'Tea Towels', fabric: 'Waffle linen 180g', color: 'Pebble', price: 24, more: [5908326, 8251682],
    desc: 'Quick-drying waffle weave with a hanging loop. Sold in pairs.' },
  { sku: 'ML-105', handle: 'ebba-throw', name: 'Ebba Throw', room: 'Living', type: 'Throws', fabric: 'Brushed linen 290g', color: 'Ember', price: 149, more: [7002964, 4792349],
    desc: 'Brushed linen with quiet weight and a knotted fringe. 130 × 180 cm.' },
  { sku: 'ML-106', handle: 'kerstin-curtain', name: 'Kerstin Curtain', room: 'Living', type: 'Curtains', fabric: 'Open weave 120g', color: 'Bone', price: 229, more: [7794365, 6603475],
    desc: 'Open-weave linen that softens the light without shutting it out. One panel, 140 × 250 cm.' },
  { sku: 'ML-107', handle: 'vera-napkin-set', name: 'Vera Napkin Set', room: 'Dining', type: 'Napkins', fabric: 'Soft linen 200g', color: 'Wheat', price: 39, more: [7794355, 8762876],
    desc: 'Four napkins, hemmed by hand. Made to last a thousand dinners.' },
  { sku: 'ML-108', handle: 'signe-robe', name: 'Signe Robe', room: 'Bedroom', type: 'Robes', fabric: 'Stonewashed linen 165g', color: 'Sand', price: 169, more: [7794364, 2029719],
    desc: 'A stonewashed linen robe for slow mornings. Shawl collar, tie belt, two pockets.' },
];
products.forEach((p, i) => { p.img = `/img/ml-${101 + i}.jpg`; });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const eur = (n) => `€${n}`;

const head = (title, desc, og, extra = '') => `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:site_name" content="Maja Linen Studio">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${ORIGIN}${og}">
<meta name="theme-color" content="#f3eee4">
<link rel="icon" href="/logo.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,400;1,500&family=Inter:wght@300;400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
${extra}
</head><body>
<div class="note">A demo shop made for <a href="https://getprodulog.com">Produlog</a>. Maja Linen Studio is a made-up brand, nothing here is for sale.</div>
<header class="top"><a href="/" class="brand"><img src="/logo.svg" alt="Maja Linen Studio" class="logo"></a>
<nav><a href="/#bedroom">Bedroom</a><a href="/#dining">Dining</a><a href="/#kitchen">Kitchen</a><a href="/#living">Living</a></nav></header>`;

const foot = `<footer><img src="/logo.svg" alt="" class="logo small"><p>Maja Linen AB · Storgatan 24 · 311 23 Falkenberg · Sweden</p><p>@majalinen</p></footer></body></html>`;

const card = (p) => `<a class="card" href="/products/${p.handle}"><div class="ph"><img src="${p.img}" alt="${esc(p.name)}" loading="lazy"></div><h3>${esc(p.name)}</h3><p class="meta">${esc(p.fabric)} · ${esc(p.color)}</p><p class="price">${eur(p.price)}</p></a>`;

const rooms = ['Bedroom', 'Dining', 'Kitchen', 'Living'];
const roomLine = { Bedroom: 'Soft, slow morning rooms.', Dining: 'A long table, a slow meal.', Kitchen: 'Day-to-day pieces.', Living: 'Throws and curtains for an evening room.' };

const home = head('Maja Linen Studio · Heritage linen, woven slowly', 'Heritage linen, woven slowly in Halland. Eight pieces this season.', '/img/cover.jpg') + `
<section class="hero" style="background-image:url(/img/cover.jpg)"><div><p class="eyebrow">Autumn / Winter 2026 · Issue 04</p><h1>Long days, <em>slow cloth.</em></h1><p>Eight pieces this season. Stonewashed linen, dyed in small batches and finished by hand at the Halland mill.</p><a class="btn" href="#bedroom">Shop the collection</a></div></section>
<main>
${rooms.map((r) => `<section class="room" id="${r.toLowerCase()}"><div class="roomhead"><h2>${r}</h2><p>${roomLine[r]}</p></div><div class="grid">${products.filter((p) => p.room === r).map(card).join('')}</div></section>`).join('\n')}
<section class="story"><img src="/img/life-1.jpg" alt="Linen cushions"><div><p class="eyebrow">Our story</p><h2>We make what we wanted to <em>live with.</em></h2><p>Linen woven the slow way, finished by hand in the same Halland mill where it has been done for fifty years. Eight pieces this season, no more.</p></div></section>
</main>` + foot;

const productPage = (p) => {
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product',
    name: p.name, sku: p.sku, description: p.desc,
    brand: { '@type': 'Brand', name: 'Maja Linen Studio' },
    category: `${p.room} > ${p.type}`, color: p.color, material: p.fabric,
    image: [`${ORIGIN}${p.img}`, ...p.more.map(PX)],
    url: `${ORIGIN}/products/${p.handle}`,
    offers: { '@type': 'Offer', price: p.price.toFixed(2), priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: `${ORIGIN}/products/${p.handle}` },
  };
  return head(`${p.name} · Maja Linen Studio`, p.desc, p.img, `<script type="application/ld+json">${JSON.stringify(ld)}</script>`) + `
<main class="pdp"><div class="gallery"><img src="${p.img}" alt="${esc(p.name)}">${p.more.map((id) => `<img src="${PX(id)}" alt="" loading="lazy">`).join('')}</div>
<div class="info"><p class="eyebrow"><a href="/#${p.room.toLowerCase()}">${p.room}</a> · ${esc(p.type)}</p><h1>${esc(p.name)}</h1><p class="price">${eur(p.price)}</p><p>${esc(p.desc)}</p>
<dl><dt>Fabric</dt><dd>${esc(p.fabric)}</dd><dt>Colour</dt><dd>${esc(p.color)}</dd><dt>Article no.</dt><dd>${p.sku}</dd></dl>
<button class="btn" disabled title="Demo shop, nothing is for sale">Add to bag</button></div></main>` + foot;
};

const css = `:root{--paper:#f3eee4;--ink:#1a1a1a;--accent:#c47a4a;--muted:#736356;--line:#ddd3c2}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:300 16px/1.6 Inter,system-ui,sans-serif}
a{color:inherit;text-decoration:none}h1,h2,h3{font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;line-height:1.1;margin:0}
em{font-style:italic;color:var(--accent)}.note{background:var(--ink);color:var(--paper);font-size:12px;text-align:center;padding:6px 12px}.note a{text-decoration:underline}
.top{display:flex;align-items:center;justify-content:space-between;padding:22px 5vw;border-bottom:1px solid var(--line)}.logo{height:34px;display:block}.logo.small{height:26px;margin:0 auto 12px}
nav a{margin-left:28px;font-size:13px;letter-spacing:.08em;text-transform:uppercase}nav a:hover{color:var(--accent)}
.hero{min-height:72vh;background-size:cover;background-position:center;display:flex;align-items:flex-end;padding:6vw 5vw;position:relative}
.hero::before{content:'';position:absolute;inset:0;background:linear-gradient(to top,rgba(26,32,24,.72),rgba(26,32,24,.05) 65%)}
.hero>div{position:relative;color:#f3eee4;max-width:560px}.hero h1{font-size:clamp(44px,7vw,84px)}.hero em{color:#e7b48e}
.eyebrow{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 12px}.hero .eyebrow{color:#e9dfcf}
.btn{display:inline-block;margin-top:18px;background:var(--accent);color:#fff;border:0;padding:13px 26px;font:500 13px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}.btn[disabled]{opacity:.6;cursor:not-allowed}
main{padding:0 5vw}.room{padding:72px 0 8px}.roomhead{display:flex;align-items:baseline;gap:18px;border-bottom:1px solid var(--line);padding-bottom:14px;margin-bottom:28px}.roomhead h2{font-size:40px}.roomhead p{margin:0;color:var(--muted);font-style:italic;font-family:'Cormorant Garamond',serif;font-size:20px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:36px}.card .ph{aspect-ratio:4/5;overflow:hidden;background:#e8e0d2}.card img{width:100%;height:100%;object-fit:cover;transition:transform .6s}.card:hover img{transform:scale(1.04)}
.card h3{font-size:24px;margin-top:14px}.meta{margin:4px 0 0;color:var(--muted);font-size:13px}.price{margin:6px 0 0;font-weight:500}
.story{display:grid;grid-template-columns:1fr 1fr;gap:5vw;align-items:center;padding:96px 0}.story img{width:100%;aspect-ratio:4/5;object-fit:cover}.story h2{font-size:44px;margin-bottom:18px}
.pdp{display:grid;grid-template-columns:1.3fr 1fr;gap:5vw;padding-top:48px;padding-bottom:48px}.gallery{display:grid;gap:12px}.gallery img{width:100%;aspect-ratio:4/5;object-fit:cover}
.info{position:sticky;top:24px;align-self:start}.info h1{font-size:52px}.info .price{font-size:20px;margin:10px 0 18px}dl{display:grid;grid-template-columns:auto 1fr;gap:6px 20px;border-top:1px solid var(--line);padding-top:16px;font-size:14px}dt{color:var(--muted)}dd{margin:0}
footer{text-align:center;padding:60px 5vw;border-top:1px solid var(--line);margin-top:48px;font-size:13px;color:var(--muted)}footer p{margin:2px 0}
@media(max-width:760px){nav{display:none}.story,.pdp{grid-template-columns:1fr}.info{position:static}}`;

rmSync(OUT, { recursive: true, force: true });
const put = (rel, body) => { const f = join(OUT, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, body); };
put('index.html', home);
put('style.css', css);
for (const p of products) put(`products/${p.handle}.html`, productPage(p));
// Riktig 404: utan den svarar Pages med startsidan på varje okänd adress, och
// importens Shopify-dörr (/products.json) skulle få HTML med status 200.
put('404.html', head('Not found · Maja Linen Studio', 'Page not found', '/img/cover.jpg') + `<main class="room"><h2>That page is not here.</h2><p><a href="/">Back to the shop</a></p></main>` + foot);
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${ORIGIN}/</loc></url>\n${products.map((p) => `<url><loc>${ORIGIN}/products/${p.handle}</loc></url>`).join('\n')}\n</urlset>\n`);
put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
mkdirSync(join(OUT, 'img'), { recursive: true });
for (let i = 101; i <= 108; i++) copyFileSync(join(ASSETS, `ml-${i}.jpg`), join(OUT, `img/ml-${i}.jpg`));
for (const f of ['cover.jpg', 'life-1.jpg', 'life-2.jpg']) copyFileSync(join(ASSETS, f), join(OUT, `img/${f}`));
copyFileSync(join(ASSETS, 'logo.svg'), join(OUT, 'logo.svg'));
console.log(`byggd: ${OUT} (${products.length} produkter, ${ORIGIN})`);
