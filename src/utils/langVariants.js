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

// column-groups skiva 4 — generalized membership. A column belongs to a group
// either as a language variant (variantOf) or as a manually grouped member
// (groupOf, set via "group selected columns"). Groups are ALWAYS optional —
// nothing is ever forced onto a column (Calle's principle).
export function groupParentId(header) {
  if (!header) return null;
  return header.variantOf || header.groupOf || null;
}
export function isGroupMember(header) {
  return !!groupParentId(header);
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

// Column groups (column-groups card, slice 1+2, generalized in slice 4): a
// base/parent column plus the member columns that belong to it — language
// variants (variantOf) AND manually grouped columns (groupOf). Members sit
// right after their base (enforced on creation), so a group is a contiguous
// run the header tab layer can span. Returns
// [{ baseIndex, name, memberIndexes, variantIndexes, span }] — only for bases
// that actually have members (a lone column is not a group). variantIndexes =
// the children (kept under its historical name; slice 1 shipped with it).
export function buildColumnGroups(headers) {
  const list = headers || [];
  const groups = [];
  for (let i = 0; i < list.length; i += 1) {
    const base = list[i];
    if (!base || isGroupMember(base)) continue;
    const variantIndexes = [];
    let j = i + 1;
    while (j < list.length && groupParentId(list[j]) === base.id) {
      variantIndexes.push(j);
      j += 1;
    }
    if (variantIndexes.length) {
      groups.push({
        baseIndex: i,
        // Gruppens eget namn (kort column-group-tab-own-name), annars kolumnens.
        name: base.groupName || base.name,
        color: base.groupColor || base.color || null,
        variantIndexes,
        memberIndexes: [i, ...variantIndexes],
        span: variantIndexes.length + 1,
      });
    }
  }
  return groups;
}

// Anropas en gång per cell; grupperna räknas en gång per headers-array.
const tintCache = new WeakMap();

// Effective marker color for a column (skiva 3): its own color, else — for any
// group member (language variant OR manually grouped) — the base column's
// color, so a colored group tints its children without each member needing its
// own marking.
export function effectiveColumnColor(headers, header) {
  if (!header) return null;
  if (header.color) return header.color;
  // Tonen följer GRUPPEN som syns, inte en minnesrad (Calle 2026-11-26): en
  // kolumn som hamnat utanför sin grupps obrutna följd har ingen flik att
  // nollställa färgen från, så den tonas inte heller.
  const list = headers || [];
  let byId = tintCache.get(list);
  if (!byId) {
    byId = new Map();
    for (const g of buildColumnGroups(list)) {
      const base = list[g.baseIndex];
      const c = base?.groupColor || base?.color || null;
      for (const i of g.memberIndexes) byId.set(list[i]?.id, c);
    }
    tintCache.set(list, byId);
  }
  return byId.get(header.id) ?? null;
}

// Gruppen är en OBRUTEN följd (Calle 2026-11-26: "man ska väl kunna dra in nya
// kolumner till en grupp, och dra ut dem"). Körs efter varje flytt, insättning
// och borttagning, så medlemskapet alltid följer var kolumnen STÅR:
//   1. Dras in: en kolumn som står mellan två kolumner i samma grupp går med.
//   2. Dras ut: en manuell medlem som inte längre står i sin grupps följd
//      lämnar gruppen.
//   3. Föräldern dras bort: står två eller fler medlemmar kvar ihop blir den
//      första ny förälder och tar med gruppens namn och färg.
//   4. Namn och färg på en kolumn som inte längre leder en grupp tas bort.
// Språkvarianter (variantOf) är en datarelation och ändras aldrig.
// `movedIds` = kolumnerna användaren just flyttade. Bara de kan gå MED i en
// grupp: i "P X A" går det annars inte att säga om X drogs in eller A drogs ut.
// Returnerar samma array när inget ändrats.
export function normalizeColumnGroups(headers, movedIds = []) {
  const src = headers || [];
  const out = [...src];
  const keyOf = (h) => (h ? groupParentId(h) || h.id : null);
  const moved = new Set(movedIds);

  // 1. Dras in: en följd flyttade kolumner mellan två ur samma grupp.
  for (let i = 1; i < out.length - 1; i += 1) {
    if (!moved.has(out[i]?.id)) continue;
    let j = i;
    while (j < out.length && moved.has(out[j]?.id)) j += 1;
    const nextPid = groupParentId(out[j]);
    if (nextPid && nextPid === keyOf(out[i - 1])) {
      for (let k = i; k < j; k += 1) {
        if (!out[k].variantOf && out[k].groupOf !== nextPid) out[k] = { ...out[k], groupOf: nextPid };
      }
    }
    i = j - 1;
  }

  // 2 + 3. Lösa följder av manuella medlemmar.
  const carry = new Map(); // gammal förälder-id → { name, color } som ny förälder tagit över
  for (let i = 0; i < out.length; i += 1) {
    const g = out[i]?.groupOf;
    if (!g) continue;
    const prev = out[i - 1];
    if (prev && (prev.id === g || groupParentId(prev) === g)) continue;
    let j = i;
    while (j < out.length && out[j]?.groupOf === g) j += 1;
    const pIdx = out.findIndex((h) => h?.id === g);
    const parentHasRun = pIdx >= 0 && groupParentId(out[pIdx + 1]) === g;
    if (!parentHasRun && j - i >= 2 && !carry.has(g)) {
      const parent = pIdx >= 0 ? out[pIdx] : null;
      const { groupOf: _o, ...lead } = out[i];
      if (parent?.groupName) lead.groupName = parent.groupName;
      if (parent?.groupColor) lead.groupColor = parent.groupColor;
      carry.set(g, true);
      out[i] = lead;
      for (let k = i + 1; k < j; k += 1) out[k] = { ...out[k], groupOf: lead.id };
    } else {
      for (let k = i; k < j; k += 1) {
        const { groupOf: _o, ...rest } = out[k];
        out[k] = rest;
      }
    }
    i = j - 1;
  }

  // 4. Namn och färg bara på den som leder en grupp.
  const bases = new Set(buildColumnGroups(out).map((g) => out[g.baseIndex].id));
  for (let i = 0; i < out.length; i += 1) {
    const h = out[i];
    if (!h || bases.has(h.id) || (h.groupName == null && h.groupColor == null)) continue;
    const { groupName: _n, groupColor: _c, ...rest } = h;
    out[i] = rest;
  }

  return out.every((h, i) => h === src[i]) ? src : out;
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

// Does picking the active language actually change anything on screen? The
// translation projects onto its BASE column's slot, so a switch is only visible
// when at least one base column that has a variant for `lang` is among the
// columns the catalog actually renders (selectedColumns). When none are, the
// switch is silent — the user pays credits, flips the globe, and nothing moves
// (cowork 2026-08-18 F6). Returns { hidden, baseIndexes, baseName }:
//   hidden      — true when `lang` is a translation whose base(s) are all
//                 unselected → the switch has no visible effect.
//   baseIndexes — the hidden base column indexes (to reveal in one action).
//   baseName    — the first hidden base column's name (for the CTA label).
// hidden is false for the base language (no translation active) and whenever a
// base is already visible. A base counts as visible when it's among the rendered
// columns (selectedColumns) OR among `alsoVisibleBaseIndexes` — the grouping
// columns, whose translated values surface as group headers even though the
// column itself isn't a card field (kategori-översättning must not be flagged
// hidden just because the category column isn't a selected card column).
export function activeLangVisibility(headers, selectedColumns, lang, alsoVisibleBaseIndexes = []) {
  if (!lang || !headers?.length) return { hidden: false, baseIndexes: [], baseName: '' };
  const visible = new Set([...(selectedColumns || []), ...(alsoVisibleBaseIndexes || [])]);
  const idToIndex = new Map();
  headers.forEach((h, i) => { if (h?.id != null) idToIndex.set(h.id, i); });
  const baseIndexes = [];
  let anyVisible = false;
  for (const h of headers) {
    if (!isLangVariant(h) || h.lang !== lang) continue;
    const baseIdx = idToIndex.get(h.variantOf);
    if (baseIdx == null) continue;
    if (visible.has(baseIdx)) { anyVisible = true; break; }
    baseIndexes.push(baseIdx);
  }
  if (anyVisible || !baseIndexes.length) return { hidden: false, baseIndexes: [], baseName: '' };
  return { hidden: true, baseIndexes, baseName: headers[baseIndexes[0]]?.name || '' };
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
