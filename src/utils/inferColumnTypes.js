// Heuristics for suggesting a column's semantic type from a CSV import.
//
// Returns an array of suggestions parallel to `headers`, each of shape:
//   { type: 'text' | 'image-library' | 'category',
//     imageRole?: string,     // when type is image-library
//     categoryLevel?: number, // when type is category
//     confidence: 'high' | 'medium' | 'low',
//     reason: string }
//
// v1 is pure heuristic — no LLM. Users confirm every suggestion in a
// review step, so false positives cost one click instead of silent damage.

import { ACCESSORY_ROLE } from '../lib/accessoryColumns';
import { isPriceName, isCategoryName } from './cardColumns';
import { resolvableShare } from '../lib/colorNames';

// Loose http(s) URL match — we don't require a file extension because
// real-world image URLs (Unsplash, Shopify, Cloudinary) end on a query
// string with no suffix.
const URL_RE = /^https?:\/\/\S+$/i;

// 🔑 EN URL ÄR INTE ETT BEVIS FÖR EN BILD.
//
// Kommentaren här ovanför lovade i tre månader att detekteringen var "name +
// fraction gated" — men koden gav `urlFraction >= 0.5` HÖG konfidens som bild
// oavsett kolumnnamn. Mätt 2026-09-01 på goatlane.com: `Produktlänk` typades
// som `image-library/main` av inferensen. Butiksdörren räddades av KNOWN_TYPES
// (googleFeed.js) som rättar just det svenska namnet — men ett kalkylark med
// "Länk", "Video" eller "Produktsida" har ingen sådan räddning: kolumnen blir
// en bildkolumn, och eftersom FÖRSTA bildkolumnen vinner hjälterollen i alla
// fyra renderare kan en länk knuffa undan den riktiga produktbilden.
//
// Bildlika signaler, i tur och ordning: en bildändelse (även före ?query),
// eller en sökväg som bara bildvärdar använder. Räcker ingen av dem är en URL
// bara en URL, och namnet får avgöra.
const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|avif|svg|bmp|tiff?)(\?|#|$)/i;
const IMAGE_PATH_RE = /\/(cdn|images?|img|media|photos?|assets|uploads|thumbnails?)\//i;

function looksLikeImageUrl(v) {
  if (!URL_RE.test(v)) return false;
  return IMAGE_EXT_RE.test(v) || IMAGE_PATH_RE.test(v);
}

const IMAGE_NAME_RE = /\b(bild|image|photo|photo\s*url|foto|picture|img|url.*bild|bild.*url)\b/i;

// Price/category name detection lives in cardColumns (single source, shared with
// rendering + commands + proactive so the heuristics can never drift apart).

// Accessory-link column ("Tillbehör till", "Accessory of") — declares which
// parent products a row is an add-on for. Detected by name only; the values
// are ordinary SKU/name refs so no value heuristic can confirm it.
const ACCESSORY_NAME_RE = /\b(accessor(y|ies)|tillbehör|tillbehor)\b/i;

// Färgvariant-kolumn ("Färg", "Colours", "Kulör") — driver färgprickarna.
// Namnet ensamt räcker INTE: värdena måste också gå att rita (se
// `resolvableShare`), annars blir kolumnen en rad tomma cirklar. Bildkolumner
// avgörs före denna, så "Färgbild" fångas som bild.
const COLORS_NAME_RE = /\b(färg(er)?|farg(er)?|colou?rs?|colourway|colorway|kulör|kulor|nyans)\b/i;

// Patterns to extract a currency from header names like "Pris (SEK)", "Cost USD".
const CURRENCY_PATTERN = /\b(SEK|NOK|DKK|USD|EUR|GBP|JPY|CHF|CAD|AUD)\b/i;

/**
 * Valutorna kolumndoktorns väljare erbjuder — bor HÄR, bredvid mönstret som
 * hittar dem, för att de två inte ska kunna glida isär.
 *
 * 🔑 De gjorde det: mönstret kände tio koder, väljaren erbjöd fyra. En
 * australisk Woo-butik visade "8.95 AUD" i exempelkolumnen och "kr" i väljaren
 * bredvid (mätt på nopong.com 2026-08-25). Värdet som skrevs var rätt, men det
 * som VISADES var fel — samma tappade förtroende som "140 kr" på en amerikansk
 * butik. SEK/NOK/DKK delar post för att de normaliseras till 'kr'.
 */
export const CURRENCY_CHOICES = [
  ['kr', 'kr (SEK/NOK/DKK)'], ['USD', 'USD'], ['EUR', 'EUR'], ['GBP', 'GBP'],
  ['AUD', 'AUD'], ['CAD', 'CAD'], ['CHF', 'CHF'], ['JPY', 'JPY'],
  ['$', '$'], ['€', '€'], ['£', '£'],
];

/** Alla koder detekteringen kan producera — testens facit mot CURRENCY_CHOICES. */
export const DETECTABLE_CURRENCIES = ['kr', 'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', '$', '€', '£'];

/**
 * Valen att visa när kolumnen redan bär `current`.
 *
 * En upptäckt valuta utanför listan läggs till i stället för att tyst falla
 * tillbaka på första posten — en <select> vars value saknar option visar
 * alltid fel. Bor här, inte i komponenten, så regeln går att pröva utan att
 * ett test behöver montera React.
 */
export function currencyOptions(current) {
  if (!current || CURRENCY_CHOICES.some(([v]) => v === current)) return CURRENCY_CHOICES;
  return [...CURRENCY_CHOICES, [current, current]];
}

// Hints for which image role a column likely carries, in priority order.
// First match wins.
const ROLE_HINTS = [
  { re: /\b(huvud|main|master|hero|primary)\b/i, role: 'main' },
  { re: /\b(lifestyle|miljö|miljo|environment|in\s*situ|scene)\b/i, role: 'lifestyle' },
  { re: /\b(detalj|detail|closeup|close-up|zoom)\b/i, role: 'detail' },
  { re: /\b(packshot|pack\s*shot|shopify|webshop|ecom|commerce)\b/i, role: 'packshot' },
  { re: /\b(variant|color|colour|farge|färg)\b/i, role: 'variant' },
  { re: /\b(angle|vinkel|side|back|front)\b/i, role: 'angle' },
  { re: /\b(group|grupp|collection)\b/i, role: 'group' },
  { re: /\b(campaign|kampanj|promo)\b/i, role: 'campaign' },
  { re: /\b(logo|logga|logotype)\b/i, role: 'logo' },
  { re: /\b(banner|header|hero\s*banner)\b/i, role: 'banner' },
];

function sampleValues(rows, colIndex, max = 20) {
  const out = [];
  for (let i = 0; i < rows.length && out.length < max; i++) {
    const v = rows[i]?.cells?.[colIndex];
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      out.push(String(v).trim());
    }
  }
  return out;
}

