import { create } from 'zustand';
import { saveStore, loadStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';
import { read as idbRead, write as idbWrite } from '../lib/idbStorage';

// User-saved catalog templates ("Save current look as a template").
//
// Self-contained, lazily-hydrating store — it is NOT wired into the App.jsx
// bootstrap. The picker that consumes it calls `hydrate()` once on mount.
// That keeps the data-load critical path untouched (lower risk) while still
// persisting to IndexedDB immediately + best-effort cloud sync for
// cross-device. Mirrors the IDB+cloud pattern used by useImageStore.
//
// A user template has the same `{ id, name, description, styles }` shape the
// built-in CATALOG_TEMPLATES use, so the picker/gallery render it with the
// same code path. `styles` is a snapshot of the catalog's documentStyles
// (optionally a subset, per the save-modal's include toggles). `custom: true`
// distinguishes it from built-ins so the UI can show a delete affordance.

const SCHEMA_VERSION = 1;

let idCounter = Date.now();
function genId() {
  return `ut_${idCounter++}`;
}

function persist(get) {
  const { templates } = get();
  const data = { schemaVersion: SCHEMA_VERSION, templates };
  const key = wsKey(BASE_KEYS.userTemplates);
  // Fire-and-forget IDB (reliable same-device) + debounced cloud (cross-device).
  idbWrite(key, data);
  saveStore(key, data);
}

const useUserTemplatesStore = create((set, get) => ({
  templates: [],
  hydrated: false,

  // Pull persisted templates from IndexedDB, falling back to cloud on a cold
  // boot (other device). Safe to call repeatedly; the IDB read is cheap and
  // the early-return guards against re-running.
  async hydrate() {
    if (get().hydrated) return;
    const key = wsKey(BASE_KEYS.userTemplates);
    let data = await idbRead(key);
    if (!data || !Array.isArray(data.templates)) {
      try {
        const cloud = await loadStore(key);
        if (cloud && Array.isArray(cloud.templates)) data = cloud;
      } catch { /* offline / not signed in — IDB only */ }
    }
    if (data && Array.isArray(data.templates)) {
      set({ templates: data.templates });
    }
    set({ hydrated: true });
  },

  // Capture a new template. `kind`: 'style' (legacy — `styles` is a filtered
  // documentStyles snapshot) or 'full' (whole catalog in `catalog`:
  // documentStyles + specialPages + pageOrder + overrides + _nextId + size).
  // Old records have no `kind` → treated as 'style'. Returns the created record.
  addTemplate({ name, description, category, scope, styles, include, kind, catalog, basedOn }) {
    const tpl = {
      id: genId(),
      name: (name || 'Untitled template').trim() || 'Untitled template',
      description: (description || '').trim(),
      category: category || 'custom',
      scope: scope || 'workspace', // 'me' | 'workspace'
      custom: true,
      createdAt: Date.now(),
      kind: kind === 'full' ? 'full' : 'style',
      include: include || null,
      styles: styles || {},
      ...(basedOn ? { basedOn } : {}),
      ...(catalog ? { catalog } : {}),
    };
    set({ templates: [tpl, ...get().templates] });
    persist(get);
    return tpl;
  },

  removeTemplate(id) {
    set({ templates: get().templates.filter((t) => t.id !== id) });
    persist(get);
  },

  renameTemplate(id, name) {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    set({ templates: get().templates.map((t) => (t.id === id ? { ...t, name: trimmed } : t)) });
    persist(get);
  },
}));

export default useUserTemplatesStore;
