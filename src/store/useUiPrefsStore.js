import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.uiPrefs));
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
  const key = wsKey(BASE_KEYS.uiPrefs);
  localStorage.setItem(key, JSON.stringify(data));
  saveStore(key, data);
}

const stored = loadFromStorage();

const useUiPrefsStore = create((set, get) => ({
  // Table preferences
  tableCompact: stored?.tableCompact ?? false,
  tableViewMode: stored?.tableViewMode ?? 'table', // 'table' | 'form'
  // Edit lock: ON = cells are read-only until explicitly opened for editing
  // (pencil / Edit row). OFF (default) = Sheets-style direct typing in cells.
  tableEditLock: stored?.tableEditLock ?? false,
  // Kolumnbredder per kolumn-ID (kort tbl-select-no-layout-shift): fasta,
  // så att en panel, ett skrivfält eller en bredare granne aldrig flyttar
  // någon annan kolumn. Följer kolumnen när den flyttas och överlever omladdning.
  tableColumnWidths: stored?.tableColumnWidths ?? {},

  // Catalog preferences
  catalogSelectedColumns: stored?.catalogSelectedColumns ?? null, // null = auto-detect, or array of indices
  // Senast kända VISNINGSORDNING över alla kolumner, valda som dolda. Urvalet
  // ovan är bara "vilka" och kan därför aldrig minnas VAR ett dolt fält stod —
  // därav kortet `cowork-hidden-field-loses-position` (dölj plats 4, bocka i
  // igen, hamna näst sist). Regeln bor i src/lib/columnOrderMemory.js.
  catalogColumnOrderMemory: stored?.catalogColumnOrderMemory ?? null,
  catalogLayout: stored?.catalogLayout ?? 'table', // 'table' | 'cards' | 'grid' | 'editorial'
  catalogCardsPerRow: stored?.catalogCardsPerRow ?? 3,
  catalogProductImageType: stored?.catalogProductImageType !== undefined ? stored.catalogProductImageType : null, // null = auto-detect, [] = user cleared
  catalogCategoryImageType: stored?.catalogCategoryImageType !== undefined ? stored.catalogCategoryImageType : null,

  // App-wide theme skin
  appThemeId: stored?.appThemeId ?? '', // '' = default, template id, '__custom__' = current custom, or custom_xxx saved
  customThemeStyles: stored?.customThemeStyles ?? null, // last edited custom styles
  savedCustomThemes: stored?.savedCustomThemes ?? [], // [{ id, name, styles }]
  // Light/dark mode for the Direction-B app shell. 'system' follows the OS
  // prefers-color-scheme setting (and tracks it live); 'dark'/'light' are
  // explicit user overrides set via the toggle.
  appColorMode: stored?.appColorMode ?? 'system', // 'system' | 'dark' | 'light'

  // Redigerarens paneler — bredd OCH hopfällt läge, i EN nyckel.
  //
  // Mätt 2026-08-27: ingenting av det här sparades. `useResizable` höll bredden
  // i lokal useState och Inspektorns `drawer` i en useState i CatalogPage, så
  // varje omladdning satte tillbaka 256/280 px och fällde ut det man fällt ihop.
  // En nyckel i stället för fyra, eftersom de alltid läses och skrivs ihop —
  // fyra lösa nycklar hade blivit fyra ställen att glömma.
  // pageRail = SIDOR-listen längst till vänster. Den fick samma kant som de två
  // andra 2026-08-27 (Calle: "kan vi ordna en exakt lika dan där?") — utan den
  // var den enda panelen i editorn som varken gick att bredda eller dölja.
  editorPanels: {
    sidebarWidth: 256, sidebarOpen: true,
    inspectorWidth: 280, inspectorOpen: null,
    pageRailWidth: 92, pageRailOpen: true,
    ...(stored?.editorPanels || {}),
  },

  // Image library preferences
  imageViewMode: stored?.imageViewMode ?? 'folders', // inom Mappar: 'folders' (kort) | 'table' (lista)
  // Bilder-sidans läge (kort `lib-products-view`): 'products' | 'folders' | 'coverage'.
  // En NY nyckel med avsikt: `imageViewMode` var sparad som 'folders' hos alla
  // (hela prefs-objektet persisteras), så en ny default där hade aldrig syntes.
  imagesView: stored?.imagesView ?? 'products',
  imagesOnlyMissing: stored?.imagesOnlyMissing ?? false,
  imageFilter: { search: '', role: '', view: 'active', ...(stored?.imageFilter || {}) }, // view: 'active' | 'trash'

  // Inspektorns hopfällda sektioner som användaren fällt UPP (kort
  // `insp-text-body-declutter`): öppet läge minns över omladdning, annars hade
  // den som ofta använder "Kortets texter" fått öppna den varje gång.
  inspectorOpenSections: stored?.inspectorOpenSections ?? {},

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
