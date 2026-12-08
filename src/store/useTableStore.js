import { create } from 'zustand';
import { defaultHeaders, defaultRows } from '../data/sampleData';
import { categoryColumnName, isCategoryRole, levelOfRole } from '../lib/categoryLevels';
import { isCollectionRole, COLLECTION_ROLE, COLLECTION_COLUMN_NAME, collectionColumnIndex, parseCollections } from '../lib/collectionColumns';
import { isAccessoryRole, ACCESSORY_ROLE, ACCESSORY_COLUMN_NAME } from '../lib/accessoryColumns';
import { categoryMetaKey, migrateStoredMetaKeys, rekeyPrefix, ROLE_KEY_PREFIX } from '../lib/categoryMetaKeys';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';
import useWorkspaceStore from './useWorkspaceStore';
import { markGuestWork } from '../lib/guestClaim';
import { normalizeColumnGroups, groupParentId } from '../utils/langVariants';
import usePlgStore from './usePlgStore';
import useCatalogPageStore from './useCatalogPageStore';
import useImageStore from './useImageStore';
import useUiPrefsStore from './useUiPrefsStore';
import { categoryElementId } from '../lib/catalogOverrides';
import { trackActivation, ACTIVATION } from '../lib/activation';
import { SKU_PATTERNS } from '../utils/cardColumns';
import { diffImport, applyDiff, defaultSelection } from '../lib/reimportDiff';
import { tNow } from '../i18n/useI18n';

// URL-as-citizen: when a URL lands in an image column, mirror it into the
// library as a linked image (tagged with the row's SKU) so every image is a
// first-class library object. Best-effort — never blocks the cell write.
function autoImportUrlToLibrary(headers, colIndex, value, row) {
  try {
    const h = headers?.[colIndex];
    if (!h || (h.type !== 'image' && h.type !== 'image-library')) return;
    const url = typeof value === 'string' ? value.trim() : '';
    if (!/^https?:\/\//i.test(url)) return;
    const skuIdx = headers.findIndex((hh) => hh?.name && SKU_PATTERNS.test(hh.name));
    const sku = skuIdx >= 0 ? row?.cells?.[skuIdx] : '';
    useImageStore.getState().addLinkedImage(url, { skus: sku ? [String(sku)] : [], roles: ['main'] });
  } catch { /* auto-import is best-effort */ }
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.table));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.headers && parsed.rows) return parsed;
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

// ── Ångra i tabellen (kort `tbl-undo-via-undobus`) ──────────────────────
//
// Före 2026-11-01 fanns bara ett steg för klistra/fyll/klipp. Radera rad eller
// kolumn, typbyte, import, inspektorns fält: inget gick att ångra. Kortet
// föreslog katalogens undoBus, men den finns bara medan katalogsidan är
// monterad; på tabellsidan är den en tyst no-op. Därför en egen historik här.
//
// Varje skrivande action gör `set(...)` och sedan `persist(get)`. Det är den
// enda chokepunkten, så historiken bokförs DÄR: prenumerationen nedan minns
// tillståndet före första ändringen, och persist lägger det på stacken. Ingen
// av de ~40 actions behövde röras. En ändring som INTE sparas (demo-seeden,
// varumärkesbyte via setState) är ett byte av tabell, inte en redigering: då
// töms historiken, så Cmd+Z aldrig hoppar tillbaka till ett annat varumärke.
const DATA_KEYS = ['headers', 'rows', 'categoryImages', 'categoryDescriptions', 'collectionImages', 'collectionDescriptions'];
const HISTORY_LIMIT = 50;
const COALESCE_MS = 1500;
const history = { past: [], future: [] };
let preAction = null;      // data före första ändringen sedan senaste persist
let applyingHistory = false;
let coalesceKey = null;    // samma cell skriven tecken för tecken = ETT steg

const dataOf = (s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]]));
const dataChanged = (a, b) => DATA_KEYS.some((k) => a[k] !== b[k]);

function recordHistory() {
  if (applyingHistory || !preAction) { preAction = null; coalesceKey = null; return; }
  const top = history.past[history.past.length - 1];
  const now = Date.now();
  if (coalesceKey && top?.key === coalesceKey && now - top.at < COALESCE_MS) {
    top.at = now; // fortsatt skrivande i samma cell: behåll det äldsta före-läget
  } else {
    history.past.push({ data: preAction, key: coalesceKey, at: now });
    if (history.past.length > HISTORY_LIMIT) history.past.shift();
  }
  history.future = [];
  preAction = null;
  coalesceKey = null;
}

function persist(get) {
  recordHistory();
  const { headers, rows, categoryImages, categoryDescriptions, collectionImages, collectionDescriptions } = get();
  const data = { headers, rows, categoryImages, categoryDescriptions, collectionImages, collectionDescriptions };
  const key = wsKey(BASE_KEYS.table);
  localStorage.setItem(key, JSON.stringify(data));
  saveStore(key, data);
}

let nextId = Date.now();
function genId() {
  return `col_${nextId++}`;
}

const stored = loadFromStorage();

// Lager 2-migrering vid hydrering: metadata som lagrats med NAMN-nyckel skrivs
// om till ROLL-nyckel för varje rolltaggad kolumn. Idempotent och icke-
// destruktiv, så den är säker att köra varje gång.
const migratedStored = migrateStoredMetaKeys(stored?.headers ?? defaultHeaders, {
  categoryDescriptions: stored?.categoryDescriptions ?? {},
  categoryImages: stored?.categoryImages ?? {},
});

