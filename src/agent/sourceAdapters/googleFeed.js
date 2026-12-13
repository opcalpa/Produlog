// Google Merchant / Meta Commerce produktfeed → records.
//
// Varför den här källan är värd mest av alla: varje handlare som annonserar på
// Google eller Meta HAR redan en feed-URL med hela produktdatabasen. En parser
// täcker Shopify, Woo, Wix, Squarespace, Abicart m.fl. samtidigt, utan auth och
// utan att fråga någon plattform om lov.
//
// Ren och huvudlös med flit: ingen fetch här inne. Hämtningen (och dess
// SSRF-grind) bor server-side; den här filen tar en färdig sträng, vilket är
// det som gör den testbar utan nätverk.

import { parseCSV } from '../../utils/csv';
import { tableFromRecords } from './productTable';

// Google-fältnamn → kolumnnamn en människa vill se i tabellen.
//
// Det här är inte kosmetika. `inferColumnTypes` är NAMN-driven för allt utom
// bilder (som är värdedrivna), så en rå feed-kolumn som `product_type` skulle
// aldrig upptäckas som kategori och handlarens egen sortering vore förlorad.
// Översättningen är alltså vad som gör att typningen fungerar med avsikt i
// stället för av tur. Mätt 2026-08-25 mot inferColumnTypes.
const FIELD_LABELS = {
  id: 'SKU',
  title: 'Produktnamn',
  description: 'Beskrivning',
  price: 'Pris',
  sale_price: 'Reapris',
  image_link: 'Bild',
  additional_image_link: 'Fler bilder',
  brand: 'Varumärke',
  link: 'Produktlänk',
  availability: 'Lagerstatus',
  color: 'Färg',
  size: 'Storlek',
  material: 'Material',
  pattern: 'Mönster',
  item_group_id: 'Variantgrupp',
  gtin: 'GTIN',
  mpn: 'MPN',
};

// Fält som nästan alltid är brus i en katalog. Att ta med dem ger en tabell
// full av kolumner användaren måste städa bort innan hen ser något värde.
const SKIP = new Set([
  'condition', 'google_product_category', 'adult', 'identifier_exists',
  'shipping', 'shipping_weight', 'tax', 'age_group', 'gender',
  'custom_label_0', 'custom_label_1', 'custom_label_2', 'custom_label_3', 'custom_label_4',
]);

// Kolumnordning en människa förväntar sig: identitet, namn, pris, bild, resten.
export const PREFERRED_ORDER = [
  'SKU', 'Produktnamn', 'Beskrivning', 'Varumärke',
  'Pris', 'Reapris', 'Bild', 'Fler bilder',
];

// Kolumner vars betydelse specen SLÅR FAST, och där gissning därför är fel
// verktyg. Merchant-specen säger att `link` är produktsidans adress och
// `image_link` är bilden — det är inget att härleda.
//
// 🔑 Hittad på riktig data 2026-08-25, inte i en fixtur: `inferColumnTypes`
// avgör bilder på VÄRDENA (>=50 % ser ut som URL:er) och det slår namnet. En
// produktsidas URL ser exakt ut som en bild-URL, så `Produktlänk` typades som
// image-library — varje produktsida hade renderats som en trasig bild. Mina
// egna testfeedar saknade <link>, vilket är varför de inte fångade det.
//
// 🔑 ROLLEN ÄR OCKSÅ KÄND, INTE BARA TYPEN. `Fler bilder` bär specens
// `additional_image_link` (och Shopifys images[1..], och Woos galleri) — alltså
// FLER VINKLAR av samma produkt, aldrig huvudbilden. Inferensen kunde inte veta
// det: den härleder rollen ur namnet och faller tillbaka på 'main', så både
// `Bild` och `Fler bilder` landade som "Huvudbild". Två huvudbildskolumner på
// samma produkt är den tvetydighet som gör att katalogen väljer olika bild i
// olika lägen. Mätt i kolumndoktorn mot nopong.com 2026-08-25.
const KNOWN_TYPES = {
  'Produktlänk': { type: 'text' },
  'Bild': { type: 'image-library', imageRole: 'main' },
  'Fler bilder': { type: 'image-library', imageRole: 'angle' },
};

