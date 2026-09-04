// collection-probe.mjs — MÄTNING FÖRE BYGGE för Collection-/kampanjsidan.
//
// `page_season` är den enda av fem specialsidor som aldrig tänds vid import.
// Fälten finns redan (`seasonTitle`, `seasonSubtitle`, `seasonDescription`,
// `seasonImage`) och `SeasonContent.jsx` renderar dem — det som saknas är
// skörden. Men FYRA AV FYRA recept föll på mätning 2026-09-03, så det här
// skriptet svarar på frågan innan en rad produktionskod skrivs:
//
//   1. Har riktiga butiker överhuvudtaget en kampanj-/kollektionssida?
//   2. Bär den de fyra fälten, eller bara ett par?
//   3. Om ingen egen sida finns — bär FÖRSTASIDANS hjältebanner samma sak?
//
// Samma metod som om-sidan mättes med (tools/site-story-probe.mjs → 9/12).
// Ren fetch, ingen browser: går inte att jämföra rakt av med prod (prod ser
// andra sidor än min maskin, mätt 2026-09-04), men duger för att avgöra OM
// materialet finns hos butikerna.
//
// Kör: node tools/collection-probe.mjs [url ...]   (utan argument: de 13 från
// specs/plattformstest-2026-09-04.md)

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0 Safari/537.36 Produlog-store-import/1';
const TAG = /<[^>]+>/g;
const LINK = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
const MAX_BYTES = 900_000;
const TIMEOUT = 10000;

const DEFAULT_SITES = [
  'https://goatlane.com', 'https://stutterheim.com', 'https://asket.com',
  'https://sandqvist.com', 'https://teklafabrics.com', 'https://nudiejeans.com',
  'https://rains.com', 'https://holzweiler.com', 'https://ourlegacy.com',
  'https://eytys.com', 'https://byredo.com', 'https://houdinisportswear.com',
  'https://arkivet.com',
];

// Ord som säger "det här är en KAMPANJ/KOLLEKTION", inte en produktkategori.
// Svenska OCH engelska: hälften av testbutikerna är nordiska.
const CAMPAIGN = /\b(campaign|kampanj|lookbook|look-book|collection|kollektion|new[\s-]?in|nyheter|editorial|season|säsong|drop|capsule|ss\d{2}|aw\d{2}|fw\d{2}|spring|summer|autumn|fall|winter|vår|sommar|höst|vinter)\b/i;
// SÄSONGSSIGNALEN — mätt starkast av alla (se §3 i specen). Ett årtal eller ett
// säsongsnamn i sökvägen pekar på rätt sida även när sidans TYP är en vanlig
// produktlistning: rains.com/collections/autumn-winter-2026 slår
// rains.com/pages/footwear, som mitt första recept rankade högst.
// (Ett tidigare `SEASON`-mönster togs bort i omgång 3: bara säsongsordet gav
// träff på /women/jackets/winter-coats. Se §5 i specen.)
// DATERAD = säsong + tidsangivelse. Det är den som skiljer en kampanj från en
// kategori, mätt: "autumn-winter-2026" ✓ · "winter-coats" ✗ · "lookbook-aw26" ✓.
const DATED = /(ss|aw|fw|hw)[-_]?\d{2}\b|\b20\d{2}\b|\b\d{2}\/\d{2}\b/i;
// Plaggord i sökvägen = produktkategori, hur säsongsbetonad den än låter.
const CATEGORY = /\b(jackets?|coats?|shoes?|boots?|bags?|trousers?|pants|shirts?|knitwear|accessories|underwear|socks|tees?|dresses|byxor|skjortor|jackor|kappor|skor|väskor|tröjor|strumpor)\b/i;
// Kategorisidor och blogg är INTE kampanjsidor även när ordet matchar.
// `/about/` ligger med FÖRDI om-sidan redan skördas av `site-story` — samma
// sida på två specialsidor är dubbeltryck, inte två fynd (mätt: asket.com).
const DENY = /\/(collections\/(all|frontpage)|blogs?|journal|news|press|cart|account|search|products?|about)\//i;
const NOISE = /\b(shipping|delivery|returns?|cookies?|privacy|terms|VAT|payment|newsletter|subscribe|frakt|retur|villkor|integritet|copyright|all rights reserved)\b/i;
// `\bvarukorg\b` och `\bcart\b` UTAN ankare: houdinisportswear.com gav
// "Din Varukorg 0" som underrubrik i första omgången — samma fälla som fällde
// om-sidans rubrik 2026-09-04, och site-story.js har redan den bredare regeln.
const UI_CHROME = /^(scroll|menu|meny|search|sök|cart|basket|bag|close|stäng|filter|sort|login|logga in|account|konto|share|dela|next|prev|previous|back|tillbaka|skip|shop|handla)\b|\bvarukorg\b|\bcart\b|\bkundvagn\b/i;
const CODE = /[{};]|function\s|var\s|=>|\|\||self\.__/;
// `&#x27;` stod OAVKODAT i mätningens första omgång ("Women&#x27;s Lookbook") —
// site-story.js har samma lucka, och rubriken hamnar på ett omslag.
const ENTITIES = [['&amp;', '&'], ['&#39;', "'"], ['&#x27;', "'"], ['&#x2019;', '’'], ['&rsquo;', '’'], ['&lsquo;', '‘'], ['&quot;', '"'], ['&#x22;', '"'], ['&nbsp;', ' '], ['&auml;', 'ä'], ['&ouml;', 'ö'], ['&aring;', 'å'], ['&#8217;', '’'], ['&mdash;', '—'], ['&ndash;', '–']];

