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

// Find an EXISTING variant column for (base column, language). One language =
// one column per base — re-translating updates that column instead of stacking
// duplicates (and lets us skip the AI call entirely unless the user asks for a
// refresh). Returns the column index, or -1.
export function findLangVariantIndex(headers, baseColIndex, lang) {
  const base = (headers || [])[baseColIndex];
  if (!base || !lang) return -1;
  return (headers || []).findIndex((h) => isLangVariant(h) && h.lang === lang && h.variantOf === base.id);
}

// Column groups (column-groups card, slice 1+2): a base column plus the variant
// columns that belong to it. Variants are inserted right after their base, so a
// group is a contiguous run the header tab layer can span. Returns
// [{ baseIndex, name, memberIndexes, variantIndexes, span }] — only for bases
// that actually have variants (a lone column is not a group).
export function buildColumnGroups(headers) {
  const list = headers || [];
  const groups = [];
  for (let i = 0; i < list.length; i += 1) {
    const base = list[i];
    if (!base || isLangVariant(base)) continue;
    const variantIndexes = [];
    let j = i + 1;
    while (j < list.length && isLangVariant(list[j]) && list[j].variantOf === base.id) {
      variantIndexes.push(j);
      j += 1;
    }
    if (variantIndexes.length) {
      groups.push({
        baseIndex: i,
        name: base.name,
        variantIndexes,
        memberIndexes: [i, ...variantIndexes],
        span: variantIndexes.length + 1,
      });
    }
  }
  return groups;
}

// Effective marker color for a column (skiva 3): its own color, else — for a
// language variant — the base column's color, so a colored group tints its
// children without each variant needing its own marking.
export function effectiveColumnColor(headers, header) {
  if (!header) return null;
  if (header.color) return header.color;
  if (isLangVariant(header)) {
    const base = (headers || []).find((h) => h?.id === header.variantOf);
    return base?.color || null;
  }
  return null;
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
