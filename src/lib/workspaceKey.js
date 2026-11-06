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

// ── Gästens EGET varumärke ─────────────────────────────────────────────────
//
// Kortet `ingest-url-into-own-brand-not-over-demo`: en gäst som klistrar in sin
// butiks-URL på Majas demo vill se SIN butik — inte Maja med fel data. I dag
// skriver inläsningen rakt över demot, eftersom gästen har EN plats: i
// demo-kontext returnerar getActiveWorkspaceId() null, så alla stores skriver
// till de oprefixade basnycklarna.
//
// 🔑 ADDITIVT, INTE ETT BYTE AV LAGRINGSMODELL. Demo-varumärkena behåller
// EXAKT sitt oprefixade utrymme (null → wsKey ger basnyckeln, precis som
// förut). Bara en INLÄST butik får ett eget `guest-<uuid>`, och då bär samma
// prefix-mekanism som redan finns för workspaces gästens brand. Skälet att inte
// prefixa allt i demot: den läget-lösa PDF-renderaren (`/demo?bare=1`) och den
// publika demo-exporten skriver basnycklar DIREKT, så ett generellt prefix hade
// tyst gjort varje publik demo-PDF tom.
//
// Egen nyckel, INTE ACTIVE_TEAM_KEY: den kan bära ett gammalt team-id från en
// inloggad som senare besöker /demo, och att läsa det i demot vore att peka
// gästens sandlåda in i en riktig kunds utrymme.
export const GUEST_WORKSPACE_KEY = 'produlog-guest-workspace-id';

// Hur länge en gästs EGNA arbete räknas som "mitt" — väljaren listar butiken
// och en registrering tar med den in i kontot. Var ett dygn fram till
// 2026-11-01; adoptionsbeslutet (specs/kommersiell-modell-2026-11-01.md, kort
// `adopt-guest-work-30-days`): den som provar på måndag och kommer tillbaka på
// torsdag ska hitta sin katalog OCH få med den när hon skapar konto. Räknas
// från senaste arbetet, inte från första importen.
export const GUEST_WORK_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function getGuestWorkspaceId() {
  try {
    return localStorage.getItem(GUEST_WORKSPACE_KEY) || null;
  } catch {
    return null;
  }
}

export function setGuestWorkspaceId(id) {
  try {
    if (id) localStorage.setItem(GUEST_WORKSPACE_KEY, id);
    else localStorage.removeItem(GUEST_WORKSPACE_KEY);
  } catch {
    // storage blockerad — gästen får dela demots utrymme, som förut
  }
}

// ── Varumärket hör till fliken ─────────────────────────────────────────────
//
// Kort `brand-switch-other-tabs`: ACTIVE_TEAM_KEY delas av alla flikar, men
// varje flik har sitt varumärkes data i minnet. Lästes nyckeln om vid varje
// sparning skrev flik A (Fine Little Day) sin tabell in under Goatlanes nyckel
// så fort flik B bytte till Goatlane — lokalt och till molnet. Därför låser
// fliken det varumärke den startade med (första lästa värdet) och följer bara
// sina EGNA byten (setActiveTeamId). Ett byte i en annan flik gäller först när
// den här fliken laddas om. Inget varumärke ännu (null) låses inte: då finns
// inget att skydda och bootens första skrivning ska slå igenom.
let tabTeamId = null;

function readStoredTeamId() {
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

export function getActiveWorkspaceId() {
  // Demo utan eget varumärke = oprefixat, som alltid. Med ett eget varumärke
  // bär samma prefix-mekanism gästens brand.
  if (isDemoContext()) return getGuestWorkspaceId();
  return getTabTeamId();
}

// Flikens varumärke (inloggad), oavsett rutt. Låses vid första icke-tomma läsning.
export function getTabTeamId() {
  if (!tabTeamId) tabTeamId = readStoredTeamId();
  return tabTeamId;
}

// Den här flikens eget byte: skriv den delade nyckeln (nästa omladdning, i
// vilken flik som helst, startar här) OCH flikens lås.
export function setActiveTeamId(id) {
  tabTeamId = id || null;
  try {
    if (id) localStorage.setItem(ACTIVE_TEAM_KEY, id);
    else localStorage.removeItem(ACTIVE_TEAM_KEY);
  } catch {
    // storage blockerad — fliken behåller ändå sitt lås
  }
}

// Bara för tester: glöm flikens lås (motsvarar en omladdning).
export function __resetTabTeamIdForTests() {
  tabTeamId = null;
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
  customEditions: 'produlog-custom-editions', // Custom-studions recept: zoner per ursprungsprodukt + recept per sparad edition
  userTemplates: 'produlog-user-templates',
  catalogs: 'produlog-catalogs', // per-brand catalog registry (list + names + active id)
  assistant: 'produlog-assistant', // Kaisa chat thread (sessionStorage, snapshot-stripped)
};

// Strip any `ws-<id>-` prefix from a store_key. Used by cloudStorage so
// cloud rows always have clean base keys — team_id is the isolation axis.
export function stripWsPrefix(key) {
  return key.replace(/^ws-[^-]+-/, '');
}

// ── Multi-catalog support ──────────────────────────────────────────────────
// A brand (team) can hold several catalogs. The active catalog id is stored
// per-team (under the ws- prefix). A null/'default' id maps to the LEGACY
// unsuffixed catalog key, so pre-existing single-catalog data is never migrated
// or moved — the default catalog IS the old row. Extra catalogs append
// `::cat-<id>`; the `::` survives stripWsPrefix (only the ws- prefix is stripped),
// so each catalog becomes its own user_data row keyed by (team_id, store_key).
export const ACTIVE_CATALOG_KEY = 'produlog-active-catalog-id';

export function getActiveCatalogId() {
  if (isDemoContext()) return null;
  try {
    return localStorage.getItem(wsKey(ACTIVE_CATALOG_KEY)) || null;
  } catch {
    return null;
  }
}

// Catalog storage key for an EXPLICIT team + catalog (used at boot, where the
// active team id is known before the store modules finish hydrating).
export function catalogKeyForTeam(teamId, catalogId) {
  const base = teamId ? `ws-${teamId}-${BASE_KEYS.catalog}` : BASE_KEYS.catalog;
  return (!catalogId || catalogId === 'default') ? base : `${base}::cat-${catalogId}`;
}

// Catalog storage key for the currently active team + active catalog. Equals
// wsKey(BASE_KEYS.catalog) exactly when no extra catalog is selected (back-compat).
export function catalogKey() {
  const base = wsKey(BASE_KEYS.catalog);
  const id = getActiveCatalogId();
  return (!id || id === 'default') ? base : `${base}::cat-${id}`;
}

// Backwards-compat alias expected by older imports. Kept so the first-gen
// workspaceMigration module continues to type-check during the transition.
export const WORKSPACES_REGISTRY_KEY = LEGACY_WORKSPACES_REGISTRY_KEY;
