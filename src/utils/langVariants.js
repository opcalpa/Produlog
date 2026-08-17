// langVariants.js — language variant columns (Fas 3 translation).
//
// A translated column is a REAL table column (Calle's design: no hidden data
// model). Its header carries:
//   header.lang       — target language code ('es', 'zh', …)
//   header.langLabel  — display label ('Español', '中文')
//   header.variantOf  — the BASE column's header id (the source-language column)
// The base column holds the source language and its cells are NEVER mutated —
// translations live in their own editable, reusable columns.
//
// The catalog language switcher renders a base column's active-language variant
// IN ITS PLACE (falling back to the base cell when the variant/cell is empty),
// via projectRowsForLang below. Variant columns are kept out of the catalog's
// auto-selected columns (isLangVariant) so they never render as an extra line.

export function isLangVariant(header) {
  return !!(header && header.lang && header.variantOf);
}

// Distinct languages available for the catalog switcher = base (source) + every
// variant language present in the headers. `baseLabel` names the source option.
export function availableCatalogLangs(headers, baseLabel = 'Original') {
  const langs = [{ code: '', label: baseLabel }];
  const seen = new Set();
  for (const h of headers || []) {
    if (isLangVariant(h) && !seen.has(h.lang)) {
      seen.add(h.lang);
      langs.push({ code: h.lang, label: h.langLabel || String(h.lang).toUpperCase() });
    }
  }
  return langs;
}

// base column index → variant column index, for the given language.
function baseToVariantIndex(headers, lang) {
  const idByHeaderId = new Map();
  headers.forEach((h, i) => { if (h?.id != null) idByHeaderId.set(h.id, i); });
  const map = new Map();
  if (!lang) return map;
  headers.forEach((h, i) => {
    if (isLangVariant(h) && h.lang === lang && idByHeaderId.has(h.variantOf)) {
      map.set(idByHeaderId.get(h.variantOf), i);
    }
  });
  return map;
}

// Project rows so that, for the active language, each base column that has a
// variant renders the variant's cell value (fallback to the base cell when the
// variant cell is empty). Returns rows unchanged when lang is falsy / no
// variants exist — zero cost on the common (single-language) path.
export function projectRowsForLang(headers, rows, lang) {
  if (!lang || !rows?.length || !headers?.length) return rows;
  const baseToVariant = baseToVariantIndex(headers, lang);
  if (!baseToVariant.size) return rows;
  return rows.map((r) => {
    if (!r?.cells) return r;
    let changed = false;
    const cells = r.cells.map((c, ci) => {
      const vi = baseToVariant.get(ci);
      if (vi == null) return c;
      const tv = r.cells[vi];
      if (tv != null && String(tv).trim()) { changed = true; return tv; }
      return c;
    });
    return changed ? { ...r, cells } : r;
  });
}
