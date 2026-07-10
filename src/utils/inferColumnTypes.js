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

// Loose http(s) URL match — we don't require a file extension because
// real-world image URLs (Unsplash, Shopify, Cloudinary) end on a query
// string with no suffix. Detection is still name + fraction gated, so a
// "support ticket URL" column won't get flagged unless the name hints
// at bild/image.
const URL_RE = /^https?:\/\/\S+$/i;

const IMAGE_NAME_RE = /\b(bild|image|photo|photo\s*url|foto|picture|img|url.*bild|bild.*url)\b/i;

// Svenska sammansättningar saknar ordgräns framför stammen (Underkategori,
// Huvudkategori, Utpris, Inpris) — därför matchas kategori/pris utan ledande
// \b men MED avslutande \b ("prislista" träffas alltså inte av pris\b).
const CATEGORY_NAME_RE = /\b(category|kateg|grupp|section|sub)\b|kategori(er)?\b/i;

const PRICE_NAME_RE = /\b(price|cost|kostnad|msrp|rrp|retail|amount|sum|belopp)\b|pris\b/i;

// Accessory-link column ("Tillbehör till", "Accessory of") — declares which
// parent products a row is an add-on for. Detected by name only; the values
// are ordinary SKU/name refs so no value heuristic can confirm it.
const ACCESSORY_NAME_RE = /\b(accessor(y|ies)|tillbehör|tillbehor)\b/i;

// Patterns to extract a currency from header names like "Pris (SEK)", "Cost USD".
const CURRENCY_PATTERN = /\b(SEK|NOK|DKK|USD|EUR|GBP|JPY|CHF|CAD|AUD)\b/i;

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

    // --- Image detection (highest-priority: raw URLs win over name) ---
    const urlFraction = urlShare(values);
    if (urlFraction >= 0.5) {
      return {
        type: 'image-library',
        imageRole: inferRoleFromName(name),
        confidence: 'high',
        reason: `${Math.round(urlFraction * 100)}% ser ut som bild-URLs`,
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

    // --- Category detection ---
    if (CATEGORY_NAME_RE.test(name)) {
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
    if (PRICE_NAME_RE.test(name)) {
      const numFrac = numericShare(values);
      if (numFrac >= 0.7) {
        return {
          type: 'price',
          currency: extractCurrency(name) || 'kr',
          confidence: 'high',
          reason: `${Math.round(numFrac * 100)}% numeriska värden + namn tyder på pris`,
        };
      }
    }

    // --- Default ---
    return { type: 'text', confidence: 'high', reason: 'Standard textkolumn' };
  });
}
