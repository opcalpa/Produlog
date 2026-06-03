// Cell formatting helpers used by all catalog previews.
//
// Goal: a raw "8995" in a price column should render as "8 995 kr" — not the
// raw string a database would store. Premium feel requires that locale-aware
// formatting happens automatically.

const PRICE_NAME_RE = /\b(price|pris|cost|kostnad|msrp|rrp|retail|amount|sum|belopp)\b/i;

const CURRENCY_PATTERN = /\b(SEK|USD|EUR|GBP|JPY|NOK|DKK|CHF|CAD|AUD)\b/i;

export function extractCurrencyFromName(name) {
  if (!name) return null;
  const m = name.match(CURRENCY_PATTERN);
  if (m) {
    const code = m[1].toUpperCase();
    if (code === 'SEK') return 'kr';
    if (code === 'NOK') return 'kr';
    if (code === 'DKK') return 'kr';
    return code;
  }
  if (/\bkr\b/i.test(name)) return 'kr';
  if (/\$/.test(name)) return '$';
  if (/€/.test(name)) return '€';
  if (/£/.test(name)) return '£';
  return null;
}

export function looksLikePriceHeader(name) {
  return PRICE_NAME_RE.test(name || '');
}

export function parseNumeric(value) {
  if (value == null) return NaN;
  const s = String(value).trim();
  if (!s) return NaN;
  const cleaned = s
    .replace(/[$€£¥₹]/g, '')
    .replace(/\b(kr|sek|usd|eur|gbp|jpy|nok|dkk|chf|cad|aud)\b/gi, '')
    .replace(/\s/g, '')
    .replace(/,(?=\d{3}\b)/g, '')
    .replace(/,/g, '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return NaN;
  return parseFloat(cleaned);
}

export function formatPrice(value, options = {}) {
  const n = parseNumeric(value);
  if (Number.isNaN(n)) return value;
  const decimals = options.decimals;
  const formatted = n.toLocaleString('sv-SE', {
    minimumFractionDigits: decimals != null ? decimals : (Number.isInteger(n) ? 0 : 2),
    maximumFractionDigits: decimals != null ? decimals : 2,
  });
  const currency = options.currency || 'kr';
  return `${formatted} ${currency}`;
}

// Plain number formatting — locale grouping (sv-SE), optional fixed decimals.
// Returns the raw value untouched if it isn't numeric, so partially-typed or
// non-numeric cells never get mangled.
export function formatNumber(value, options = {}) {
  const n = parseNumeric(value);
  if (Number.isNaN(n)) return value;
  const decimals = options.decimals;
  return n.toLocaleString('sv-SE', {
    minimumFractionDigits: decimals != null ? decimals : (Number.isInteger(n) ? 0 : 2),
    maximumFractionDigits: decimals != null ? decimals : 2,
  });
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Parse a loose date string ('2026-06-02', '2026/6/2', '02/06/2026') into a
// Date, or null if it can't be understood. ISO is the canonical storage form
// (what <input type="date"> emits), so it's tried first.
export function parseDate(value) {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
}

// Format a date cell per the column's dateFormat. Unparseable values pass
// through unchanged so the user's raw entry is never lost.
export function formatDate(value, options = {}) {
  const d = parseDate(value);
  if (!d) return value;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  switch (options.dateFormat) {
    case 'DD/MM/YYYY': return `${dd}/${mm}/${yyyy}`;
    case 'MM/DD/YYYY': return `${mm}/${dd}/${yyyy}`;
    case 'D MMM YYYY': return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${yyyy}`;
    case 'YYYY-MM-DD':
    default: return `${yyyy}-${mm}-${dd}`;
  }
}

// True for column types whose cells sort and align numerically.
export function isNumericType(type) {
  return type === 'number' || type === 'price';
}

export function formatCellValue(value, header, options = {}) {
  if (value == null || value === '') return value;
  if (!header) return value;

  const isPriceType = header.type === 'price';
  const isPriceByName = looksLikePriceHeader(header.name) && !Number.isNaN(parseNumeric(value));
  if (isPriceType || isPriceByName) {
    const currency = header.currency
      || extractCurrencyFromName(header.name)
      || options.defaultCurrency
      || 'kr';
    return formatPrice(value, { currency, decimals: header.decimals });
  }
  if (header.type === 'number') {
    return formatNumber(value, { decimals: header.decimals });
  }
  if (header.type === 'date') {
    return formatDate(value, { dateFormat: header.dateFormat });
  }
  return value;
}
