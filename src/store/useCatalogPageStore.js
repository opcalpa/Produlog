import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { catalogKey } from '../lib/workspaceKey';
import { defaultCoverFields } from '../lib/coverObjects';
// Nolltillståndet bor i en REN modul (src/data/catalogDefaults.js) så att
// server-vägen (planToSnapshot → MCP/Shopify) kan komponera samma katalog utan
// att dra in den här storen — och därmed utan cloudStorage/supabase. EN
// definition, två konsumenter, noll kopior.
import { defaultDocumentStyles, defaultSpecialPages, defaultPageOrder } from '../data/catalogDefaults';
import { takeUndoSnapshot, performUndo, performRedo } from '../lib/undoBus';
import { isRowAnchorPageId, makeRowAnchorPage, rowIdFromAnchorPageId } from '../lib/rowAnchorPages';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(catalogKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.specialPages && parsed.pageOrder) return parsed;
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

function persist(get) {
  const { specialPages, pageOrder, _nextId, overrides, guestSeedId, templateTrial } = get();
  // Prova-läget (kort template-journey-preview-revert): katalogen VISAR mallen
  // hon provar, men det som sparas är hennes fastställda stil tills hon trycker
  // Använd. En linje här i stället för 47 läsare som skulle behöva veta om
  // provandet.
  const documentStyles = templateTrial ? templateTrial.savedDs : get().documentStyles;
  const data = { specialPages, pageOrder, _nextId, documentStyles, overrides, guestSeedId };
  const key = catalogKey();
  localStorage.setItem(key, JSON.stringify(data));
  saveStore(key, data);
}

const stored = loadFromStorage();

// Migrate: add missing special pages for existing stored data
for (const key of ['page_back', 'page_brand', 'page_season']) {
  if (stored?.specialPages && !stored.specialPages[key]) {
    stored.specialPages[key] = defaultSpecialPages()[key];
  }
}
// Migrate: the Front AND Back pages now render as ONE structured cover and
// company/social items are show-flags, not free elements. Convert any legacy
// `_source` free elements into flags, then drop them so they can't double-render.
// Also backfill coverFields on older stored covers that predate the flag system.
for (const pid of ['page_front', 'page_back']) {
  const fp = stored?.specialPages?.[pid];
  if (!fp) continue;
  if (!fp.coverFields) fp.coverFields = defaultCoverFields();
  if (Array.isArray(fp.elements) && fp.elements.some((el) => el._source)) {
    for (const el of fp.elements) {
      if (el._source && !el.hidden && fp.coverFields[el._source] !== undefined) {
        fp.coverFields[el._source] = true;
      }
    }
    // Drop ALL legacy `_source` elements (incl. the old back CTA placeholders,
    // whose copy now lives in backHeading/backMessage).
    fp.elements = fp.elements.filter((el) => !el._source);
  }
}
if (stored?.pageOrder) {
  const dataIdx = stored.pageOrder.findIndex((e) => e.id === '__data_pages__');
  if (!stored.pageOrder.some((e) => e.id === 'page_back')) {
    stored.pageOrder.push({ id: 'page_back', type: 'special' });
  }
  if (!stored.pageOrder.some((e) => e.id === 'page_brand')) {
    const insertAt = dataIdx >= 0 ? dataIdx : stored.pageOrder.length;
    stored.pageOrder.splice(insertAt, 0, { id: 'page_brand', type: 'special' });
  }
  if (!stored.pageOrder.some((e) => e.id === 'page_season')) {
    const brandIdx = stored.pageOrder.findIndex((e) => e.id === 'page_brand');
    const insertAt = brandIdx >= 0 ? brandIdx + 1 : (dataIdx >= 0 ? dataIdx : stored.pageOrder.length);
    stored.pageOrder.splice(insertAt, 0, { id: 'page_season', type: 'special' });
  }
}

