// /share/:id — SPA:n med RIKTIGA länkförhandsvisningstaggar.
//
// 🔑 PR-ÖGONBLICKET SOM ALDRIG SERVERADES (kort `share-og-preview`, 2026-09-03).
//
// Mätt: `shared_catalogs` lagrar `og_title`, `og_description` och `og_image`
// (SharePanel skriver dem, `get_shared_catalog_meta` returnerar dem) — men
// INGENTING serverade dem någonsin. `functions/` bar bara capture-site och
// render-pdf, det fanns ingen middleware, och index.html har inte ens statiska
// og:-taggar. En delad katalog visades alltså som en TOM ruta i varje chatt,
// mejl och flöde den klistrades in i.
//
// Det är hela GTM-hålet i delningsspåret. Handlaren skickar sin katalog till en
// inköpare; det första inköparen ser är förhandsvisningskortet, inte sidan. Ett
// tomt kort säger "länk från någon" — ett kort med hennes omslag och hennes
// varumärkesnamn säger "en katalog värd att öppna". Canva-jämförelsen Calle
// gjorde bor i precis det kortet, inte i någon footer.
//
// Crawlers kör inte JS, så SPA:ns egna taggar (om de ens funnits) hade varit
// osynliga för dem. Därför injiceras taggarna i HTML:en på vägen ut.
//
// SÄKERHET — tre regler, alla mätta mot vad RPC:n faktiskt lämnar ut:
//  1. En UTGÅNGEN länk läcker ingenting. Titeln kan innehålla ett kundnamn
//     ("AW26 för Åhléns"); att fortsätta visa den efter utgång vore en läcka
//     genom en dörr som stängts med flit.
//  2. En LÖSENORDSSKYDDAD länk får en titel men ALDRIG en bild. Bilden ÄR
//     innehållet — att förhandsvisa den hade gjort lösenordet meningslöst.
//  3. Allt som injiceras HTML-escapas. Titeln är användarskriven text som
//     hamnar i ett attribut; utan escaping är det en injektionsyta.
//
// Sidan serveras oförändrad för människor: samma SPA, samma bundle. Bara <head>
// får fyra rader till.

const SUPABASE_URL_FALLBACK = 'https://ouobcxtqrpwilwoscqsq.supabase.co';
const SUPABASE_KEY_FALLBACK = 'sb_publishable_TpSTv5pcE04Hy1DPybXwkQ_2dKVA8xD';

const SITE = 'https://getprodulog.com';
const FALLBACK_TITLE = 'A product catalog, made with Produlog';
const FALLBACK_DESC = 'View the catalog in your browser — no app, no download.';

// Attribut-escaping. Titeln är användarskriven; `"` och `<` måste bort.
export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .slice(0, 300);
}

// Bara absoluta http(s)-bilder släpps igenom. En data:-URL i og:image är
// värdelös för varje crawler och en relativ väg pekar fel på deras sida.
export function safeImage(url) {
  const s = String(url || '').trim();
  if (!/^https:\/\/[^\s"'<>]+$/i.test(s)) return '';
  return s.length > 900 ? '' : s;
}

// Delnings-id:t (genShareId i src/lib/shareCatalog.js) har två former:
// 14 slumpade tecken (gäst, namnlöst), eller varumärkets slug (högst 24 tecken)
// + "-" + 12 slumpade tecken, sedan 2026-09-04.
// 🔑 Grinden här godkände bara den första formen i tre månader, så varje länk med
// varumärkesnamn fick ingen bild och ingen rubrik i LinkedIn, mejl eller chatt
// (mätt 2026-12-09 på maja-linen-studio-aj9rbzg6a0lt, kvällen inlägget postades).
export function isShareId(id) {
  return /^[a-z0-9]{14}$/.test(id) || /^[a-z0-9](?:[a-z0-9-]{0,22}[a-z0-9])?-[a-z0-9]{12}$/.test(id);
}

async function fetchMeta(id, env) {
  const base = env.SUPABASE_URL || env.VITE_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || SUPABASE_KEY_FALLBACK;
  try {
    const res = await fetch(`${base}/rest/v1/rpc/get_shared_catalog_meta`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id }),
      // En långsam metadatafråga får ALDRIG hålla upp sidan för en människa.
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data[0] : data;
  } catch {
    return null; // metadata är en förbättring, aldrig ett villkor för sidan
  }
}

export function tagsFor(meta, shareUrl) {
  let title = FALLBACK_TITLE;
  let desc = FALLBACK_DESC;
  let image = '';

  // Regel 1: utgången eller obefintlig länk → generiska taggar, noll läckage.
  // The RPC answers `row_exists` (mätt 2026-11-12); `exists` was never set, so no link ever got its own title or picture.
  if (meta && (meta.row_exists || meta.exists) && !meta.expired) {
    title = meta.og_title || meta.title || FALLBACK_TITLE;
    desc = meta.og_description || FALLBACK_DESC;
    // Regel 2: lösenordsskyddad → titel ja, bild nej.
    if (!meta.has_password) image = safeImage(meta.og_image);
  }

  const t = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Produlog" />`,
    `<meta property="og:url" content="${esc(shareUrl)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
  ];
  if (image) {
    t.push(`<meta property="og:image" content="${esc(image)}" />`);
    t.push(`<meta name="twitter:image" content="${esc(image)}" />`);
    t.push(`<meta name="twitter:card" content="summary_large_image" />`);
  } else {
    t.push(`<meta name="twitter:card" content="summary" />`);
  }
  // <title> styr fliknamnet OCH är fallback i flera klienter som inte läser og:.
  t.push(`<title>${esc(title)}</title>`);
  return t.join('\n    ');
}

export async function onRequestGet(context) {
  const { env, params, next } = context;

  // Hämta SPA:n som vanligt. `next()` ger asset-svaret för samma väg; för en
  // SPA-route är det index.html via Pages fallback.
  const res = await next();
  const type = res.headers.get('content-type') || '';
  if (!type.includes('text/html')) return res;

  const id = String(params?.id || '').trim();
  // Allt som inte ser ut som ett delnings-id serveras orört, hellre än att slå
  // mot databasen på skräp.
  if (!isShareId(id)) return res;

  const meta = await fetchMeta(id, env);
  const html = await res.text();
  const shareUrl = `${SITE}/share/${id}`;
  // 🔑 TA BORT index.html:s EGEN <title> FÖRST. Mätt live 2026-09-03: att bara
  // lägga till taggarna gav sidan TVÅ title-element, och varje klient läser det
  // FÖRSTA — så fliken och flera länkförhandsvisningar sa fortfarande
  // "Produlog" i stället för kundens katalognamn. Unit-testet kunde inte se
  // det: det prövade taggsträngen, inte injiceringen i riktig HTML. Ännu ett
  // fall där bara en riktig begäran mot prod visade sanningen.
  const injected = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace('</head>', `  ${tagsFor(meta, shareUrl)}\n  </head>`);

  const headers = new Headers(res.headers);
  // Kort cache: metadata kan ändras (titel, utgång, lösenord) och en crawler
  // ska inte servera en gammal titel i timmar. s-maxage gäller CDN:t.
  headers.set('Cache-Control', 'public, max-age=0, s-maxage=300');
  headers.delete('content-length'); // längden ändrades av injiceringen
  return new Response(injected, { status: res.status, headers });
}