function deent(s) {
  let t = String(s || '');
  for (const [a, b] of ENTITIES) t = t.split(a).join(b);
  return t.replace(/\s+/g, ' ').trim();
}

async function grab(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en;q=0.9,sv;q=0.8' },
      redirect: 'follow', signal: ctl.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, text: '', finalUrl: url };
    return { ok: true, status: res.status, text: (await res.text()).slice(0, MAX_BYTES), finalUrl: res.url || url };
  } catch (e) {
    return { ok: false, status: 0, text: '', finalUrl: url, err: String(e.name) };
  } finally { clearTimeout(timer); }
}

function meta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i');
  const alt = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
  const m = html.match(re) || html.match(alt);
  return m ? deent(m[1]) : '';
}

function stripChrome(html) {
  return String(html || '').replace(/<(script|style|noscript|svg|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ');
}

/** Kandidater till kampanj-/kollektionssida, rankade. */
function candidates(html, base) {
  const origin = new URL(base).origin;
  const scored = new Map();
  let m;
  LINK.lastIndex = 0;
  while ((m = LINK.exec(html)) !== null) {
    const href = m[1];
    const label = deent(m[2].replace(TAG, ' '));
    let full;
    try { full = new URL(href, base).toString().split('#')[0].split('?')[0]; } catch { continue; }
    if (!full.startsWith(origin)) continue;
    const path = new URL(full).pathname;
    if (path === '/' || DENY.test(path + '/')) continue;
    const hitPath = CAMPAIGN.test(path);
    const hitLabel = CAMPAIGN.test(label) && !UI_CHROME.test(label);
    if (!hitPath && !hitLabel) continue;
    // En redaktionell sida (/pages/, /stories/) väger tyngre än en
    // produktlistning (/collections/) — det är TEXTEN vi är ute efter.
    let score = 0;
    // Mätt i TVÅ omgångar: det är inte säsongsordet som skiljer, det är ÅRTALET
    // och kampanjsubstantivet. "winter" ensamt matchar /women/jackets/
    // winter-coats — en produktkategori. "autumn-winter-2026" och "lookbook-aw26"
    // gör det inte.
    if (DATED.test(path)) score += 5;
    if (/\b(lookbook|campaign|kampanj|editorial)\b/i.test(path)) score += 5;
    if (/\b(collection|kollektion)\b/i.test(path)) score += 3;
    if (DATED.test(label) || /\b(lookbook|campaign|kampanj)\b/i.test(label)) score += 2;
    if (/\/(pages|stories|story|content)\//i.test(path)) score += 1;
    if (hitPath) score += 1;
    if (hitLabel) score += 1;
    // En sökväg som namnger ett PLAGG är en kategori, hur säsongsbetonad den än
    // låter. Taket gör att den aldrig kan slå en daterad kampanjsida.
    if (CATEGORY.test(path) && !DATED.test(path)) score = Math.min(score, 2);
    const prev = scored.get(full);
    if (!prev || prev.score < score) scored.set(full, { url: full, label, score });
  }
  return [...scored.values()].sort((a, b) => b.score - a.score).slice(0, 3);
}

/** De längsta sammanhängande styckena — samma form som extractStory. */
function longestText(html) {
  const body = stripChrome(html).replace(/<br\s*\/?>/gi, ' ');
  const chunks = [];
  const re = />([^<>]{80,900})</g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const t = deent(m[1]);
    if (t.length < 80 || CODE.test(t) || NOISE.test(t)) continue;
    if ((t.match(/ /g) || []).length < 10) continue;
    if (!chunks.includes(t)) chunks.push(t);
  }
  return chunks;
}

function headings(html, max = 6) {
  const out = [];
  const re = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(stripChrome(html))) !== null) {
    const t = deent(m[2].replace(TAG, ' '));
    if (t.length < 3 || t.length > 90 || NOISE.test(t) || UI_CHROME.test(t)) continue;
    if (!out.includes(t)) out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

/** Stor bild: og:image först — lazy-load gör <img src> opålitlig (20 px-platshållare). */
function heroImage(html, base) {
  const og = meta(html, 'og:image');
  if (og) { try { return { src: new URL(og, base).toString(), via: 'og:image' }; } catch { /* fall through */ } }
  const body = stripChrome(html);
  const re = /<img\b[^>]+(?:data-src|data-srcset|srcset|src)=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(body)) !== null) {
    let src = m[1].split(/[\s,]/)[0].replace(/&amp;/g, '&');
    if (/icon|logo|sprite|\.svg|placeholder|flags?\//i.test(src)) continue;
    if (src.startsWith('//')) src = `https:${src}`;
    try { return { src: new URL(src, base).toString(), via: '<img>' }; } catch { continue; }
  }
  return null;
}

/**
 * `og:title` bär SEO-svans: "Women's Lookbook AW26 | STUTTERHEIM",
 * "New in | Tekla Fabrics". Rubriken hamnar på ett OMSLAG, så butiksnamnet
 * efter avdelaren måste bort — men bara när svansen faktiskt ÄR butiksnamnet
 * (bokstäverna finns i domänen). "Autumn—Winter 2026." får behålla sitt streck.
 */
function cleanTitle(title, url) {
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\./, '').split('.')[0].toLowerCase(); } catch { /* keep */ }
  const parts = String(title).split(/\s+[|]\s+|\s+[-–—]\s+/);
  if (parts.length < 2 || !host) return title.trim();
  const tail = parts[parts.length - 1].toLowerCase().replace(/[^a-zà-ÿ]/g, '');
  if (tail && (host.includes(tail.slice(0, 6)) || tail.includes(host.slice(0, 6)))) {
    return parts.slice(0, -1).join(' | ').trim();
  }
  return title.trim();
}

