// Multi-catalog registry for the ACTIVE brand (team). A brand can hold several
// catalogs; this store is the list + names + active-id cursor. The catalog
// DOCUMENTS themselves live in useCatalogPageStore, keyed by catalogKey()
// (per-team, per-catalog). The active catalog id is mirrored to a per-team
// localStorage pointer (ACTIVE_CATALOG_KEY) that catalogKey() reads
// synchronously at module init.
//
// Persistence: the registry rides the generic cloudStorage KV path under
// store_key 'produlog-catalogs' — no DB schema change (user_data rows are keyed
// by (team_id, store_key), and store_key is free-form).
//
// Back-compat: with no registry yet, we synthesise a single 'default' catalog
// whose id maps to the LEGACY unsuffixed catalog key (catalogKeyForTeam with
// 'default'), so a pre-existing single-catalog brand is untouched — its one
// catalog simply becomes "the default catalog".
//
// Switch / create / duplicate do a full page reload (same mechanism as the
// brand switcher) so every store re-hydrates from the new catalog key.

import { create } from 'zustand';
import { saveStore, flushPendingSaves } from '../lib/cloudStorage';
import {
  wsKey,
  BASE_KEYS,
  ACTIVE_CATALOG_KEY,
  catalogKeyForTeam,
  getActiveWorkspaceId,
} from '../lib/workspaceKey';

const DEFAULT_ID = 'default';

function readPointer() {
  try {
    return localStorage.getItem(wsKey(ACTIVE_CATALOG_KEY)) || DEFAULT_ID;
  } catch {
    return DEFAULT_ID;
  }
}

function writePointer(id) {
  try {
    if (id && id !== DEFAULT_ID) localStorage.setItem(wsKey(ACTIVE_CATALOG_KEY), id);
    else localStorage.removeItem(wsKey(ACTIVE_CATALOG_KEY)); // default → no pointer (legacy key)
  } catch {
    // ignore
  }
}

function loadRegistry() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.catalogs));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.catalogs) && parsed.catalogs.length) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function defaultRegistry() {
  return { catalogs: [{ id: DEFAULT_ID, name: '', updatedAt: Date.now() }], activeId: DEFAULT_ID };
}

