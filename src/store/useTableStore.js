import { create } from 'zustand';
import { defaultHeaders, defaultRows } from '../data/sampleData';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';
import useCatalogPageStore from './useCatalogPageStore';
import { categoryElementId } from '../lib/catalogOverrides';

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

function persist(get) {
  const { headers, rows, categoryImages, categoryDescriptions } = get();
  const data = { headers, rows, categoryImages, categoryDescriptions };
  const key = wsKey(BASE_KEYS.table);
  localStorage.setItem(key, JSON.stringify(data));
  saveStore(key, data);
}

let nextId = Date.now();
function genId() {
  return `col_${nextId++}`;
}

const stored = loadFromStorage();

const useTableStore = create((set, get) => ({
  headers: stored?.headers ?? defaultHeaders,
  rows: stored?.rows ?? defaultRows,
  categoryImages: stored?.categoryImages ?? {},
  categoryDescriptions: stored?.categoryDescriptions ?? {},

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
    const next = get().rows.map((r) => {
      if (r.id !== rowId) return r;
      const cells = [...r.cells];
      cells[colIndex] = value;
      return { ...r, cells };
    });
    set({ rows: next });
    persist(get);
  },

  addColumn() {
    const { headers, rows } = get();
    const newHeader = { id: genId(), name: `Column ${headers.length + 1}`, type: 'text' };
    const nextHeaders = [...headers, newHeader];
    const nextRows = rows.map((r) => ({ ...r, cells: [...r.cells, ''] }));
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  // P1c.A — atomic helper: text column pre-tagged with a category-level
  // role ('category-1' | 'category-2'). Uses the conventional column name
  // ("Category" / "Subcategory") so users don't have to rename it after.
  // Also clears the role from any existing column that holds it, since a
  // role only lives on one column at a time (mirrors setHeaderRole's rule).
  addCategoryColumn(role) {
    const ROLE_DEFAULT_NAME = {
      'category-1': 'Category',
      'category-2': 'Subcategory',
    };
    const name = ROLE_DEFAULT_NAME[role] || `Column ${get().headers.length + 1}`;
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

  addTypedColumn(name, type, imageType, imageRole) {
    const { headers, rows } = get();
    const newHeader = { id: genId(), name, type, ...(imageType ? { imageType } : {}), ...(imageRole ? { imageRole } : {}) };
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
    set({ headers: nextHeaders, rows: nextRows });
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
    set({ headers: nextHeaders, rows: nextRows });
    persist(get);
  },

  updateHeader(colIndex, name) {
    const nextHeaders = get().headers.map((h, i) =>
      i === colIndex ? { ...h, name } : h
    );
    set({ headers: nextHeaders });
    persist(get);
  },

  updateHeaderType(colIndex, type, meta) {
    const nextHeaders = get().headers.map((h, i) => {
      if (i !== colIndex) return h;
      // Drop stale meta when switching type.
      const next = { id: h.id, name: h.name, type };
      if (meta?.imageRole) next.imageRole = meta.imageRole;
      if (meta?.categoryLevel) next.categoryLevel = meta.categoryLevel;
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
    const nextHeaders = get().headers.map((h, i) => {
      if (i === colIndex) {
        const next = { ...h };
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
    set({ headers: nextHeaders });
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
  renameCategoryValue(headerName, oldValue, newValue) {
    const v = (newValue ?? '').toString().trim();
    if (!v || v === oldValue) return;
    const { headers, rows, categoryDescriptions, categoryImages } = get();
    const colIdx = (headers || []).findIndex((h) => h.name === headerName);
    if (colIdx < 0) return;
    const nextRows = (rows || []).map((row) => {
      if (row._groupHeader) return row;
      if (((row.cells[colIdx] ?? '').toString().trim()) !== oldValue) return row;
      const cells = [...row.cells];
      cells[colIdx] = v;
      return { ...row, cells };
    });
    const oldKey = `${headerName}::${oldValue}`;
    const newKey = `${headerName}::${v}`;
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
  },

  importData(headers, rows) {
    set({ headers, rows });
    persist(get);
  },
}));

export default useTableStore;
