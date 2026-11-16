// reimportDiff.js — läsa in samma sortiment igen utan dubbletter
// (kort `tbl-reimport-shows-the-difference`, 2026-11-16).
//
// Före: "Lägg till" (`appendRows`) lade VARJE inkommande rad som ny rad, så
// samma butik inläst två gånger gav varje produkt två gånger, och "Ersätt" tog
// bort hennes egna kolumner (grossistpris, minsta order). Det vanligaste fallet
// för ett befintligt konto, "samma sortiment, nyare version", hade inget val
// som gjorde rätt.
//
// Här: matcha raderna på artikelnummer (annars produktnamn, om det är unikt på
// båda sidor), räkna fram vad som är nytt, ändrat, nya kolumner och vad filen
// saknar, och skriv bara det användaren kryssat i. Rent och testbart; tabellen
// skriver via EN store-action (`applyMergedTable`), så hela inläsningen är ett
// ångra-steg.
//
// Tre regler som aldrig böjs:
// 1. En kolumn filen inte har rörs aldrig (hennes egna kolumner överlever).
// 2. En tom cell i filen skriver aldrig över ett värde (filen vet inte bättre).
// 3. Inget tas bort om hon inte kryssat i det.

import { SKU_PATTERNS, NAME_PATTERNS } from '../utils/cardColumns';

const norm = (v) => String(v ?? '').trim().toLowerCase();
const same = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();

function indexOfPattern(headers, pattern) {
  return (headers || []).findIndex((h) => h?.name && pattern.test(String(h.name).trim()));
}

function uniqueNonEmpty(rows, idx) {
  const seen = new Set();
  let filled = 0;
  for (const r of rows || []) {
    const k = norm(r?.cells?.[idx]);
    if (!k) continue;
    if (seen.has(k)) return false;
    seen.add(k);
    filled += 1;
  }
  return filled > 0;
}

/**
 * Vilken kolumn säger vilken produkt det är? Artikelnummer om båda sidor har
 * ett, annars produktnamnet om det är unikt på båda sidor. null = går inte att
 * matcha (då gäller dagens val: lägg till, ersätt, nytt varumärke).
 */
export function findMatchKey(existingHeaders, existingRows, incomingHeaders, incomingRows) {
  for (const pattern of [SKU_PATTERNS, NAME_PATTERNS]) {
    const ex = indexOfPattern(existingHeaders, pattern);
    const inc = indexOfPattern(incomingHeaders, pattern);
    if (ex < 0 || inc < 0) continue;
    // Namnet duger bara när det pekar ut EN produkt på båda sidor; artikelnumret
    // litar vi på även med enstaka dubbletter (första träffen vinner).
    if (pattern === NAME_PATTERNS && (!uniqueNonEmpty(existingRows, ex) || !uniqueNonEmpty(incomingRows, inc))) continue;
    return { existing: ex, incoming: inc, name: existingHeaders[ex].name, kind: pattern === SKU_PATTERNS ? 'sku' : 'name' };
  }
  return null;
}

/**
 * Skillnaden mellan tabellen och en ny inläsning.
 * @returns {{
 *   key: object|null,
 *   newRows: number[],            // index i incomingRows
 *   changed: { rowId, label, incoming: number, cells: { col: string, exIdx: number, inIdx: number, from: string, to: string }[] }[],
 *   newColumns: { name: string, inIdx: number }[],
 *   missing: { rowId, label }[],
 *   unchanged: number,
 *   matched: number,
 * }}
 */
export function diffImport(existing, incoming) {
  const exH = existing?.headers || [];
  const exR = existing?.rows || [];
  const inH = incoming?.headers || [];
  const inR = incoming?.rows || [];
  // Kolumner matchas på namn, samma regel som appendRows/mergeColumns.
  const exByName = new Map();
  exH.forEach((h, i) => { const n = norm(h?.name); if (n && !exByName.has(n)) exByName.set(n, i); });
  const shared = [];
  const newColumns = [];
  inH.forEach((h, inIdx) => {
    const n = norm(h?.name);
    if (!n) return;
    if (exByName.has(n)) shared.push({ exIdx: exByName.get(n), inIdx, col: exH[exByName.get(n)].name });
    else newColumns.push({ name: h.name, inIdx });
  });

  const key = findMatchKey(exH, exR, inH, inR);
  // Går inget att matcha är allt nytt (en annan butik): dagens "lägg till allt".
  if (!key) return { key: null, newRows: inR.map((_, i) => i), changed: [], newColumns, missing: [], unchanged: 0, matched: 0 };

  const labelIdx = (() => {
    const n = indexOfPattern(exH, NAME_PATTERNS);
    return n >= 0 ? n : key.existing;
  })();
  const labelOf = (row) => String(row?.cells?.[labelIdx] ?? '').trim() || String(row?.cells?.[key.existing] ?? '').trim();

  const exByKey = new Map();
  exR.forEach((r) => { const k = norm(r?.cells?.[key.existing]); if (k && !exByKey.has(k)) exByKey.set(k, r); });

  const newRows = [];
  const changed = [];
  const seen = new Set();
  let unchanged = 0;
  inR.forEach((r, i) => {
    const k = norm(r?.cells?.[key.incoming]);
    const ex = k ? exByKey.get(k) : null;
    if (!ex) { newRows.push(i); return; }
    if (seen.has(k)) return; // samma produkt två gånger i filen: första vinner
    seen.add(k);
    const cells = [];
    for (const s of shared) {
      if (s.exIdx === key.existing) continue; // nyckeln matchade redan; "a1" mot "A1" är ingen ändring
      const to = String(r.cells?.[s.inIdx] ?? '');
      if (!to.trim()) continue; // regel 2: tomt i filen skriver aldrig över
      const from = String(ex.cells?.[s.exIdx] ?? '');
      if (!same(from, to)) cells.push({ col: s.col, exIdx: s.exIdx, inIdx: s.inIdx, from, to });
    }
    // En ny kolumn med ett värde räknas inte som "ändrad"; den syns under Nya kolumner.
    if (cells.length) changed.push({ rowId: ex.id, label: labelOf(ex), incoming: i, cells });
    else unchanged += 1;
  });

  const missing = exR
    .filter((r) => { const k = norm(r?.cells?.[key.existing]); return k && !seen.has(k); })
    .map((r) => ({ rowId: r.id, label: labelOf(r) }));

  return { key, newRows, changed, newColumns, missing, unchanged, matched: seen.size };
}