/** De fyra fälten `page_season` behöver, mätta på en sida. */
function seasonFields(html, url) {
  const heads = headings(html);
  const texts = longestText(html);
  const title = cleanTitle(meta(html, 'og:title') || heads[0] || '', url);
  const subtitle = heads.find((h) => h !== title) || '';
  const desc = texts[0] || meta(html, 'description') || meta(html, 'og:description') || '';
  const img = heroImage(html, url);
  return {
    title: title.slice(0, 70),
    subtitle: subtitle.slice(0, 70),
    desc,
    img: img?.src || '',
    imgVia: img?.via || '',
    got: [title, subtitle, desc, img?.src].filter(Boolean).length,
  };
}

const sites = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_SITES;
const rows = [];

for (const site of sites) {
  const home = await grab(site);
  if (!home.ok) { rows.push({ site, err: `hem ${home.status || home.err}` }); console.log(`\n=== ${site}\n  ✗ förstasidan gick inte att hämta (${home.status || home.err})`); continue; }

  const cands = candidates(home.text, home.finalUrl);
  console.log(`\n=== ${site}`);
  console.log(`  kandidater: ${cands.length ? cands.map((c) => `${new URL(c.url).pathname} (${c.score})`).join(' · ') : '—'}`);

  let best = null;
  for (const c of cands.slice(0, 2)) {
    const page = await grab(c.url);
    if (!page.ok) { console.log(`  ✗ ${new URL(c.url).pathname} → ${page.status || page.err}`); continue; }
    const f = seasonFields(page.text, page.finalUrl);
    console.log(`  · ${new URL(c.url).pathname}: ${f.got}/4 — titel:"${f.title}" · under:"${f.subtitle}" · text:${f.desc.length} tkn · bild:${f.img ? f.imgVia : '—'}`);
    // RANKNINGEN vinner, inte fältantalet. Mätt: rains "womens-winter-jackets"
    // gav 4/4 fält och "autumn-winter-2026" 3/4 — SEO-rika kategorisidor har
    // ALLTID fler ifyllda fält, så fältantal som tiebreak väljer fel sida.
    if (!best) best = { c, f };
  }

  // Hjältebannern på förstasidan: fallbacken när ingen egen sida finns.
  const hf = seasonFields(home.text, home.finalUrl);
  console.log(`  hem: titel:"${hf.title}" · under:"${hf.subtitle}" · text:${hf.desc.length} tkn · bild:${hf.img ? hf.imgVia : '—'}`);

  rows.push({
    site: new URL(site).hostname.replace(/^www\./, ''),
    page: best ? new URL(best.c.url).pathname : '',
    got: best ? best.f.got : 0,
    title: best?.f.title || '', subtitle: best?.f.subtitle || '',
    descLen: best?.f.desc.length || 0, img: !!best?.f.img,
    homeGot: hf.got, homeTitle: hf.title, homeImg: !!hf.img,
  });
}

console.log('\n\n## MATRIS (fält funna per butik)\n');
console.log('| butik | kampanjsida | titel | underrubrik | text | bild | hem-fallback |');
console.log('|---|---|---|---|---|---|---|');
for (const r of rows) {
  if (r.err) { console.log(`| ${r.site} | ✗ ${r.err} | – | – | – | – | – |`); continue; }
  console.log(`| ${r.site} | ${r.page || '—'} | ${r.title ? '✓' : '–'} | ${r.subtitle ? '✓' : '–'} | ${r.descLen ? r.descLen : '–'} | ${r.img ? '✓' : '–'} | ${r.homeGot}/4${r.homeImg ? ' (bild)' : ''} |`);
}
const withPage = rows.filter((r) => r.page).length;
const full = rows.filter((r) => r.got >= 3).length;
console.log(`\nEgen kampanjsida hittad: ${withPage}/${rows.length} · minst 3 av 4 fält: ${full}/${rows.length}`);
