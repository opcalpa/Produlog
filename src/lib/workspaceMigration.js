// Workspace migration — runs ONCE at app boot, BEFORE any store module is
// imported. Idempotent: safe to run repeatedly.
//
// On first boot after the workspace refactor, this:
//   1. Checks if a workspaces registry already exists in localStorage
//   2. If not, creates a "default" workspace
//   3. Renames any legacy un-prefixed keys (produlog-data, produlog-profile,
//      produlog-catalog-pages, produlog-images, produlog-ui-prefs) to the
//      workspace-prefixed form (ws-{id}-produlog-*)
//   4. Writes the registry so subsequent wsKey() calls resolve correctly
//
// Cloud data is handled lazily by the App bootstrap — it checks both prefixed
// and legacy un-prefixed rows in Supabase and merges forward on first use.

import { WORKSPACES_REGISTRY_KEY, BASE_KEYS } from './workspaceKey';

const DEFAULT_WORKSPACE_ID = 'default';

function genWorkspaceId() {
  return `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function inferWorkspaceName() {
  const profile = readJson(BASE_KEYS.profile);
  return profile?.brandName?.trim() || profile?.companyName?.trim() || 'Min brand';
}

function hasLegacyData() {
  return Object.values(BASE_KEYS).some((k) => localStorage.getItem(k) !== null);
}

export function runWorkspaceMigration() {
  // Skip in demo mode — demo uses fixed un-prefixed keys.
  if (typeof window !== 'undefined' && window.location?.pathname?.startsWith('/demo')) {
    return;
  }

  const existing = readJson(WORKSPACES_REGISTRY_KEY);
  const alreadyMigrated = !!(existing?.activeId && existing?.workspaces?.length > 0);

  if (!alreadyMigrated) {
    const id = DEFAULT_WORKSPACE_ID;
    const name = inferWorkspaceName();
    const createdAt = Date.now();

    const registry = {
      activeId: id,
      workspaces: [{ id, name, createdAt }],
    };

    // Rename legacy keys under the new workspace prefix.
    if (hasLegacyData()) {
      for (const base of Object.values(BASE_KEYS)) {
        const raw = localStorage.getItem(base);
        if (raw !== null) {
          const prefixed = `ws-${id}-${base}`;
          // Don't clobber if prefixed key already exists (partial migration).
          if (localStorage.getItem(prefixed) === null) {
            localStorage.setItem(prefixed, raw);
          }
        }
      }
    }

    localStorage.setItem(WORKSPACES_REGISTRY_KEY, JSON.stringify(registry));
  }

  // Always clean up legacy un-prefixed keys on non-demo boots — they can be
  // re-created by demo mode writing to the same localStorage namespace, so
  // this runs every boot, not just on first migration.
  for (const base of Object.values(BASE_KEYS)) {
    if (localStorage.getItem(base) !== null) {
      localStorage.removeItem(base);
    }
  }
}

// Run immediately on module evaluation — main.jsx imports this side-effect
// module before App so it lands before any store module-level load runs.
runWorkspaceMigration();