// …men hydreringen är BARA en av vägarna in. Tabelldata sätts också med rå
// `setState` från demo-seeds (useWorkspaceStore), molnsynken, en delad katalog,
// onboardingen och DemoPage — sex ställen i dag, och det sjunde är alltid på
// väg. Att lappa varje anropspunkt är precis hur den här sortens lucka uppstår.
//
// Därför bor normaliseringen i STOREN, samma doktrin som namnlåsets vakt följde:
// varje skrivning som rör headers eller kategorimetadata passerar migreringen.
// Den är idempotent, så för data som redan är roll-nycklad är det en no-op
// (`changed === false` → objektet returneras orört, ingen extra render).
const withMetaKeyMigration = (config) => (set, get, api) => {
  const normalise = (partial, state, replace) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (!next || typeof next !== 'object') return next;
    const touches = 'headers' in next || 'categoryDescriptions' in next || 'categoryImages' in next;
    if (!touches) return next;
    // Vid replace:true finns inget gammalt state att falla tillbaka på — då
    // hade en fallback smugit tillbaka nycklar anroparen medvetet tog bort.
    const base = replace ? {} : state;
    const migrated = migrateStoredMetaKeys(next.headers ?? base.headers, {
      categoryDescriptions: next.categoryDescriptions ?? base.categoryDescriptions,
      categoryImages: next.categoryImages ?? base.categoryImages,
    });
    if (!migrated.changed) return next;
    return {
      ...next,
      categoryDescriptions: migrated.categoryDescriptions,
      categoryImages: migrated.categoryImages,
    };
  };
  const wrappedSet = (partial, replace) =>
    set((state) => normalise(partial, state, replace), replace);
  // 🔑 BÅDA vägarna måste wrappas. `set` täcker storens egna actions, men
  // demo-seeds, molnsynken och delningsläsaren anropar `useTableStore.setState`
  // — alltså api.setState, som INTE går genom `set`. Att bara wrappa `set` såg
  // korrekt ut och lämnade exakt den väg oskyddad som seedsen använder; ett
  // e2e-fall för seed-formen fällde det.
  api.setState = wrappedSet;
  return config(wrappedSet, get, api);
};

// Header keys that only mean something for one column type. A type change
// drops the ones the new type can't read; every other key survives.
const TYPE_META = {
  'image-library': ['imageRole', 'imageType'],
  price: ['currency', 'decimals'],
  number: ['decimals'],
  date: ['dateFormat'],
};
const TYPE_META_KEYS = [...new Set(Object.values(TYPE_META).flat())];