/** Har källan redan sagt vad kolumnen ÄR — typ och (för bilder) roll? */
function knownFor(name) {
  return KNOWN_TYPES[name] || null;
}

/** Stämmer det som redan står där med källans egen kunskap? */
function agrees(current, known) {
  return current.type === known.type
    && (known.type !== 'image-library' || current.imageRole === known.imageRole);
}

function withKnown(current, known, extra) {
  const next = { ...current, ...extra, type: known.type };
  if (known.type === 'image-library') next.imageRole = known.imageRole;
  else delete next.imageRole;
  return next;
}

/**
 * Samma korrigering, men på inferensens FÖRSLAG i stället för färdiga headers.
 * Kolumndoktorn arbetar med förslag, så den vägen behöver den här formen —
 * och båda vägarna läser ur samma KNOWN_TYPES så de aldrig kan säga emot
 * varandra om vad `link` är.
 */
export function applyKnownTypesToSuggestions(headers, suggestions) {
  return suggestions.map((s, i) => {
    const known = knownFor(headers[i]?.name);
    if (!known || agrees(s, known)) return s;
    return withKnown(s, known, { confidence: 'high', reason: 'Feed-specen definierar kolumnen' });
  });
}

/**
 * Lägg källans egen kunskap ovanpå den generella typningen.
 * Rör bara kolumner specen definierar; allt annat lämnas åt inferensen.
 */
export function applyKnownTypes(headers) {
  return headers.map((h) => {
    const known = knownFor(h.name);
    if (!known || agrees(h, known)) return h;
    return withKnown(h, known);
  });
}

// De fem XML-entiteterna räckte för en Google-feed, men inte för butiksdata:
// Shopify- och WooCommerce-beskrivningar är HTML och full av NAMNGIVNA
// Latin-1-entiteter. Utan dem renderade katalogen "Handgjord i Sm&aring;land"
// (fångat av ett test mot allbirds body_html 2026-08-25). Numeriska entiteter
// (&#8217;) fungerade redan; det var namnen som saknades.
//
// Listan är MEDVETET kort — de tecken nordisk och europeisk produkttext
// faktiskt använder, plus typografin webbutiker älskar (’ – —). En komplett
// HTML5-entitetstabell är 2000+ poster och hör hemma i ett bibliotek, inte här.
const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aring: 'å', Aring: 'Å', auml: 'ä', Auml: 'Ä', ouml: 'ö', Ouml: 'Ö',
  oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ',
  eacute: 'é', Eacute: 'É', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â',
  uuml: 'ü', Uuml: 'Ü', szlig: 'ß', ccedil: 'ç', ntilde: 'ñ',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  ndash: '–', mdash: '—', hellip: '…', middot: '·', bull: '•',
  deg: '°', euro: '€', pound: '£', reg: '®', copy: '©', trade: '™',
  times: '×', frac12: '½', frac14: '¼', shy: '', zwnj: '', zwj: '',
};

export function decodeEntities(s) {
  return String(s).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    // EXAKT form först: entitetsnamn är skiftlägeskänsliga i HTML, och
    // `&Aring;` (Å) skiljer sig från `&aring;` (å). Ett rent toLowerCase-uppslag
    // hade gemenat varje versal — "Ångström" blir "ångström", tyst.
    if (body in ENTITIES) return ENTITIES[body];
    const key = body.toLowerCase();
    return key in ENTITIES ? ENTITIES[key] : m;
  });
}

function cleanValue(raw) {
  let v = String(raw ?? '');
  // CDATA först — innehållet får INTE entity-avkodas, det är redan literalt.
  const cdata = v.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  if (cdata) return cdata[1].trim();
  v = v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeEntities(v).trim();
}

// Normalisera ett taggnamn: släpp namnrymden (g:, mp:) och gör gemener.
const bareTag = (t) => t.replace(/^[^:]+:/, '').toLowerCase();

/**
 * Plocka ut <item>- eller <entry>-block och deras direkta barn.
 *
 * Avsiktligt INTE en generell XML-parser: produktfeedar är maskingenererade,
 * platta och välformade, och ett fullt DOM-beroende skulle behöva följa med in
 * i edge-funktionen. Den här hanterar det som faktiskt förekommer i fält —
 * namnrymder, CDATA, entiteter, självstängande taggar och upprepade fält.
 */
