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
    .replace(/[\$€£¥₹]/g, '')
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
  const formatted = n.toLocaleString('sv-SE', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const currency = options.currency || 'kr';
  return `${formatted} ${currency}`;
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
    return formatPrice(value, { currency });
  }
  return value;
}