function newId() {
  return `c${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

const stored = loadRegistry() || defaultRegistry();


/** "Vår kopia" finns redan → "Vår kopia 2", "Vår kopia 3". Två lika namn i listan går inte att skilja åt. */
export function uniqueCatalogName(name, catalogs) {
  const taken = new Set((catalogs || []).map((c) => String(c.name || '').trim().toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; n < 1000; n++) {
    const cand = `${name} ${n}`;
    if (!taken.has(cand.toLowerCase())) return cand;
  }
  return name;
}

const useCatalogsStore = create((set, get) => ({
  catalogs: stored.catalogs,
  // The localStorage pointer is the source of truth for "which catalog is
  // active" (catalogKey() already read it at module init), so mirror it here.
  activeId: readPointer(),

  persist() {
    const { catalogs, activeId } = get();
    const data = { catalogs, activeId };
    const key = wsKey(BASE_KEYS.catalogs);
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* ignore */ }
    saveStore(key, data);
  },

  // App bootstrap applies the cloud registry when local is empty (new device).
  // The local pointer (already consumed by catalogKey at init) wins for the
  // active id this session, so we only adopt the catalog LIST here.
  applyCloud(data) {
    if (!data || !Array.isArray(data.catalogs) || !data.catalogs.length) return;
    // Keep the current active entry present even if the cloud list somehow omits it.
    const activeId = get().activeId;
    const list = data.catalogs.some((c) => c.id === activeId)
      ? data.catalogs
      : [...data.catalogs, { id: activeId, name: '', updatedAt: Date.now() }];
    set({ catalogs: list });
  },

  getActive() {
    const { catalogs, activeId } = get();
    return catalogs.find((c) => c.id === activeId) || catalogs[0] || null;
  },

  renameCatalog(id, name) {
    const trimmed = (name || '').trim();
    set({
      catalogs: get().catalogs.map((c) => (c.id === id ? { ...c, name: trimmed, updatedAt: Date.now() } : c)),
    });
    get().persist();
  },

  async switchCatalog(id) {
    if (id === get().activeId) return;
    if (!get().catalogs.some((c) => c.id === id)) return;
    await flushPendingSaves(); // don't lose the outgoing catalog's debounced writes
    writePointer(id);
    set({ activeId: id });
    get().persist();
    // persist() queues a debounced cloud save of the catalogs registry, which
    // arms the beforeunload guard (cloudStorage) — that guard then CANCELS the
    // reload below, leaving a stale view (menu checkmark moves, header/canvas
    // don't). Drain it first so hasPendingSaves() is false at reload time, the
    // same no-pending-at-reload invariant BrandSwitcher relies on.
    await flushPendingSaves();
    window.location.reload();
  },

  /**
   * `opts` (kort custom-save-points-to-catalog), all optional:
   *  - kind: a marker the entry keeps through renames ('custom-line')
   *  - document: the catalog's first document (else NO document, see below)
   *  - path: where to land after the switch (else the current url reloads)
   */
  async createCatalog(name, opts = {}) {
    const id = newId();
    // Without `opts.document` we intentionally write NO document for the new catalog
    // key: on the post-switch reload, useCatalogPageStore.loadFromStorage() finds
    // nothing and the store hydrates its DEFAULTS (default special pages + the shared
    // data-pages entry), so a new catalog opens as a clean default catalog showing
    // the brand's products — not a blank canvas. The table/images (per-brand) are
    // unchanged. A seeded document is that same zero state plus what the caller adds
    // (the Custom line's filter), written where the store reads it at boot.
    if (opts.document) {
      const key = catalogKeyForTeam(getActiveWorkspaceId(), id);
      try { localStorage.setItem(key, JSON.stringify(opts.document)); } catch { /* ignore */ }
      saveStore(key, opts.document);
    }
    const entry = { id, name: (name || '').trim(), updatedAt: Date.now(), ...(opts.kind ? { kind: opts.kind } : {}), ...(opts.customer ? { customer: String(opts.customer).trim() } : {}) };
    await flushPendingSaves();
    writePointer(id);
    set({ catalogs: [...get().catalogs, entry], activeId: id });
    get().persist();
    await flushPendingSaves(); // drain the registry save so beforeunload doesn't block the reload
    if (opts.path) window.location.assign(opts.path);
    else window.location.reload();
    return id;
  },

  /** Make `id` the active catalog and land on `path` (a full load, like switchCatalog). */
  async openCatalog(id, path) {
    if (!get().catalogs.some((c) => c.id === id)) return;
    await flushPendingSaves();
    writePointer(id);
    set({ activeId: id });
    get().persist();
    await flushPendingSaves();
    window.location.assign(path);
  },

  async duplicateCatalog(sourceId, name) {
    const teamId = getActiveWorkspaceId();
    let blob = null;
    try { blob = localStorage.getItem(catalogKeyForTeam(teamId, sourceId)); } catch { /* ignore */ }
    const id = newId();
    try {
      localStorage.setItem(
        catalogKeyForTeam(teamId, id),
        blob || JSON.stringify({ specialPages: {}, pageOrder: [] }),
      );
    } catch { /* ignore */ }
    const src = get().catalogs.find((c) => c.id === sourceId);
    const fallback = src ? `${src.name || 'Catalog'} copy` : 'Catalog';
    const entry = { id, name: uniqueCatalogName((name || fallback).trim(), get().catalogs), updatedAt: Date.now() };
    await flushPendingSaves();
    writePointer(id);
    set({ catalogs: [...get().catalogs, entry], activeId: id });
    get().persist();
    await flushPendingSaves(); // drain the registry save so beforeunload doesn't block the reload
    window.location.reload();
    return id;
  },

  async deleteCatalog(id) {
    const { catalogs, activeId } = get();
    if (catalogs.length <= 1) return; // never delete the last catalog
    const teamId = getActiveWorkspaceId();
    try { localStorage.removeItem(catalogKeyForTeam(teamId, id)); } catch { /* ignore */ }
    const nextCatalogs = catalogs.filter((c) => c.id !== id);
    const switching = activeId === id;
    // Grannen, inte den första: hon raderade något mitt i listan och vill
    // stå kvar där (Cowork-fynd aug).
    const at = catalogs.findIndex((c) => c.id === id);
    const nextActive = switching ? nextCatalogs[Math.min(Math.max(at, 0), nextCatalogs.length - 1)].id : activeId;
    if (switching) {
      await flushPendingSaves();
      writePointer(nextActive);
    }
    set({ catalogs: nextCatalogs, activeId: nextActive });
    get().persist();
    if (switching) {
      await flushPendingSaves(); // drain the registry save so beforeunload doesn't block the reload
      window.location.reload();
    }
  },
}));

export default useCatalogsStore;
