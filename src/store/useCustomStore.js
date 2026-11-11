import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

// Custom-studions minne (kort custom-into-catalog). Två saker per varumärke:
//  - byOrigin[rowId]: senaste receptet för en ursprungsprodukt. Zonerna är
//    engångsjobbet per skofoto, så nästa klubb på samma sko börjar med dem.
//  - editions[rowId]: receptet bakom en sparad custom edition (den nya raden),
//    så den kan öppnas igen och ändras.
//  - drafts[id]: varje pågående design (kort custom-many-designs-per-product),
//    flera per produkt; `editionRowId` = raden den sparats som.
// Samma kontrakt som useReviewStore: localStorage + saveStore (no-op för gäst).

function load() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.customEditions));
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') return { byOrigin: parsed.byOrigin || {}, editions: parsed.editions || {}, drafts: parsed.drafts || {} };
  } catch { /* ignore */ }
  return { byOrigin: {}, editions: {}, drafts: {} };
}

function persist(get) {
  const { byOrigin, editions, drafts } = get();
  const data = { byOrigin, editions, drafts };
  const key = wsKey(BASE_KEYS.customEditions);
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* full: cloud still gets it */ }
  saveStore(key, data);
}

// The photo is never stored here: it comes from the row (cell URL or library),
// so a recipe stays small and follows a re-shot photo of the same product.
// A photo read from a shop page has no row: its address is kept (`photoUrl`),
// so the design can be opened again on it.
const strip = (recipe) => {
  if (!recipe) return null;
  const { photo, ...rest } = recipe;
  const out = structuredClone(rest);
  if (!recipe.origin?.rowId && /^https?:\/\//i.test(photo || '')) out.photoUrl = photo;
  return out;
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

  /** Write (merge) one design. The recipe is stripped of its photo like the others. */
  saveDraft(id, { recipe, ...meta }) {
    if (!id) return;
    const prev = get().drafts[id] || { id };
    const next = { ...prev, ...meta, id, at: Date.now() };
    if (recipe !== undefined) next.recipe = strip(recipe);
    set({ drafts: { ...get().drafts, [id]: next } });
    persist(get);
  },

  removeDraft(id) {
    if (!get().drafts[id]) return;
    const { [id]: _gone, ...rest } = get().drafts;  
    set({ drafts: rest });
    persist(get);
  },

  reload() { set(load()); },
}));

export default useCustomStore;