function urlShare(values) {
  if (!values.length) return 0;
  let n = 0;
  for (const v of values) if (URL_RE.test(v)) n++;
  return n / values.length;
}

/**
 * Andel värden som är bild-URL:er — ETT värde eller en KOMMASEPARERAD lista.
 *
 * 🔑 Listan är inte en detalj: "Fler bilder" (och varje butiksexport som lägger
 * flera bilder i en cell) bär `url1, url2, url3`, vilket aldrig matchar
 * `^https?://\S+$`. Mätt 2026-09-01: via butiksdörren räddades kolumnen av
 * KNOWN_TYPES, men samma data som CSV typades som TEXT — så miljöbilderna fanns
 * i filen och var ändå osynliga för katalogen. Exakt den asymmetri mellan
 * dörrar som bevis-kontraktet finns för att förhindra.
 *
 * ALLA delar måste vara bildlika. En blandad cell (en bild + en produktlänk) är
 * inte en bildkolumn, och `Produktlänk` kan därför inte smyga tillbaka in.
 */
function imageUrlShare(values) {
  if (!values.length) return 0;
  let n = 0;
  for (const v of values) {
    const parts = String(v ?? '').split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
    if (parts.length && parts.every(looksLikeImageUrl)) n++;
  }
  return n / values.length;
}

// Strip whitespace, thousand-separators and known currency symbols/suffixes,
// then test if the remainder is a plain number. Tolerates "8 995", "8,995",
// "8995 kr", "$1,200.50".
function isNumeric(v) {
  if (v == null) return false;
  const cleaned = String(v).trim()
    .replace(/[$€£¥₹]/g, '')
    .replace(/\b(kr|sek|usd|eur|gbp|jpy|nok|dkk|chf|cad|aud)\b/gi, '')
    .replace(/\s/g, '')
    .replace(/,(?=\d{3}\b)/g, '')
    .replace(/,/g, '.');
  return /^-?\d+(\.\d+)?$/.test(cleaned);
}

function numericShare(values) {
  if (!values.length) return 0;
  let n = 0;
  for (const v of values) if (isNumeric(v)) n++;
  return n / values.length;
}

/**
 * Valutan som VÄRDENA i kolumnen bär ("140.00 USD", "1 299 kr", "€ 89").
 *
 * 🔑 MÄT, HÄRLED INTE. `extractCurrency` läser bara kolumnNAMNET, och nästan
 * ingen källa namnger valutan: en Google-feed och en Shopify-butik heter båda
 * bara "Pris". Följden var att VARJE icke-svensk källa renderades i kronor —
 * allbirds priser stod som "140 kr" för en butik som säljer i dollar (mätt
 * 2026-08-25). Det gällde feed-vägen lika mycket som butiksvägen; feeden
 * råkade bara ha SEK i sitt första testfall.
 *
 * Kräver majoritet och enighet: hittas flera olika valutor bland värdena
 * returneras null, för då är kolumnen blandad och en gissning gör mer skada
 * än nytta.
 */
