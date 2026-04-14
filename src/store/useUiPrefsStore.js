import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';

const STORAGE_KEY = 'produlog-ui-prefs';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore parse errors
  }
  return null;
}

function persist(get) {
  const state = get();
  const data = {};
  for (const [k, v] of Object.entries(state)) {
    if (typeof v !== 'function') data[k] = v;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  saveStore(STORAGE_KEY, data);
}

const stored = loadFromStorage();

const useUiPrefsStore = create((set, get) => ({
  // Table preferences
  tableCompact: stored?.tableCompact ?? false,
  tableViewMode: stored?.tableViewMode ?? 'table', // 'table' | 'form'

  // Catalog preferences
  catalogSelectedColumns: stored?.catalogSelectedColumns ?? null, // null = auto-detect, or array of indices
  catalogLayout: stored?.catalogLayout ?? 'table', // 'table' | 'cards' | 'grid' | 'editorial'
  catalogCardsPerRow: stored?.catalogCardsPerRow ?? 3,
  catalogProductImageType: stored?.catalogProductImageType !== undefined ? stored.catalogProductImageType : null, // null = auto-detect, [] = user cleared
  catalogCategoryImageType: stored?.catalogCategoryImageType !== undefined ? stored.catalogCategoryImageType : null,

  // App-wide theme skin
  appThemeId: stored?.appThemeId ?? '', // '' = default, template id, '__custom__' = current custom, or custom_xxx saved
  customThemeStyles: stored?.customThemeStyles ?? null, // last edited custom styles
  savedCustomThemes: stored?.savedCustomThemes ?? [], // [{ id, name, styles }]

  // Image library preferences
  imageViewMode: stored?.imageViewMode ?? 'folders', // 'folders' | 'table'
  imageFilter: stored?.imageFilter ?? { search: '', role: '' },

  // Actions
  setPref(key, value) {
    set({ [key]: value });
    persist(get);
  },

  setPrefs(partial) {
    set(partial);
    persist(get);
  },
}));

export default useUiPrefsStore;