// 🔑 TOMT ÄR INTE ETT GILTIGT SPARAT LÄGE — det är ett trasigt.
//
// `??` faller bara på null/undefined, så ett sparat `pageOrder: []` vann över
// defaulterna och gav en katalog som renderar INGENTING: inga produktsidor hur
// många produkter tabellen än har, och ingen framsida att tända. Det skrevs av
// `seedEmptyWorkspace` vid varje nytt varumärke fram till 2026-09-01 (mätt på
// Calles nystartade varumärke; han misstänkte URL-importen, men den hade fyllt
// tabellen korrekt — katalogen hade ingen sidordning att rendera in i).
//
// Seeden är lagad, men de varumärken som redan hann skapas bär kvar den tomma
// formen på disk. Reparationen måste därför ske HÄR, vid inläsning, annars är
// enda vägen ut att radera varumärket och börja om.
//
// En tom sidordning är aldrig något användaren kan ha valt: hon kan släcka
// sidor, men de ligger kvar i ordningen. Att tolka tomt som "aldrig satt" är
// alltså inte en gissning — det är den enda läsning som finns.
const repairedPageOrder = Array.isArray(stored?.pageOrder) && stored.pageOrder.length
  ? stored.pageOrder
  : [...defaultPageOrder()];
const repairedSpecialPages = stored?.specialPages && Object.keys(stored.specialPages).length
  ? stored.specialPages
  : { ...defaultSpecialPages() };