function currencyFromValues(values) {
  const seen = new Map();
  let withCurrency = 0;
  for (const v of values) {
    const s = String(v ?? '');
    let code = null;
    const m = s.match(CURRENCY_PATTERN);
    if (m) code = m[1].toUpperCase();
    else if (/\bkr\b/i.test(s)) code = 'SEK';
    else if (/\$/.test(s)) code = '$';
    else if (/€/.test(s)) code = '€';
    else if (/£/.test(s)) code = 'GBP';
    if (!code) continue;
    withCurrency++;
    seen.set(code, (seen.get(code) || 0) + 1);
  }
  if (!values.length || withCurrency / values.length < 0.5) return null;
  if (seen.size !== 1) return null;
  const code = [...seen.keys()][0];
  if (code === 'SEK' || code === 'NOK' || code === 'DKK') return 'kr';
  return code;
}

function extractCurrency(name) {
  if (!name) return null;
  const m = name.match(CURRENCY_PATTERN);
  if (m) {
    const code = m[1].toUpperCase();
    if (code === 'SEK' || code === 'NOK' || code === 'DKK') return 'kr';
    return code;
  }
  if (/\bkr\b/i.test(name)) return 'kr';
  if (/\$/.test(name)) return '$';
  if (/€/.test(name)) return '€';
  if (/£/.test(name)) return '£';
  return null;
}

function inferRoleFromName(name) {
  for (const hint of ROLE_HINTS) {
    if (hint.re.test(name)) return hint.role;
  }
  return 'main'; // sensible default for product-catalog context
}

function inferCategoryLevel(name) {
  // Match trailing digit (Kategori 1, Category 2, Sub 3…)
  const m = name.match(/(\d+)\s*$/);
  if (m) return Math.max(1, parseInt(m[1], 10));
  // Parent/sub hints (svenska: Underkategori = nivå 2, Huvudkategori = nivå 1)
  if (/parent|huvud/i.test(name)) return 1;
  if (/sub|under/i.test(name)) return 2;
  return 1;
}

export function inferColumnTypes(headers, rows) {
  return headers.map((header, colIndex) => {
    const name = header.name || '';
    const values = sampleValues(rows, colIndex);

    // --- Image detection ---
    // Ordningen är avsiktlig: BILDLIKA url:er vinner över namnet (en kolumn som
    // heter "Ref" men innehåller .jpg ÄR bilder). En kolumn med rena url:er utan
    // bildsignal gör det INTE — då får namnet avgöra, precis som kommentaren vid
    // URL_RE alltid påstått.
    const urlFraction = urlShare(values);
    const imageFraction = imageUrlShare(values);
    if (imageFraction >= 0.5) {
      return {
        type: 'image-library',
        imageRole: inferRoleFromName(name),
        confidence: 'high',
        reason: `${Math.round(imageFraction * 100)}% ser ut som bild-URLs`,
      };
    }
    if (IMAGE_NAME_RE.test(name) && urlFraction > 0) {
      return {
        type: 'image-library',
        imageRole: inferRoleFromName(name),
        confidence: 'medium',
        reason: 'Namnet tyder på bild och några värden ser ut som URLs',
      };
    }
    if (IMAGE_NAME_RE.test(name)) {
      return {
        type: 'image-library',
        imageRole: inferRoleFromName(name),
        confidence: 'low',
        reason: 'Namnet tyder på bild',
      };
    }

    // --- Accessory-link detection (before category: "Tillbehör till" must
    // never be mistaken for data text — it drives the accessory strip) ---
    if (ACCESSORY_NAME_RE.test(name)) {
      return {
        type: 'text',
        role: ACCESSORY_ROLE,
        confidence: 'high',
        reason: 'Namnet tyder på tillbehörskoppling',
      };
    }

    // --- Colour-variant detection ---
    // Namn OCH värden måste hålla med: en kolumn som heter "Färg" men
    // innehåller "se bild" ska förbli text, inte bli en rad tomma prickar.
    // Bildkolumner är redan avgjorda ovan, så "Färgbild" kan inte hamna här.
    if (COLORS_NAME_RE.test(name)) {
      const share = resolvableShare(values);
      if (share >= 0.6) {
        return {
          type: 'colors',
          confidence: 'high',
          reason: `${Math.round(share * 100)}% går att rita som färg + namn tyder på färg`,
        };
      }
    }

    // --- Category detection ---
    if (isCategoryName(name)) {
      return {
        type: 'category',
        categoryLevel: inferCategoryLevel(name),
        confidence: 'high',
        reason: 'Namnet tyder på kategori',
      };
    }

    // --- Price detection ---
    // Requires both: name suggests price AND >=70% of values are numeric.
    // This avoids tagging SKU/ID columns (all digits but not prices).
    if (isPriceName(name)) {
      const numFrac = numericShare(values);
      if (numFrac >= 0.7) {
        return {
          type: 'price',
          // Namnet vinner när det faktiskt säger något ("Pris (EUR)"), annars
          // värdena, och först därefter faller vi tillbaka på kronor.
          currency: extractCurrency(name) || currencyFromValues(values) || 'kr',
          confidence: 'high',
          reason: `${Math.round(numFrac * 100)}% numeriska värden + namn tyder på pris`,
        };
      }
    }

    // --- Default ---
    return { type: 'text', confidence: 'high', reason: 'Standard textkolumn' };
  });
}