const useTableStore = create(withMetaKeyMigration((set, get) => ({
  headers: stored?.headers ?? defaultHeaders,
  rows: stored?.rows ?? defaultRows,
  categoryImages: migratedStored.categoryImages,
  categoryDescriptions: migratedStored.categoryDescriptions,
  // Multi-Collection Fas 1 — per-collection metadata, keyed by the plain
  // collection name (dedicated maps, mirrors category{Images,Descriptions}).
  // Fas 2's per-collection intro pages will read from these same slices.
  collectionImages: stored?.collectionImages ?? {},
  collectionDescriptions: stored?.collectionDescriptions ?? {},

  /** Ångra senaste ändringen i tabellen. Returnerar false när inget finns. */
  undo() {
    const entry = history.past.pop();
    if (!entry) return false;
    history.future.push({ data: dataOf(get()), key: null, at: Date.now() });
    applyingHistory = true;
    try { set(entry.data); persist(get); } finally { applyingHistory = false; }
    return true;
  },

  /** Gör om det senast ångrade. Returnerar false när inget finns. */
  redo() {
    const entry = history.future.pop();
    if (!entry) return false;
    history.past.push({ data: dataOf(get()), key: null, at: Date.now() });
    applyingHistory = true;
    try { set(entry.data); persist(get); } finally { applyingHistory = false; }
    return true;
  },

  setHeaders(headers) {
    set({ headers });
    persist(get);
  },

  setRows(rows) {
    set({ rows });
    persist(get);
  },

  addRow() {
    const { headers, rows } = get();
    const newRow = { id: genId(), cells: headers.map(() => '') };
    const next = [...rows, newRow];
    set({ rows: next });
    persist(get);
  },

  removeRow(rowId) {
    const next = get().rows.filter((r) => r.id !== rowId);
    set({ rows: next });
    persist(get);
  },

  // Hide / show a row — non-destructive. The row stays in the data model
  // (and in catalogs/exports) but renders as a thin collapsed marker in the
  // table so the user can pull it out of view without deleting its data.
  toggleRowHidden(rowId) {
    const next = get().rows.map((r) => (r.id === rowId ? { ...r, hidden: !r.hidden } : r));
    set({ rows: next });
    persist(get);
  },

  // Group hide/show several rows at once (multi-select → "Hide selected").
  setRowsHidden(rowIds, hidden) {
    const ids = new Set(rowIds);
    const next = get().rows.map((r) => (ids.has(r.id) ? { ...r, hidden } : r));
    set({ rows: next });
    persist(get);
  },

  // Group move — relocate a set of rows (preserving their relative order in
  // the master array) to just before `targetRowId`. Powers drag-reorder of
  // one or many selected rows. If the target is itself moving / not found,
  // the group lands at the end.
  moveRows(rowIds, targetRowId) {
    const ids = new Set(rowIds);
    const { rows } = get();
    const moving = rows.filter((r) => ids.has(r.id));
    const remaining = rows.filter((r) => !ids.has(r.id));
    let insertAt = remaining.findIndex((r) => r.id === targetRowId);
    if (insertAt === -1) insertAt = remaining.length;
    const next = [...remaining.slice(0, insertAt), ...moving, ...remaining.slice(insertAt)];
    set({ rows: next });
    persist(get);
  },

  duplicateRow(rowId) {
    const { rows } = get();
    const idx = rows.findIndex((r) => r.id === rowId);
    if (idx === -1) return;
    const clone = { id: genId(), cells: [...rows[idx].cells] };
    const next = [...rows];
    next.splice(idx + 1, 0, clone);
    set({ rows: next });
    persist(get);
  },

  updateCell(rowId, colIndex, value) {
    let editedRow = null;
    const next = get().rows.map((r) => {
      if (r.id !== rowId) return r;
      const cells = [...r.cells];
      cells[colIndex] = value;
      editedRow = { ...r, cells };
      return editedRow;
    });
    set({ rows: next });
    coalesceKey = `cell:${rowId}:${colIndex}`;
    persist(get);
    autoImportUrlToLibrary(get().headers, colIndex, value, editedRow);
  },

  // Write many cells in one column at once (one persist). `valueByRowId` is a
  // map of rowId → value. Used by the SKU generator.
  bulkSetCells(colIndex, valueByRowId) {
    if (!valueByRowId || colIndex == null || colIndex < 0) return;
    const next = get().rows.map((r) => {
      if (!Object.prototype.hasOwnProperty.call(valueByRowId, r.id)) return r;
      const cells = [...r.cells];
      cells[colIndex] = valueByRowId[r.id];
      return { ...r, cells };
    });
    set({ rows: next });
    persist(get);
  },

  // Write many cells across ANY rows/columns in one pass (one persist). Powers
  // Sheets-style multi-cell paste / fill. `updates` is an array of
  // { rowId, colIndex, value }. Updates are grouped per row so each row's cells
  // array is cloned once.
  setCells(updates) {
    if (!Array.isArray(updates) || updates.length === 0) return;
    const byRow = new Map();
    for (const u of updates) {
      if (!u || u.rowId == null || u.colIndex == null || u.colIndex < 0) continue;
      if (!byRow.has(u.rowId)) byRow.set(u.rowId, []);
      byRow.get(u.rowId).push(u);
    }
    const next = get().rows.map((r) => {
      const us = byRow.get(r.id);
      if (!us) return r;
      const cells = [...r.cells];
      for (const u of us) cells[u.colIndex] = u.value;
      return { ...r, cells };
    });
    set({ rows: next });
    persist(get);
  },

  // column-groups skiva 4: skapa en grupp av markerade kolumner. Den klickade
  // kolumnen blir PARENT (ger gruppen sitt namn); övriga markerade får
  // groupOf=parent.id och FLYTTAS intill parenten (grupper är sammanhängande
  // körningar — flik-lagret spänner dem). Kolumner som redan är språkvarianter
  // av en ANNAN bas filtreras bort (variantOf äger dem). Katalogens index-
  // baserade kolumnval remappas via old→new så inget tyst byter kolumn.
  // Grupper är alltid VALFRIA — detta körs bara på uttrycklig användarhandling.
  groupColumns(parentIndex, memberIndexes) {
    const { headers, rows } = get();
    const parent = headers[parentIndex];
    if (!parent) return;
    const members = [...new Set(memberIndexes)]
      .filter((i) => i !== parentIndex && headers[i]
        && !(headers[i].variantOf && headers[i].variantOf !== parent.id));
    if (!members.length) return;

    const nextHeadersRaw = headers.map((h, i) =>
      members.includes(i) && !h.variantOf ? { ...h, groupOf: parent.id } : h);

    // Permutera: nya medlemmar läggs direkt efter parent + dess befintliga
    // grupp-block, i sin nuvarande relativa ordning. insertAt räknas som
    // antalet KVARVARANDE kolumner som ursprungligen satt före block-slutet —
    // robust även när en markerad kolumn ligger direkt efter blocket.
    const memberSet = new Set(members);
    let blockEnd = parentIndex + 1;
    while (blockEnd < headers.length
      && (headers[blockEnd]?.variantOf === parent.id || headers[blockEnd]?.groupOf === parent.id)) blockEnd += 1;
    const order = headers.map((_, i) => i);
    const moving = order.filter((i) => memberSet.has(i));
    const remaining = order.filter((i) => !memberSet.has(i));
    const insertAt = remaining.filter((i) => i < blockEnd).length;
    const newOrder = [...remaining.slice(0, insertAt), ...moving, ...remaining.slice(insertAt)];

    const nextHeaders = newOrder.map((i) => nextHeadersRaw[i]);
    const nextRows = rows.map((r) => ({ ...r, cells: newOrder.map((i) => r.cells[i]) }));
    set({ headers: normalizeColumnGroups(nextHeaders), rows: nextRows });
    try {
      const prefs = useUiPrefsStore.getState();
      const sel = prefs.catalogSelectedColumns;
      if (Array.isArray(sel)) {
        const oldToNew = new Map(newOrder.map((oldI, newI) => [oldI, newI]));
        prefs.setPref('catalogSelectedColumns', sel.map((i) => oldToNew.get(i)).filter((i) => i != null));
      }
    } catch { /* prefs unavailable */ }
    persist(get);
  },

  // Ta bort EN kolumn ur sin (manuella) grupp. Språkvarianter berörs inte —
  // deras variantOf är en datarelation, inte en visuell gruppering.
  // Kolumnen flyttas till platsen direkt efter gruppen, annars bryter den
  // gruppen mitt itu (Calle 2026-11-26).
  ungroupColumn(colIndex) {
    const { headers, rows } = get();
    const h = headers[colIndex];
    if (!h?.groupOf) return;
    let end = colIndex + 1;
    while (end < headers.length && groupParentId(headers[end]) === h.groupOf) end += 1;
    const { groupOf: _drop, ...rest } = h;
    const order = headers.map((_, i) => i).filter((i) => i !== colIndex);
    order.splice(end - 1, 0, colIndex);
    const nextHeaders = order.map((i) => (i === colIndex ? rest : headers[i]));
    const nextRows = rows.map((r) => ({ ...r, cells: order.map((i) => r.cells[i]) }));
    set({ headers: normalizeColumnGroups(nextHeaders), rows: nextRows });
    persist(get);
  },

  // Lös upp en hel manuell grupp (alla groupOf-barn släpps). Språkvarianter
  // under samma parent behåller sin variantOf-relation.
  dissolveGroup(parentIndex) {
    const parent = get().headers[parentIndex];
    if (!parent) return;
    const nextHeaders = get().headers.map((h, i) => {
      // Gruppens eget namn och färg bor på föräldern och följer med bort.
      if (i === parentIndex) {
        const { groupName: _n, groupColor: _c, ...rest } = h;
        return rest;
      }
      if (h.groupOf !== parent.id) return h;
      const { groupOf: _drop, ...rest } = h;
      return rest;
    });
    set({ headers: nextHeaders });
    persist(get);
  },

  // Kort `column-group-tab-own-name`: gruppen får ett EGET namn och en egen
  // färg, skilda från första kolumnens. De bor på föräldern (`groupName`,
  // `groupColor`), så kolumnen "Price SEK" kan ligga under rubriken "Prices"
  // utan att datafältet byter namn. Tomt namn = rubriken heter som kolumnen.
  setGroupName(parentIndex, name) {
    const nextHeaders = get().headers.map((h, i) => {
      if (i !== parentIndex) return h;
      const { groupName: _drop, ...rest } = h;
      const clean = String(name ?? '').trim();
      return clean && clean !== h.name ? { ...rest, groupName: clean } : rest;
    });
    set({ headers: nextHeaders });
    persist(get);
  },

  setGroupColor(parentIndex, color) {
    const nextHeaders = get().headers.map((h, i) => {
      if (i !== parentIndex) return h;
      const { groupColor: _drop, ...rest } = h;
      return color ? { ...rest, groupColor: color } : rest;
    });
    set({ headers: nextHeaders });
    persist(get);
  },

  // column-groups skiva 3: färgmarkera en kolumn (null = ta bort färgen).
  // Färgen bor på headern (som hidden/role) — cellerna tonas lätt i tabellen
  // och grupp-fliken ärver basens färg. Ren metadata, rör aldrig cellvärden.
  setHeaderColor(colIndex, color) {
    const nextHeaders = get().headers.map((h, i) => {
      if (i !== colIndex) return h;
      const { color: _drop, ...rest } = h;
      return color ? { ...rest, color } : rest;
    });
    set({ headers: nextHeaders });
    persist(get);
  },

  // Hur långa texter visas i tabellen (kort `tbl-import-first-view`).
  // Standard (ingen nyckel) = klipp efter två rader; 'full' = visa allt.
  // Ren visning: cellens innehåll rörs aldrig.
  setHeaderTextDisplay(colIndex, mode) {
    const nextHeaders = get().headers.map((h, i) => {
      if (i !== colIndex) return h;
      const { textDisplay: _drop, ...rest } = h;
      return mode === 'full' ? { ...rest, textDisplay: 'full' } : rest;
    });
    set({ headers: nextHeaders });
    persist(get);
  },

  addColumn() {
    const { headers, rows } = get();
    // Namnet skrivs in i datat, så det får användarens språk när kolumnen föds.
    const newHeader = { id: genId(), name: tNow('newColText', headers.length + 1), type: 'text' };
    const nextHeaders = [...headers, newHeader];
    const nextRows = rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  // Fas 3 translation — create a language VARIANT of a base text column (e.g.
  // "Beskrivning (Español)") and fill it from edits [{ rowId, newValue }]. The
  // variant is a normal, editable column carrying lang/langLabel/variantOf so
  // the catalog switcher can render it in the base column's place. Base cells
  // are untouched. Returns the new header id (or null if the base is gone).
  addLanguageColumn(baseColIndex, { lang, langLabel, edits } = {}) {
    const { headers, rows } = get();
    const base = headers[baseColIndex];
    if (!base || !lang) return null;
    const suffix = langLabel || String(lang).toUpperCase();
    const newHeader = {
      id: genId(),
      name: `${base.name || 'Column'} (${suffix})`,
      type: 'text',
      lang,
      langLabel: suffix,
      variantOf: base.id,
    };
    const editMap = new Map((edits || []).map((e) => [e.rowId, e.newValue]));
    // Sätt varianten DIREKT EFTER sin bas (och efter basens redan befintliga
    // varianter) i stället för sist i tabellen — så hör gruppen ihop visuellt
    // och kan bära ett sammanbindande flik-lager (se column-groups-kortet).
    let insertAt = baseColIndex + 1;
    while (insertAt < headers.length && headers[insertAt]?.variantOf === base.id) insertAt += 1;
    const nextHeaders = [...headers.slice(0, insertAt), newHeader, ...headers.slice(insertAt)];
    const nextRows = rows.map((r) => {
      const v = editMap.has(r.id) ? String(editMap.get(r.id) ?? '') : '';
      return { ...r, cells: [...r.cells.slice(0, insertAt), v, ...r.cells.slice(insertAt)] };
    });
    set({ headers: nextHeaders, rows: nextRows });
    // Katalogens valda kolumner är INDEX-baserade — en insättning mitt i
    // tabellen måste remappas, annars skulle katalogen tyst börja rendera
    // grannkolumnen (och variant-kolumnen får aldrig smyga in som egen rad).
    try {
      const prefs = useUiPrefsStore.getState();
      const sel = prefs.catalogSelectedColumns;
      if (Array.isArray(sel)) {
        prefs.setPref('catalogSelectedColumns', sel.map((i) => (i >= insertAt ? i + 1 : i)));
      }
    } catch { /* prefs unavailable — selection stays auto-detect */ }
    persist(get);
    return newHeader.id;
  },

  // P1c.A — atomic helper: text column pre-tagged with a category-level
  // role ('category-1' | 'category-2'). Uses the conventional column name
  // ("Category" / "Subcategory") so users don't have to rename it after.
  // Also clears the role from any existing column that holds it, since a
  // role only lives on one column at a time (mirrors setHeaderRole's rule).
  addCategoryColumn(role) {
    const level = levelOfRole(role);
    const name = level ? categoryColumnName(level) : tNow('newColText', get().headers.length + 1);
    const newHeader = { id: genId(), name, type: 'text', role };
    // Strip the same role off any pre-existing column so the new one wins.
    const stripped = get().headers.map((h) => {
      if (h.role === role) {
        const next = { ...h };
        delete next.role;
        return next;
      }
      return h;
    });
    const nextHeaders = [...stripped, newHeader];
    const nextRows = get().rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  // Multi-Collection Fas 1 — atomic helper: text column pre-tagged with the
  // single collection role. Mirrors addCategoryColumn but takes no level (there
  // is one collection role). Name-locked to "Collection" so it's self-describing;
  // users then fill cells with comma-separated collection names (multi-membership).
  addCollectionColumn() {
    const newHeader = { id: genId(), name: COLLECTION_COLUMN_NAME, type: 'text', role: COLLECTION_ROLE };
    // A role only lives on one column at a time — strip it from any prior owner.
    const stripped = get().headers.map((h) => {
      if (h.role === COLLECTION_ROLE) {
        const next = { ...h };
        delete next.role;
        return next;
      }
      return h;
    });
    const nextHeaders = [...stripped, newHeader];
    const nextRows = get().rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  // Accessories — atomic helper: text column pre-tagged with the accessory
  // role. Mirrors addCollectionColumn (single role, name-locked so it's
  // self-describing). Cells hold comma-separated parent refs (SKU or name).
  addAccessoryColumn() {
    const newHeader = { id: genId(), name: ACCESSORY_COLUMN_NAME, type: 'text', role: ACCESSORY_ROLE };
    const stripped = get().headers.map((h) => {
      if (h.role === ACCESSORY_ROLE) {
        const next = { ...h };
        delete next.role;
        return next;
      }
      return h;
    });
    const nextHeaders = [...stripped, newHeader];
    const nextRows = get().rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  addTypedColumn(name, type, imageType, imageRole) {
    const { headers, rows } = get();
    const newHeader = { id: genId(), name, type, ...(imageType ? { imageType } : {}), ...(imageRole ? { imageRole } : {}) };
    const nextHeaders = [...headers, newHeader];
    const nextRows = rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  // Airtable-style typed column creation. `type` is one of
  // 'text' | 'number' | 'price' | 'date'. `meta` carries type-specific
  // formatting config (currency, decimals, dateFormat) which the cell
  // renderer + sorter read. A sensible default name keeps the new column
  // self-describing until the user renames it.
  addColumnOfType(type, meta = {}) {
    const { headers, rows } = get();
    const DEFAULT_NAME = {
      number: tNow('newColNumber'),
      price: tNow('newColPrice'),
      date: tNow('newColDate'),
      colors: tNow('newColColors'),
      text: tNow('newColText', headers.length + 1),
    };
    const name = DEFAULT_NAME[type] || tNow('newColText', headers.length + 1);
    const newHeader = { id: genId(), name, type };
    if (type === 'price') newHeader.currency = meta.currency || 'kr';
    if ((type === 'number' || type === 'price') && meta.decimals != null) newHeader.decimals = meta.decimals;
    if (type === 'date') newHeader.dateFormat = meta.dateFormat || 'YYYY-MM-DD';
    const nextHeaders = [...headers, newHeader];
    const nextRows = rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  removeColumn(colIndex) {
    const { headers, rows } = get();
    const nextHeaders = headers.filter((_, i) => i !== colIndex);
    const nextRows = rows.map((r) => ({
      ...r,
      cells: r.cells.filter((_, i) => i !== colIndex),
    }));
    set({ headers: normalizeColumnGroups(nextHeaders), rows: nextRows });
    persist(get);
  },

  // Hide / show a column — non-destructive. The header + every cell stay in
  // the data model; the column just renders as a thin clickable marker so the
  // user can collapse it out of view without losing data (or, for image
  // columns, without touching the library). Keyed by colIndex like the rest
  // of the column API.
  toggleColumnHidden(colIndex) {
    const nextHeaders = get().headers.map((h, i) => (i === colIndex ? { ...h, hidden: !h.hidden } : h));
    set({ headers: nextHeaders });
    persist(get);
  },

  // Group hide/show — set the same hidden flag on a set of columns at once
  // (multi-select → "Hide selected").
  setColumnsHidden(colIndexes, hidden) {
    const set_ = new Set(colIndexes);
    const nextHeaders = get().headers.map((h, i) => (set_.has(i) ? { ...h, hidden } : h));
    set({ headers: nextHeaders });
    persist(get);
  },

  // Group delete — remove several columns in one step. Drops the header +
  // every matching cell. Destructive (no undo); the caller confirms.
  removeColumns(colIndexes) {
    const drop = new Set(colIndexes);
    const { headers, rows } = get();
    const nextHeaders = headers.filter((_, i) => !drop.has(i));
    const nextRows = rows.map((r) => ({ ...r, cells: r.cells.filter((_, i) => !drop.has(i)) }));
    set({ headers: normalizeColumnGroups(nextHeaders), rows: nextRows });
    persist(get);
  },

  // Group move — relocate a set of columns (preserving their relative order)
  // to land at `toIndex` (the current index of the drop-target column). Both
  // headers and every row's cells are permuted identically so the table stays
  // consistent. Single-column reorder still uses reorderColumn.
  moveColumns(colIndexes, toIndex) {
    const { headers, rows } = get();
    const moving = [...colIndexes].sort((a, b) => a - b);
    const movingSet = new Set(moving);
    const order = headers.map((_, i) => i);
    const remaining = order.filter((i) => !movingSet.has(i));
    let insertAt = remaining.indexOf(toIndex);
    if (insertAt === -1) insertAt = remaining.length; // dropped on a moving col / past end
    const newOrder = [...remaining.slice(0, insertAt), ...moving, ...remaining.slice(insertAt)];
    const nextHeaders = newOrder.map((i) => headers[i]);
    const nextRows = rows.map((r) => ({ ...r, cells: newOrder.map((i) => r.cells[i]) }));
    set({ headers: normalizeColumnGroups(nextHeaders, moving.map((i) => headers[i]?.id)), rows: nextRows });
    persist(get);
  },

  reorderColumn(fromIndex, toIndex) {
    if (fromIndex === toIndex) return;
    const { headers, rows } = get();
    const nextHeaders = [...headers];
    const [moved] = nextHeaders.splice(fromIndex, 1);
    nextHeaders.splice(toIndex, 0, moved);
    const nextRows = rows.map((r) => {
      const cells = [...r.cells];
      const [movedCell] = cells.splice(fromIndex, 1);
      cells.splice(toIndex, 0, movedCell);
      return { ...r, cells };
    });
    set({ headers: normalizeColumnGroups(nextHeaders, [moved?.id]), rows: nextRows });
    persist(get);
  },

  // Returnerar true när namnet skrevs. (Returvärdet fanns för namnLÅSET, som
  // togs bort 2026-08-25 i lager 3 — det behålls så anropare inte behöver
  // ändras, och för att en framtida vakt ska ha en väg att säga nej.)
  //
  // HISTORIK: fram till lager 2 var kategorikolumners namn LÅSTA. Skälet var
  // att `categoryDescriptions`/`categoryImages` nycklades på `${namn}::${värde}`
  // — en omdöpning här orphanade metadatan tyst OCH fick varje namn-baserad
  // detektering nedströms att tappa kolumnen, så kategorifiltret slutade
  // filtrera. Låset var alltså ett plåster på att identiteten satt i namnet.
  //
  // Nu sitter identiteten i ROLLEN: rolltaggade kolumners metadata nycklas på
  // `@${roll}::${värde}` och överlever varje omdöpning utan migrering, och
  // detekteringen går via lib/categoryColumns (roll → typ → namn). Därmed finns
  // inget kvar att skydda, och kolumnnamn får äntligen vara fria — "Rum",
  // "Serie", "Familj". För kolumner UTAN roll är nyckeln fortfarande
  // namn-baserad, så DÄR migreras metadatan här i stället.
  updateHeader(colIndex, name) {
    const { headers, categoryDescriptions, categoryImages } = get();
    const target = headers[colIndex];
    if (!target) return false;
    const nextHeaders = headers.map((h, i) => (i === colIndex ? { ...h, name } : h));
    const patch = { headers: nextHeaders };
    // Legacy (rollös) kolumn → nyckeln bär namnet, så den måste följa med.
    // Rolltaggad kolumn → nyckeln rörs inte alls, det är hela poängen.
    if (!isCategoryRole(target.role) && target.name && name && target.name !== name) {
      const d = rekeyPrefix(categoryDescriptions, target.name, name);
      const i = rekeyPrefix(categoryImages, target.name, name);
      if (d.changed) patch.categoryDescriptions = d.map;
      if (i.changed) patch.categoryImages = i.map;
    }
    set(patch);
    persist(get);
    return true;
  },

  updateHeaderType(colIndex, type, meta) {
    const nextHeaders = get().headers.map((h, i) => {
      if (i !== colIndex) return h;
      // Keep everything that isn't about the type (hidden, color, groupOf,
      // variantOf, lang, textDisplay …) and drop only the format meta the new
      // type can't use. The role always goes: the menu's "Category" and
      // "Accessory" are text + role, so picking any type here clears it.
      const next = { ...h, type };
      delete next.role;
      delete next.categoryLevel;
      for (const key of TYPE_META_KEYS) {
        if (!(TYPE_META[type] || []).includes(key)) delete next[key];
      }
      if (meta?.imageRole) next.imageRole = meta.imageRole;
      if (meta?.categoryLevel) next.categoryLevel = meta.categoryLevel;
      if (type === 'price') next.currency = meta?.currency || h.currency || 'kr';
      if ((type === 'number' || type === 'price') && meta?.decimals != null) next.decimals = meta.decimals;
      if (type === 'date') next.dateFormat = meta?.dateFormat || h.dateFormat || 'YYYY-MM-DD';
      return next;
    });
    set({ headers: nextHeaders });
    persist(get);
  },

  // P1c.1 category-columns-as-roles: tag a text column with a category-level
  // role ('category-1' | 'category-2' | …). Passing role = null clears the
  // tag. A given role only lives on one column at a time, so if you tag a
  // new column with a role already used elsewhere we clear the prior owner
  // — keeps the auto-derived Categories table unambiguous.
  setHeaderRole(colIndex, role) {
    const { headers, categoryDescriptions, categoryImages } = get();
    const target = headers[colIndex];
    const oldName = target?.name;
    // A category column's name is locked to its canonical level name, so
    // tagging/re-levelling a column also renames it. The collection column is
    // likewise name-locked so it's self-describing. An accessory column keeps
    // the user's own header (e.g. "Tillbehör till") — detection is role-based,
    // so the canonical name is only used when the column has no name yet.
    // Lager 3: en kategorikolumns namn är INTE längre låst till nivånamnet.
    // Har kolumnen redan ett namn användaren valt behålls det — identiteten
    // sitter i rollen, inte i strängen. Kanoniskt nivånamn används bara som
    // fyllnad för en namnlös kolumn. Samma mönster som accessory-rollen nedan
    // redan följde; nu är de tre konsekventa.
    const newName = role && isCategoryRole(role)
      ? (oldName && oldName.trim() ? oldName : categoryColumnName(levelOfRole(role)))
      : role && isCollectionRole(role)
        ? COLLECTION_COLUMN_NAME
        : role && isAccessoryRole(role)
          ? (oldName && oldName.trim() ? oldName : ACCESSORY_COLUMN_NAME)
          : oldName;
    const nextHeaders = headers.map((h, i) => {
      if (i === colIndex) {
        const next = { ...h, name: newName };
        if (role) next.role = role;
        else delete next.role;
        return next;
      }
      if (role && h.role === role) {
        const next = { ...h };
        delete next.role;
        return next;
      }
      return h;
    });
    const patch = { headers: nextHeaders };
    // Metadata-nycklarna byter FORM när rollen sätts eller tas bort:
    //   tagga   → `${namn}::v`      blir `@${roll}::v`   (namn slutar spela roll)
    //   avtagga → `@${gammalRoll}::v` blir `${namn}::v`  (namnet tar över igen)
    // Utan detta hade en av- eller påtaggning orphanat allt som redan fanns.
    const wasRole = target?.role;
    let descs = categoryDescriptions;
    let imgs = categoryImages;
    let touched = false;
    const rekeyBoth = (from, to) => {
      const d = rekeyPrefix(descs, from, to);
      const i = rekeyPrefix(imgs, from, to);
      descs = d.map; imgs = i.map;
      touched = touched || d.changed || i.changed;
    };
    if (isCategoryRole(role) && !isCategoryRole(wasRole) && oldName) {
      rekeyBoth(oldName, `${ROLE_KEY_PREFIX}${role}`);
    } else if (isCategoryRole(wasRole) && !isCategoryRole(role)) {
      rekeyBoth(`${ROLE_KEY_PREFIX}${wasRole}`, newName || oldName || '');
    } else if (isCategoryRole(role) && isCategoryRole(wasRole) && role !== wasRole) {
      // Nivåbyte (category-1 → category-2): rollen ÄR nyckeln, så den följer med.
      rekeyBoth(`${ROLE_KEY_PREFIX}${wasRole}`, `${ROLE_KEY_PREFIX}${role}`);
    } else if (newName && oldName && newName !== oldName && !isCategoryRole(role)) {
      // Rollös omdöpning via den här vägen (t.ex. collection-namnlåset).
      rekeyBoth(oldName, newName);
    }
    if (touched) {
      patch.categoryDescriptions = descs;
      patch.categoryImages = imgs;
    }
    set(patch);
    persist(get);
  },

  updateCategoryImage(key, value) {
    const next = { ...get().categoryImages, [key]: value };
    set({ categoryImages: next });
    persist(get);
  },

  updateCategoryDescription(key, value) {
    const next = { ...get().categoryDescriptions, [key]: value };
    set({ categoryDescriptions: next });
    // P1d.2.1 — clear any catalog-only override for this category value so a
    // user editing the shared description in the drawer doesn't leave a stale
    // catalog-scope override lurking. Cleared for both role-eids since catKey
    // alone doesn't carry role info; setTextOverride is a no-op if no entry.
    const m = /^[^:]+::(.+)$/.exec(key);
    if (m) {
      const value = m[1];
      const setTextOverride = useCatalogPageStore.getState().setTextOverride;
      if (setTextOverride) {
        setTextOverride(categoryElementId('cat', value), 'sectionTitle', null);
        setTextOverride(categoryElementId('sub', value), 'sectionTitle', null);
      }
    }
    persist(get);
  },

  // P1d.2.1 — bulk-rename a category value across every row of the
  // role-tagged column, AND migrate the matching categoryDescriptions /
  // categoryImages entries so the per-category metadata keeps tracking the
  // renamed value. No-op if newValue is empty or equal to oldValue.
  // 🔑 RETURNERAR EN ORSAK, INTE EN BOOLEAN (kortet `cat-rename-uncategorized-noop`).
  //
  // Fram till 2026-09-03 hade den två tysta `return`: ett tomt/oförändrat namn,
  // och — den som faktiskt bet — `colIdx < 0` när anroparen skickade ett
  // kolumnnamn som inte fanns. Inspektorn kunde alltså se ut att spara medan
  // ingenting skrevs, och användaren fick veta det först genom att rubriken i
  // katalogen inte ändrades. Samma defektklass som varje annan bortkopplad
  // kontroll: bygg grenen ELLER säg ifrån synligt, aldrig tyst.
  //
  // `oldValue: ''` är giltigt och betyder "raderna som saknar kategori" —
  // det är så tomrummet får ett namn.
  //
  // @returns {{ok: boolean, reason?: string, renamed?: number}}
  renameCategoryValue(headerName, oldValue, newValue) {
    const v = (newValue ?? '').toString().trim();
    if (!v) return { ok: false, reason: 'empty-name' };
    if (v === oldValue) return { ok: false, reason: 'unchanged' };
    const { headers, rows, categoryDescriptions, categoryImages } = get();
    const colIdx = (headers || []).findIndex((h) => h.name === headerName);
    if (colIdx < 0) return { ok: false, reason: 'column-not-found' };
    let renamed = 0;
    const nextRows = (rows || []).map((row) => {
      if (row._groupHeader) return row;
      if (((row.cells[colIdx] ?? '').toString().trim()) !== oldValue) return row;
      const cells = [...row.cells];
      cells[colIdx] = v;
      renamed += 1;
      return { ...row, cells };
    });
    // Nyckeln följer kolumnens identitet (roll när den finns), inte dess namn.
    const oldKey = categoryMetaKey(headers[colIdx], oldValue);
    const newKey = categoryMetaKey(headers[colIdx], v);
    const nextDescs = { ...categoryDescriptions };
    if (nextDescs[oldKey] !== undefined) {
      nextDescs[newKey] = nextDescs[oldKey];
      delete nextDescs[oldKey];
    }
    const nextImgs = { ...categoryImages };
    if (nextImgs[oldKey] !== undefined) {
      nextImgs[newKey] = nextImgs[oldKey];
      delete nextImgs[oldKey];
    }
    set({ rows: nextRows, categoryDescriptions: nextDescs, categoryImages: nextImgs });
    persist(get);
    return { ok: true, renamed };
  },

  // --- Multi-Collection Fas 1 — per-collection metadata (keyed by name) ---

  updateCollectionImage(name, value) {
    const next = { ...get().collectionImages, [name]: value };
    set({ collectionImages: next });
    persist(get);
  },

  updateCollectionDescription(name, value) {
    const next = { ...get().collectionDescriptions, [name]: value };
    set({ collectionDescriptions: next });
    persist(get);
  },

  // Rename a collection across the collection column AND migrate its metadata.
  // Token-aware: cells are comma lists (multi-membership), so only the matching
  // token is replaced; de-dupes if the new name already coexists in a cell.
  renameCollectionValue(oldValue, newValue) {
    const v = (newValue ?? '').toString().trim();
    if (!v || v === oldValue) return;
    const { headers, rows, collectionDescriptions, collectionImages } = get();
    const colIdx = collectionColumnIndex(headers);
    if (colIdx < 0) return;
    const nextRows = (rows || []).map((row) => {
      if (row._groupHeader) return row;
      const names = parseCollections(row.cells[colIdx]);
      if (!names.includes(oldValue)) return row;
      const out = [];
      const seen = new Set();
      for (const n of names.map((x) => (x === oldValue ? v : x))) {
        if (!seen.has(n)) { seen.add(n); out.push(n); }
      }
      const cells = [...row.cells];
      cells[colIdx] = out.join(', ');
      return { ...row, cells };
    });
    const nextDescs = { ...collectionDescriptions };
    if (nextDescs[oldValue] !== undefined) {
      if (nextDescs[v] === undefined) nextDescs[v] = nextDescs[oldValue];
      delete nextDescs[oldValue];
    }
    const nextImgs = { ...collectionImages };
    if (nextImgs[oldValue] !== undefined) {
      if (nextImgs[v] === undefined) nextImgs[v] = nextImgs[oldValue];
      delete nextImgs[oldValue];
    }
    set({ rows: nextRows, collectionDescriptions: nextDescs, collectionImages: nextImgs });
    persist(get);
  },

  // Instantiate a demo seed's table into a MEMBER's own workspace (the
  // "start from an example" empty-state door). Distinct from importData on
  // purpose: it must NOT fire the DATA_IMPORTED activation event — loading a
  // sample isn't the user bringing their own data, so counting it would
  // pollute the activation funnel. Persists like any real edit.
  loadSeedTable(tableSeed) {
    if (!tableSeed) return;
    set({ ...tableSeed });
    persist(get);
  },

  importData(headers, rows) {
    set({ headers, rows });
    persist(get);
    // Activation funnel: the single deterministic chokepoint for "data entered
    // the catalog" (CSV, generate, folder ingest, PDF confirm, manual). Guest
    // demo seeds hydrate via setState, not importData, so this never counts a
    // demo view as activation.
    trackActivation(ACTIVATION.DATA_IMPORTED, { rows: rows?.length || 0, columns: headers?.length || 0 });
    // A guest who brings their OWN products has something worth keeping. Mark
    // it so signing up adopts the sandbox instead of dropping them into an
    // empty table (guest-claim-on-signup). Demo seeds hydrate via setState,
    // never through here, so a pristine sample is never marked.
    try {
      usePlgStore.getState().markMilestone('firstImportAt');
      if (useWorkspaceStore.getState().isGuest) {
        markGuestWork('import', { rows: rows?.length || 0 });
      }
    } catch { /* never break an import over bookkeeping */ }
  },

  // "Lägg till" vid en inläsning i en tabell som redan har produkter.
  //
  // Före 2026-11-16 lade den VARJE inkommande rad som ny rad, så samma butik
  // inläst två gånger gav varje produkt två gånger (kort
  // `tbl-reimport-shows-the-difference`). Nu matchas raderna på artikelnummer
  // (annars unikt produktnamn): en känd produkt UPPDATERAS i de kolumner filen
  // har, en okänd läggs till sist, och hennes egna kolumner rörs aldrig.
  // Går inget att matcha (en annan butik) är det samma "lägg till allt" som förut.
  // Förvalet tar aldrig bort något. Returnerar { added, updated, columnsAdded }.
  appendRows(incomingHeaders, incomingRows) {
    return get().mergeImport(incomingHeaders, incomingRows, null);
  },

  // Samma sammanslagning med ett uttryckligt val ur granskningsrutan
  // (`ReimportReview`). `selection` = { newRows, changedRowIds:Set, newColumns,
  // removeMissing } eller null för förvalet. Skillnaden räknas om här mot
  // tabellen som den är NU (rad-id:n är stabila, så valet håller). Ett
  // persist = ett ångra-steg för hela inläsningen.
  mergeImport(incomingHeaders, incomingRows, selection) {
    const { headers, rows } = get();
    if (!Array.isArray(incomingHeaders) || !Array.isArray(incomingRows) || !incomingRows.length) {
      return { added: 0, updated: 0, removed: 0, columnsAdded: 0 };
    }
    if (!headers.length) { get().importData(incomingHeaders, incomingRows); return { added: incomingRows.length, updated: 0, removed: 0, columnsAdded: incomingHeaders.length }; }
    const existing = { headers, rows };
    const incoming = { headers: incomingHeaders, rows: incomingRows };
    const diff = diffImport(existing, incoming);
    const out = applyDiff(existing, incoming, diff, selection || defaultSelection(diff), genId);
    set({ headers: out.headers, rows: out.rows });
    persist(get);
    return { added: out.added, updated: out.updated, removed: out.removed, columnsAdded: out.columnsAdded };
  },

  // Additive column merge — brand-ingest "add as new columns" path. Joins the
  // NEW columns of a dropped sheet onto the EXISTING rows, matched by a key
  // column (SKU if present on both sides, else the first column). Never wipes:
  // existing headers/rows are preserved, only new columns are appended and
  // filled per matched row. Unmatched incoming rows are ignored (this is
  // "enrich my table", not "replace it"). Name-collision columns are skipped.
  // Returns { added, matched, skipped } for an honest receipt.
  mergeColumns(incomingHeaders, incomingRows, opts = {}) {
    const { headers, rows } = get();
    if (!Array.isArray(incomingHeaders) || !incomingHeaders.length || !Array.isArray(incomingRows)) {
      return { added: 0, matched: 0, skipped: 0 };
    }
    const norm = (v) => String(v ?? '').trim().toLowerCase();
    const keyOf = (hs) => {
      const i = (hs || []).findIndex((h) => h?.name && SKU_PATTERNS.test(h.name));
      return i >= 0 ? i : 0;
    };
    const exKey = opts.keyName
      ? Math.max(0, headers.findIndex((h) => norm(h?.name) === norm(opts.keyName)))
      : keyOf(headers);
    const inKey = keyOf(incomingHeaders);
    const existingNames = new Set(headers.map((h) => norm(h?.name)));
    // Columns to add: everything except the incoming key col and any name-dup.
    const addCols = incomingHeaders
      .map((h, i) => ({ h, i }))
      .filter(({ h, i }) => i !== inKey && !!norm(h?.name) && !existingNames.has(norm(h?.name)));
    const skipped = incomingHeaders.length - addCols.length;
    if (!addCols.length) return { added: 0, matched: 0, skipped };
    const inByKey = new Map();
    incomingRows.forEach((r) => { const k = norm(r.cells?.[inKey]); if (k && !inByKey.has(k)) inByKey.set(k, r); });
    const newHeaders = [...headers];
    addCols.forEach(({ h }) => {
      const { role: _role, variantOf: _variantOf, groupOf: _groupOf, id: _id, ...rest } = h || {};
      newHeaders.push({ ...rest, id: genId(), name: rest.name || `Column ${newHeaders.length + 1}`, type: rest.type || 'text' });
    });
    let matched = 0;
    const seen = new Set();
    const newRows = rows.map((r) => {
      const k = norm(r.cells?.[exKey]);
      const inRow = k ? inByKey.get(k) : null;
      if (inRow && !seen.has(k)) { matched += 1; seen.add(k); }
      const extra = addCols.map(({ i }) => (inRow ? String(inRow.cells?.[i] ?? '') : ''));
      return { ...r, cells: [...r.cells, ...extra] };
    });
    set({ headers: newHeaders, rows: newRows });
    persist(get);
    return { added: addCols.length, matched, skipped };
  },
})));

useTableStore.subscribe((state, prev) => {
  if (applyingHistory || !dataChanged(state, prev)) return;
  if (preAction) return;
  preAction = dataOf(prev);
  // Kom ingen persist i samma tur var det inte en redigering utan ett byte av
  // tabell (seed, varumärke): töm historiken i stället för att bokföra.
  queueMicrotask(() => {
    if (preAction) { preAction = null; history.past = []; history.future = []; }
  });
});

/** Finns det något att ångra/göra om? (för knappar och tester) */
export const tableHistoryState = () => ({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 });

export default useTableStore;