/** Förvalet: allt utom att ta bort. Rätt för de flesta, så knappen räcker. */
export function defaultSelection(diff) {
  return {
    newRows: true,
    changedRowIds: new Set((diff?.changed || []).map((c) => c.rowId)),
    newColumns: true,
    removeMissing: false,
  };
}

/** Antal produkter knappen säger att den uppdaterar. */
export function selectionCount(diff, sel) {
  if (!diff || !sel) return 0;
  const newRows = sel.newRows ? diff.newRows.length : 0;
  const changed = diff.changed.filter((c) => sel.changedRowIds?.has(c.rowId)).length;
  const removed = sel.removeMissing ? diff.missing.length : 0;
  const rows = newRows + changed + removed;
  // Bara nya kolumner valda: det är de matchade raderna som får värden.
  if (!rows && sel.newColumns && diff.newColumns.length) return diff.matched;
  return rows;
}

/**
 * Bygg den nya tabellen ur skillnaden och valet. Rör aldrig en kolumn filen
 * inte har, och aldrig en rad som inte valts.
 * @param {() => string} genId  id-fabriken (tabellens egen, för unika kolumn-/rad-id:n)
 * @returns {{ headers, rows, added: number, updated: number, removed: number, columnsAdded: number }}
 */
export function applyDiff(existing, incoming, diff, sel, genId) {
  const exH = existing?.headers || [];
  const exR = existing?.rows || [];
  const inR = incoming?.rows || [];
  const inH = incoming?.headers || [];
  const s = sel || defaultSelection(diff);

  const headers = [...exH];
  const newColIdx = new Map(); // inIdx → index i nya tabellen
  if (s.newColumns) {
    for (const nc of diff.newColumns) {
      const { role: _role, variantOf: _v, groupOf: _g, id: _id, ...rest } = inH[nc.inIdx] || {};
      headers.push({ ...rest, id: genId(), name: rest.name || nc.name, type: rest.type || 'text' });
      newColIdx.set(nc.inIdx, headers.length - 1);
    }
  }
  const width = headers.length;
  const pad = (cells) => (cells.length >= width ? cells : [...cells, ...Array(width - cells.length).fill('')]);

  const changedById = new Map(diff.changed.filter((c) => s.changedRowIds?.has(c.rowId)).map((c) => [c.rowId, c]));
  const removeIds = new Set(s.removeMissing ? diff.missing.map((m) => m.rowId) : []);

  // Matchade rader (oavsett om de ändrats) får värden i de nya kolumnerna.
  const incomingByRowId = new Map();
  if (diff.key) {
    const byKey = new Map();
    inR.forEach((r) => { const k = norm(r?.cells?.[diff.key.incoming]); if (k && !byKey.has(k)) byKey.set(k, r); });
    exR.forEach((r) => { const k = norm(r?.cells?.[diff.key.existing]); const m = k ? byKey.get(k) : null; if (m) incomingByRowId.set(r.id, m); });
  }

  let updated = 0;
  const rows = [];
  for (const r of exR) {
    if (removeIds.has(r.id)) continue;
    let cells = pad([...(r.cells || [])]);
    const ch = changedById.get(r.id);
    if (ch) { for (const c of ch.cells) cells[c.exIdx] = c.to; updated += 1; }
    const inRow = incomingByRowId.get(r.id);
    if (inRow && newColIdx.size) {
      for (const [inIdx, to] of newColIdx) cells[to] = String(inRow.cells?.[inIdx] ?? '');
    }
    rows.push({ ...r, cells });
  }

  let added = 0;
  if (s.newRows) {
    // Inkommande kolumnindex → index i den sammanslagna tabellen.
    const exByName = new Map();
    headers.forEach((h, i) => { const n = norm(h?.name); if (n && !exByName.has(n)) exByName.set(n, i); });
    const map = inH.map((h) => (exByName.has(norm(h?.name)) ? exByName.get(norm(h?.name)) : -1));
    for (const i of diff.newRows) {
      const src = inR[i];
      const cells = Array(width).fill('');
      map.forEach((to, from) => { if (to >= 0) cells[to] = String(src?.cells?.[from] ?? ''); });
      rows.push({ ...src, id: genId(), cells });
      added += 1;
    }
  }

  return { headers, rows, added, updated, removed: removeIds.size, columnsAdded: newColIdx.size };
}
