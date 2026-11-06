import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

// Custom-studions minne (kort custom-into-catalog). Två saker per varumärke:
//  - byOrigin[rowId]: senaste receptet för en ursprungsprodukt. Zonerna är
//    engångsjobbet per skofoto, så nästa klubb på samma sko börjar med dem.
//  - editions[rowId]: receptet bakom en sparad custom edition (den nya raden),
//    så den kan öppnas igen och ändras.
// Samma kontrakt som useReviewStore: localStorage + saveStore (no-op för gäst).

function load() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.customEditions));
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') return { byOrigin: parsed.byOrigin || {}, editions: parsed.editions || {} };
  } catch { /* ignore */ }
  return { byOrigin: {}, editions: {} };
}

function persist(get) {
  const { byOrigin, editions } = get();
  const data = { byOrigin, editions };
  const key = wsKey(BASE_KEYS.customEditions);
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* full: cloud still gets it */ }
  saveStore(key, data);
}

// The photo is never stored here: it comes from the row (cell URL or library),
// so a recipe stays small and follows a re-shot photo of the same product.
const strip = (recipe) => {
  if (!recipe) return null;
  const { photo, ...rest } = recipe; // eslint-disable-line no-unused-vars
  return structuredClone(rest);
};

const useCustomStore = create((set, get) => ({
  ...load(),

  rememberForOrigin(originRowId, recipe) {
    if (!originRowId) return;
    set({ byOrigin: { ...get().byOrigin, [originRowId]: { recipe: strip(recipe), at: Date.now() } } });
    persist(get);
  },

  saveEdition(rowId, { originRowId, customerName, recipe }) {
    set({ editions: { ...get().editions, [rowId]: { originRowId, customerName, recipe: strip(recipe), at: Date.now() } } });
    persist(get);
  },

  reload() { set(load()); },
}));

export default useCustomStore;
