// Workspace-scoped storage keys.
//
// Reads the active team id synchronously from localStorage (no Zustand or
// Supabase dependency) so store modules can call this during their
// module-init loads, before any React/auth infrastructure is ready.
//
// In demo mode returns null → wsKey() returns the base key unchanged, so
// demo data stays in its own un-prefixed namespace (shared public read).

export const ACTIVE_TEAM_KEY = 'produlog-active-team-id';

// Legacy key from the first-generation workspace scheme — still read as a
// fallback so existing users boot without losing their local cache.
export const LEGACY_WORKSPACES_REGISTRY_KEY = 'produlog-workspaces';

function isDemoContext() {
  return typeof window !== 'undefined' && window.location?.pathname?.startsWith('/demo');
}

export function getActiveWorkspaceId() {
  if (isDemoContext()) return null;
  try {
    const direct = localStorage.getItem(ACTIVE_TEAM_KEY);
    if (direct) return direct;
    // Fallback: read from legacy registry (first-gen scheme). App bootstrap
    // will replace this with the real team UUID after loading teams.
    const legacy = localStorage.getItem(LEGACY_WORKSPACES_REGISTRY_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      return parsed?.activeId || null;
    }
  } catch {
    // ignore
  }
  return null;
}

export function wsKey(baseKey) {
  const id = getActiveWorkspaceId();
  return id ? `ws-${id}-${baseKey}` : baseKey;
}

// Base keys used throughout the app — one place to grep from.
export const BASE_KEYS = {
  table: 'produlog-data',
  profile: 'produlog-profile',
  catalog: 'produlog-catalog-pages',
  images: 'produlog-images',
  uiPrefs: 'produlog-ui-prefs',
  brandKits: 'produlog-brand-kits',
  categoryExtraColumns: 'produlog-category-extra-columns',
  categoryExtraData: 'produlog-category-extra-data',
  review: 'produlog-review',
  userTemplates: 'produlog-user-templates',
};

// Strip any `ws-<id>-` prefix from a store_key. Used by cloudStorage so
// cloud rows always have clean base keys — team_id is the isolation axis.
export function stripWsPrefix(key) {
  return key.replace(/^ws-[^-]+-/, '');
}

// Backwards-compat alias expected by older imports. Kept so the first-gen
// workspaceMigration module continues to type-check during the transition.
export const WORKSPACES_REGISTRY_KEY = LEGACY_WORKSPACES_REGISTRY_KEY;