const useCatalogPageStore = create((set, get) => ({
  // Ångra/gör om i katalogen (kort ux-rond-2026-12-07-smaskav): samma sparning som varje
  // annan ändring, alltså även till molnet. Förut skrev ångra bara lokalt, och utan
  // guestSeedId, så en ångrad katalog kom tillbaka efter nästa inloggning.
  restoreFromUndo(state) {
    if (!state) return;
    set(state);
    persist(get);
  },
  specialPages: repairedSpecialPages,
  pageOrder: repairedPageOrder,
  _nextId: stored?._nextId ?? 1,
  documentStyles: { ...defaultDocumentStyles, ...stored?.documentStyles },

  // Phase 4 — per-element style overrides (Direction B interactive Design
  // mode). Sidecar map keyed by a synthesized element-id
  // (`row-<rowId>::col-<headerId>` / `::name` / `::image` / `::card`,
  // `cat-<type>::<value>`). Each entry: { role, overrides: {...partialStyle} }.
  // Renderers merge via applyStyle(globalStyle, overrides[id]?.overrides).
  overrides: stored?.overrides ?? {},

  // ── Gästens katalog får inte nollas av en OMLADDNING ───────────────────────
  //
  // Alla demo-varumärken delar EN oprefixad lagringsnyckel
  // (`produlog-catalog-pages`, se workspaceKey.js: demo → null → basnyckeln).
  // Disken kan alltså mycket väl bära ett ANNAT demovarumärkes katalog än det
  // som är aktivt. Därför räcker det inte att veta att disken hade något —
  // vi måste veta VILKEN seed den kom ifrån. `guestSeedId` är den stämpeln,
  // och den persisteras.
  //
  // Den låter `enterGuestMode` skilja PICK (seeda om) från RESTORE (rör inte
  // katalogen) — se useWorkspaceStore.js. Utan den skillnaden körde varje
  // /demo-omladdning `resetPagesForGuest()` över gästens arbete: fria objekt,
  // tillagda sidor, radankare och sidordning försvann (mätt 2026-08-27: 5 sidor
  // → omladdning → 4, och `elements: 1` på disk mot 0 overlays i DOM).
  guestSeedId: stored?.guestSeedId ?? null,

  // --- Undo / Redo ---
  // 🔑 EN HISTORIK, INTE TVÅ. Fram till 2026-08-27 hade storen en EGEN
  // undo-stack här som saknade `documentStyles` — alltså all typografi, layout
  // OCH fältordningen. Ett tjugotal ställen kallade `snapshot()` och trodde att
  // saken därmed var ångerbar; verktygsradens knapp läste under tiden en helt
  // annan historik (useUndoRedo) och stod kvar `disabled`. Cowork mätte
  // resultatet: dra ett fält, byt fältordning eller dölj ett fält → Ångra grå,
  // Cmd+Z gör ingenting.
  //
  // API:t behålls exakt som det var, så inget av de tjugo anropsställena behöver
  // röras — men de tre metoderna delegerar nu till den enda riktiga historiken
  // (src/lib/undoBus.js). Utanför katalogen är de tysta no-ops, vilket är rätt:
  // PDF-renderaren och testerna har ingen ångra-yta.
  snapshot() {
    takeUndoSnapshot();
  },

  undo() {
    performUndo();
  },

  redo() {
    performRedo();
  },

  togglePage(id) {
    const pages = { ...get().specialPages };
    const page = pages[id];
    if (!page) return;
    pages[id] = { ...page, enabled: !page.enabled };
    set({ specialPages: pages });
    persist(get);
  },

  addFreePage() {
    const { specialPages, pageOrder, _nextId } = get();
    const id = `page_free_${_nextId}`;
    const newPage = {
      id,
      type: 'free',
      label: `Free Page ${_nextId}`,
      enabled: true,
      elements: [],
    };
    const nextPages = { ...specialPages, [id]: newPage };
    const nextOrder = [...pageOrder, { id, type: 'special' }];
    set({ specialPages: nextPages, pageOrder: nextOrder, _nextId: _nextId + 1 });
    persist(get);
    return id;
  },

  removeFreePage(id) {
    const { specialPages, pageOrder } = get();
    const page = specialPages[id];
    if (!page || page.type !== 'free') return;
    const nextPages = { ...specialPages };
    delete nextPages[id];
    const nextOrder = pageOrder.filter((entry) => entry.id !== id);
    set({ specialPages: nextPages, pageOrder: nextOrder });
    persist(get);
  },

  setPageOrder(order) {
    set({ pageOrder: order });
    persist(get);
  },

  reorderPage(id, direction) {
    const order = [...get().pageOrder];
    const idx = order.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= order.length) return;
    [order[idx], order[swapIdx]] = [order[swapIdx], order[idx]];
    set({ pageOrder: order });
    persist(get);
  },

  updatePageLabel(id, label) {
    const pages = { ...get().specialPages };
    if (!pages[id]) return;
    pages[id] = { ...pages[id], label };
    set({ specialPages: pages });
    persist(get);
  },

  addElement(pageId, el) {
    const pages = { ...get().specialPages };
    // En radankrad sida (`row::<rowId>`) skapas VID FÖRSTA objektet — det finns
    // ingen sidpost att skapa den från, eftersom produktsidor är härledda.
    // Se src/lib/rowAnchorPages.js.
    if (!pages[pageId] && isRowAnchorPageId(pageId)) {
      pages[pageId] = makeRowAnchorPage(pageId);
    }
    const page = pages[pageId];
    if (!page) return;
    const { _nextId } = get();
    const element = { ...el, id: `el_${_nextId}` };
    pages[pageId] = { ...page, elements: [...page.elements, element] };
    set({ specialPages: pages, _nextId: _nextId + 1 });
    persist(get);
    return element.id;
  },

  updateElement(pageId, elId, partial) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = {
      ...page,
      elements: page.elements.map((el) =>
        el.id === elId ? { ...el, ...partial } : el
      ),
    };
    set({ specialPages: pages });
    persist(get);
  },

  removeElement(pageId, elId) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = {
      ...page,
      elements: page.elements.filter((el) => el.id !== elId),
    };
    set({ specialPages: pages });
    persist(get);
  },

  // Reorder a free element within its page's elements array (= z-order; later
  // in the array renders on top). dir: 'forward' | 'backward' | 'front' | 'back'.
  moveElement(pageId, elId, dir) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    const els = [...page.elements];
    const i = els.findIndex((e) => e.id === elId);
    if (i < 0) return;
    let j = i;
    if (dir === 'forward') j = Math.min(els.length - 1, i + 1);
    else if (dir === 'backward') j = Math.max(0, i - 1);
    else if (dir === 'front') j = els.length - 1;
    else if (dir === 'back') j = 0;
    if (j === i) return;
    els.splice(j, 0, els.splice(i, 1)[0]);
    pages[pageId] = { ...page, elements: els };
    set({ specialPages: pages });
    persist(get);
  },

  setElements(pageId, elements) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = { ...page, elements };
    set({ specialPages: pages });
    persist(get);
  },

  setTocAutoGenerated(id, bool) {
    const pages = { ...get().specialPages };
    const page = pages[id];
    if (!page) return;
    pages[id] = { ...page, tocAutoGenerated: bool };
    set({ specialPages: pages });
    persist(get);
  },

  setPageBackground(pageId, dataUrl, naturalWidth, naturalHeight) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = {
      ...page,
      backgroundImage: dataUrl,
      bgNaturalWidth: naturalWidth,
      bgNaturalHeight: naturalHeight,
      bgPositionX: 50,
      bgPositionY: 50,
      bgScale: 1,
      bgFit: 'cover',
    };
    set({ specialPages: pages });
    persist(get);
  },

  setPageBgScale(pageId, scale) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = { ...page, bgScale: scale };
    set({ specialPages: pages });
    persist(get);
  },

  setPageBgFit(pageId, fit) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = { ...page, bgFit: fit };
    set({ specialPages: pages });
    persist(get);
  },

  setPageBgPosition(pageId, x, y) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = { ...page, bgPositionX: x, bgPositionY: y };
    set({ specialPages: pages });
    persist(get);
  },

  setPageBgOpacity(pageId, opacity) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = { ...page, bgOpacity: opacity };
    set({ specialPages: pages });
    persist(get);
  },

  clearPageBackground(pageId) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    // Strip every background-related key off the page (destructure-to-omit).
    // eslint-disable-next-line no-unused-vars
    const { backgroundImage, bgNaturalWidth, bgNaturalHeight, bgPositionX, bgPositionY, bgOpacity, bgScale, bgFit, ...rest } = page;
    pages[pageId] = rest;
    set({ specialPages: pages });
    persist(get);
  },

  // --- Page-level color overrides ---
  setPageColors(pageId, colors) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    pages[pageId] = { ...page, ...colors };
    set({ specialPages: pages });
    persist(get);
  },

  // Toggle a single front-cover field (companyName, instagram, …) on/off.
  // Merges ONE key so other flags are never wiped (setPageColors' shallow merge
  // would clobber the whole coverFields object otherwise).
  setCoverField(pageId, field, on) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    const coverFields = { ...(page.coverFields || defaultCoverFields()), [field]: on };
    pages[pageId] = { ...page, coverFields };
    set({ specialPages: pages });
    persist(get);
  },

  // --- Layer ordering (z-order) ---
  bringToFront(pageId, elementId) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    const idx = page.elements.findIndex((el) => el.id === elementId);
    if (idx === -1 || idx === page.elements.length - 1) return;
    const next = page.elements.filter((el) => el.id !== elementId);
    next.push(page.elements[idx]);
    pages[pageId] = { ...page, elements: next };
    set({ specialPages: pages });
    persist(get);
  },

  sendToBack(pageId, elementId) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    const idx = page.elements.findIndex((el) => el.id === elementId);
    if (idx === -1 || idx === 0) return;
    const next = page.elements.filter((el) => el.id !== elementId);
    next.unshift(page.elements[idx]);
    pages[pageId] = { ...page, elements: next };
    set({ specialPages: pages });
    persist(get);
  },

  moveForward(pageId, elementId) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    const els = [...page.elements];
    const idx = els.findIndex((el) => el.id === elementId);
    if (idx === -1 || idx === els.length - 1) return;
    [els[idx], els[idx + 1]] = [els[idx + 1], els[idx]];
    pages[pageId] = { ...page, elements: els };
    set({ specialPages: pages });
    persist(get);
  },

  moveBack(pageId, elementId) {
    const pages = { ...get().specialPages };
    const page = pages[pageId];
    if (!page) return;
    const els = [...page.elements];
    const idx = els.findIndex((el) => el.id === elementId);
    if (idx <= 0) return;
    [els[idx], els[idx - 1]] = [els[idx - 1], els[idx]];
    pages[pageId] = { ...page, elements: els };
    set({ specialPages: pages });
    persist(get);
  },

  setDocumentStyle(partial) {
    const next = { ...get().documentStyles, ...partial };
    // En ändring MEDAN hon provar en mall (kort template-journey-preview-revert, mätt
    // 2026-12-08: panelen går att använda under provet) läggs också i provets patch, så
    // att Använd tar med den. Tillbaka kastar den, och provraden säger hur många.
    const trial = get().templateTrial;
    if (trial && !trial.peek) {
      const edits = { ...(trial.edits || {}), ...partial };
      set({
        documentStyles: next,
        templateTrial: {
          ...trial,
          edits,
          patch: { ...trial.patch, ...partial },
          pinned: trial.pinned ? { ...trial.pinned, patch: { ...trial.pinned.patch, ...partial } } : trial.pinned,
        },
      });
    } else {
      set({ documentStyles: next });
    }
    persist(get);
  },

  // --- Prova en mall utan att något sparas ---
  // `templateTrial` = { savedDs, id, label, patch } medan hon provar. Varje nytt
  // prov räknas från savedDs (aldrig ovanpå förra provet), för mallar lämnar
  // rester (mätt 2026-12-01). Tillbaka = savedDs exakt. Använd sköts av
  // anroparen (samma väg som ett vanligt mallbyte, med ångra och fältval).
  templateTrial: null,

  // `peek` = en titt medan musen vilar på kortet; `pinned` = det hon klickat
  // på och provar, dit titten återvänder när musen lämnar.
  // `base` = mallens rena patch, `keep` = hennes justeringar ligger ovanpå
  // ("Behåll mina 3 justeringar", tillägg 1 punkt 2). Båda följer med en titt.
  showTemplateTrial({ id, label, patch, replace = false, peek = false, base, keep = false }) {
    const cur = get().templateTrial;
    const savedDs = cur ? cur.savedDs : get().documentStyles;
    // Ändringar hon gjort under provet följer med till nästa mall hon provar.
    const edits = cur?.edits || null;
    const withEdits = edits && !peek ? { ...patch, ...edits } : patch;
    const next = replace ? { ...withEdits } : { ...savedDs, ...withEdits };
    const pinned = peek ? (cur?.pinned || null) : { id, label, patch: withEdits, base, keep };
    set({ templateTrial: { savedDs, id, label, patch: withEdits, peek, pinned, base: base || patch, keep, edits }, documentStyles: next });
  },

  // Musen lämnade kortet: tillbaka till det hon provar, eller till sin katalog.
  endTemplatePeek() {
    const cur = get().templateTrial;
    if (!cur?.peek) return;
    if (cur.pinned) get().showTemplateTrial({ ...cur.pinned, peek: false });
    else get().endTemplateTrial();
  },

  endTemplateTrial() {
    const cur = get().templateTrial;
    if (!cur) return null;
    set({ templateTrial: null, documentStyles: cur.savedDs });
    return cur;
  },

  // --- Custom Templates: full-catalog snapshot / restore ---
  // Deep-cloned snapshot of the catalog's DESIGN + STRUCTURE (never product
  // table data — that lives in useTableStore). Used to save a Custom Template
  // and to stash a one-step restore point before applying one.
  getCatalogSnapshot() {
    const { documentStyles, specialPages, pageOrder, overrides, _nextId } = get();
    return JSON.parse(JSON.stringify({ documentStyles, specialPages, pageOrder, overrides, _nextId }));
  },

  // Replace the whole catalog design/structure at once (Custom Template apply +
  // its Undo). Deep-clones so the stored template object is never mutated by
  // later edits. Missing slices are left untouched. documentStyles is merged
  // over defaults so an older template can't strand undefined keys.
  loadCatalogState(payload) {
    if (!payload) return;
    const p = JSON.parse(JSON.stringify(payload));
    const patch = {};
    if (p.documentStyles) {
      patch.documentStyles = { ...defaultDocumentStyles, ...p.documentStyles };
      // Produktfiltret hör till VARUMÄRKETS produkter, inte till designen: en
      // mall (eller annan design-payload) utan filter får inte nollställa det.
      if (!('productFilter' in p.documentStyles) && get().documentStyles?.productFilter) {
        patch.documentStyles.productFilter = get().documentStyles.productFilter;
      }
    }
    if (p.specialPages) patch.specialPages = p.specialPages;
    if (p.pageOrder) patch.pageOrder = p.pageOrder;
    if (p.overrides !== undefined) patch.overrides = p.overrides || {};
    if (typeof p._nextId === 'number') patch._nextId = p._nextId;
    set(patch);
    persist(get);
  },

  /**
   * Skriv in en demoseeds katalog och stämpla vilken seed den kom ifrån.
   * Stämpeln är hela poängen: nästa omladdning kan då se att katalogen tillhör
   * DET HÄR varumärket och låta den vara i fred.
   *
   * 🔑 SKRIVER MEDVETET INTE TILL DISK. Att seeda är inte ett användararbete
   * värt att spara — och en skrivning här läcker mellan renderingar som delar
   * webbläsarprofil: design-lint-evalen renderar tolv fixtures i rad, och en
   * persisterad seed gjorde att nästa fixture byggde sina `documentStyles`
   * ovanpå den förras (Japanese Margins asymmetriska marginaler bar över i
   * `nordbrenn-two-chapters` → 3 oversized sidor). Stämpeln når disken ändå
   * första gången gästen faktiskt ÄNDRAR något, för `persist()` tar med
   * `guestSeedId` — och det är precis då det finns arbete värt att bevara.
   */
  applyGuestSeed(payload, seedId) {
    if (!payload) return;
    const p = JSON.parse(JSON.stringify(payload));
    const patch = { guestSeedId: seedId ?? null };
    if (p.documentStyles) {
      patch.documentStyles = { ...defaultDocumentStyles, ...p.documentStyles };
      // Produktfiltret hör till VARUMÄRKETS produkter, inte till designen: en
      // mall (eller annan design-payload) utan filter får inte nollställa det.
      if (!('productFilter' in p.documentStyles) && get().documentStyles?.productFilter) {
        patch.documentStyles.productFilter = get().documentStyles.productFilter;
      }
    }
    if (p.specialPages) patch.specialPages = p.specialPages;
    if (p.pageOrder) patch.pageOrder = p.pageOrder;
    if (p.overrides !== undefined) patch.overrides = p.overrides || {};
    if (typeof p._nextId === 'number') patch._nextId = p._nextId;
    set(patch);
  },

  /**
   * Släck specialsidor som skulle renderas TOMMA (kortet
   * `ur-goatlane-empty-collection-page`).
   *
   * Mätt 2026-09-01 på en riktig URL-import (goatlane.com): sida 2 av 9 var en
   * tom Collection-sida med den redaktionella hjälptexten "Add a collection
   * title and image in the sidebar" — mitt i katalogen som ska imponera.
   * `resetPagesForGuest` tände `page_season` villkorslöst, och en butiksimport
   * fyller aldrig `seasonTitle`/`seasonImage`, till skillnad från demo-
   * varumärkenas seed-profiler.
   *
   * KÄLLNEUTRAL med flit: den frågar sidan om den har innehåll, aldrig var
   * datat kom ifrån. En framtida Drive-, Shopify- eller CSV-väg som också
   * lämnar sidan tom får samma gallring gratis.
   *
   * Gallringen SLÄCKER (enabled:false), den raderar aldrig: sidan ligger kvar
   * i SIDOR och tänds med ett klick den dag hon har en kollektionsrubrik.
   * Samma princip som resten av modellen — "det väljer vad som visas, det
   * raderar aldrig" (SeasonContent:99).
   *
   * @param {(page: object) => boolean} hasContent — sant om sidan har något att visa.
   */
  pruneEmptySpecialPages(hasContent) {
    const { specialPages } = get();
    const pages = { ...specialPages };
    let changed = false;
    for (const [id, page] of Object.entries(pages)) {
      // Framsidan är aldrig valfri: den bär varumärkets namn även utan bild,
      // och en katalog utan omslag är inte en katalog.
      if (!page?.enabled || page.type === 'front') continue;
      if (hasContent(page)) continue;
      pages[id] = { ...page, enabled: false };
      changed = true;
    }
    if (changed) set({ specialPages: pages });
    return changed;
  },

  // Reset cover/special pages to a clean, brand-driven state for guest demos:
  // front + season enabled with NO custom elements, so the cover renders from
  // the brand profile instead of carrying over a previous brand's elements.
  resetPagesForGuest() {
    const pages = {};
    for (const [k, v] of Object.entries(defaultSpecialPages())) pages[k] = { ...v, elements: [] };
    if (pages.page_front) { pages.page_front.enabled = true; pages.page_front.coverFields = defaultCoverFields(); }
    if (pages.page_back) pages.page_back.coverFields = defaultCoverFields();
    if (pages.page_season) pages.page_season.enabled = true;
    set({ specialPages: pages, pageOrder: [...defaultPageOrder()] });
  },

  // --- Phase 4: per-element style overrides ---
  // Merge `partial` into the override for `elementId`. `role` records which
  // global role this element maps to (so "revert to global" / role-bulk ops
  // know the relationship). Empty merge result removes the entry.
  setOverride(elementId, role, partial) {
    const prev = get().overrides;
    const existing = prev[elementId];
    const mergedStyle = { ...(existing?.overrides || {}), ...partial };
    // Drop keys explicitly set back to null/undefined so a fully-cleared
    // override doesn't linger as an empty object.
    for (const k of Object.keys(mergedStyle)) {
      if (mergedStyle[k] === null || mergedStyle[k] === undefined) delete mergedStyle[k];
    }
    const next = { ...prev };
    // Syskonnycklarna (imgSrc, text) ligger på samma post och följer med.
    // Förut skrev den här posten om från noll, så en flyttad eller förstorad
    // utbytt logga föll tillbaka på varumärkets logga (2026-12-03).
    const siblings = {};
    if (existing?.imgSrc) siblings.imgSrc = existing.imgSrc;
    if (existing?.text) siblings.text = existing.text;
    if (Object.keys(mergedStyle).length === 0 && Object.keys(siblings).length === 0) {
      delete next[elementId];
    } else {
      next[elementId] = { role: role ?? existing?.role ?? null, overrides: mergedStyle, ...siblings };
    }
    set({ overrides: next });
    persist(get);
  },

  clearOverride(elementId) {
    const prev = get().overrides;
    if (!prev[elementId]) return;
    const next = { ...prev };
    delete next[elementId];
    set({ overrides: next });
    persist(get);
  },

  // Per-element replaced image source. Lives on the SAME overrides entry as
  // style overrides (sibling `imgSrc` key) so persist / undo / gcOverrides
  // cover it for free. Falsy src clears it; an entry with neither style nor
  // imgSrc is dropped.
  setImageOverride(elementId, role, src) {
    const prev = get().overrides;
    const existing = prev[elementId];
    const next = { ...prev };
    if (!src) {
      if (!existing) return;
      const styleKeys = Object.keys(existing.overrides || {});
      if (styleKeys.length === 0) delete next[elementId];
      else next[elementId] = { role: existing.role ?? role ?? null, overrides: existing.overrides };
    } else {
      next[elementId] = {
        role: role ?? existing?.role ?? null,
        overrides: existing?.overrides || {},
        imgSrc: src,
      };
    }
    set({ overrides: next });
    persist(get);
  },

  // Per-element text-value override. Lives as sibling `text` key on the same
  // overrides entry as style/imgSrc so persist/undo/gcOverrides cover it for
  // free. Used by Inspector when editing category descriptions, product
  // names etc with "this catalog only" scope. Falsy `text` clears it.
  setTextOverride(elementId, role, text) {
    const prev = get().overrides;
    const existing = prev[elementId];
    const next = { ...prev };
    if (!text) {
      if (!existing) return;
      const styleKeys = Object.keys(existing.overrides || {});
      const hasImg = !!existing.imgSrc;
      if (styleKeys.length === 0 && !hasImg) {
        delete next[elementId];
      } else {
        next[elementId] = {
          role: existing.role ?? role ?? null,
          overrides: existing.overrides || {},
          ...(hasImg ? { imgSrc: existing.imgSrc } : {}),
        };
      }
    } else {
      next[elementId] = {
        role: role ?? existing?.role ?? null,
        overrides: existing?.overrides || {},
        ...(existing?.imgSrc ? { imgSrc: existing.imgSrc } : {}),
        text,
      };
    }
    set({ overrides: next });
    persist(get);
  },

  clearOverridesForRole(role) {
    const prev = get().overrides;
    const next = {};
    let changed = false;
    for (const [id, v] of Object.entries(prev)) {
      if (v?.role === role) { changed = true; continue; }
      next[id] = v;
    }
    if (!changed) return;
    set({ overrides: next });
    persist(get);
  },

  // Drop override keys whose underlying row/column no longer exists. Called
  // lazily (catalog load / debounced) with the set of currently-valid ids —
  // never on the row-delete hot path.
  gcOverrides(validIds) {
    const prev = get().overrides;
    const ids = Object.keys(prev);
    if (ids.length === 0) return;
    const next = {};
    let changed = false;
    for (const id of ids) {
      // Only GC row/column-derived ids (`row-<id>::…`) — those are what
      // collectValidIds enumerates and the only ones that orphan on
      // row/column delete. Category overrides (`cat-…`/`sub-…`) are keyed
      // by data value and must survive a GC pass.
      if (validIds.has(id) || !id.startsWith('row-')) next[id] = prev[id];
      else changed = true;
    }
    if (!changed) return;
    set({ overrides: next });
    persist(get);
  },

  // Motsvarigheten för radankrade sidor: släpp sentinels vars rad är borta, så
  // en raderad produkt inte lämnar osynliga objekt kvar i sparat läge. Körs på
  // samma lata väg som gcOverrides, aldrig på radraderingens heta väg.
  gcRowAnchors(validRowIds) {
    const prev = get().specialPages;
    const anchors = Object.keys(prev).filter(isRowAnchorPageId);
    if (anchors.length === 0) return;
    const next = { ...prev };
    let changed = false;
    for (const pid of anchors) {
      if (!validRowIds.has(String(rowIdFromAnchorPageId(pid)))) {
        delete next[pid];
        changed = true;
      }
    }
    if (!changed) return;
    set({ specialPages: next });
    persist(get);
  },
}));

export default useCatalogPageStore;