export function parseFeedXml(text) {
  const records = [];
  const itemRe = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  let m;
  while ((m = itemRe.exec(text)) !== null) {
    const body = m[2];
    const rec = {};
    const fieldRe = /<([A-Za-z_][\w.:-]*)\b[^>]*?(?:\/>|>([\s\S]*?)<\/\1\s*>)/g;
    let f;
    while ((f = fieldRe.exec(body)) !== null) {
      const tag = bareTag(f[1]);
      if (f[2] === undefined) continue;           // självstängande = inget värde
      const value = cleanValue(f[2]);
      if (!value) continue;
      // Upprepade fält (additional_image_link) blir kommaseparerade, vilket är
      // formen Produlogs multi-värde redan använder.
      rec[tag] = rec[tag] ? `${rec[tag]}, ${value}` : value;
    }
    if (Object.keys(rec).length) records.push(rec);
  }
  return records;
}

/**
 * product_type = handlarens EGEN sortering, med ">" som nivåavgränsare
 * ("Hem > Belysning > Pendlar"). Det mappar rakt på Produlogs N-nivå-kategorier,
 * och nivån härleds ur den avslutande siffran i "Kategori N" — så det här är
 * gratis struktur som annars hade blivit en textkolumn.
 */
export function splitProductType(value) {
  const parts = String(value || '')
    .split('>')
    .map((p) => humanizeTag(p.trim()))
    .filter(Boolean);
  const out = {};
  parts.forEach((p, i) => { out[`Kategori ${i + 1}`] = p; });
  return out;
}

/**
 * En maskintagg ("mens_shorts") blir ord ("Mens shorts"). Bara understreck,
 * utan mellanslag och bara gemener: bindestreck är vanliga i riktiga ord
 * ("t-shirts", "e-bike"), och en handlares egen text lämnas orörd.
 */
export function humanizeTag(part) {
  const s = String(part || '');
  if (!s || /\s/.test(s) || !s.includes('_') || s !== s.toLowerCase()) return s;
  const words = s.split(/_+/).filter(Boolean).join(' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : s;
}

/** Ett rått feed-fältobjekt → en record med mänskliga kolumnnamn. */
export function labelRecord(raw) {
  const rec = {};
  for (const [key, value] of Object.entries(raw)) {
    if (SKIP.has(key)) continue;
    if (key === 'product_type') { Object.assign(rec, splitProductType(value)); continue; }
    // Okända fält behålls med sitt eget namn — att tyst tappa handlarens data
    // är värre än en extra kolumn hen kan dölja.
    rec[FIELD_LABELS[key] || key] = value;
  }
  return rec;
}

/**
 * Feed-text (XML eller avgränsad) → { records, format }.
 * Formatet detekteras på innehållet, inte på Content-Type: feed-URL:er serveras
 * regelbundet som text/plain oavsett vad de innehåller.
 */
export function parseGoogleFeed(text) {
  const raw = String(text || '');
  if (/<(item|entry)\b/i.test(raw)) {
    return { format: 'xml', records: parseFeedXml(raw).map(labelRecord) };
  }
  // Avgränsad feed: parseCSV detekterar avgränsaren själv (tabb ingår).
  const { headers, rows } = parseCSV(raw);
  const keys = headers.map((h) => bareTag(h.name || ''));
  const records = rows.map((r) => {
    const rec = {};
    keys.forEach((k, i) => {
      const v = r.cells[i];
      if (v !== undefined && String(v).trim() !== '') rec[k] = String(v).trim();
    });
    return rec;
  }).filter((r) => Object.keys(r).length);
  return { format: 'delimited', records: records.map(labelRecord) };
}

/** Bekvämlighet: feed-text → { headers, rows } redo för typeTable. */
export function feedToTable(text) {
  const { records, format } = parseGoogleFeed(text);
  return { ...tableFromRecords(records, { preferredOrder: PREFERRED_ORDER }), format };
}

/**
 * Feed-text → FÄRDIGT typad tabell, redo för buildCatalogPlan.
 * Det här är den enda ingången en anropare behöver.
 */
export function feedToTypedTable(text, { typeTable }) {
  const { headers, rows, format } = feedToTable(text);
  const typed = typeTable({ headers, rows });
  return { headers: applyKnownTypes(typed.headers), rows: typed.rows, format };
}
