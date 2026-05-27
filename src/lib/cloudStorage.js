import { supabase } from './supabase'
import { getActiveWorkspaceId, stripWsPrefix } from './workspaceKey'

// Cache user to avoid repeated auth calls
let cachedUser = null;
let userPromise = null;

async function getUser() {
  if (cachedUser) return cachedUser;
  if (userPromise) return userPromise;
  userPromise = supabase.auth.getUser().then(({ data }) => {
    cachedUser = data?.user || null;
    userPromise = null;
    return cachedUser;
  }).catch(() => {
    userPromise = null;
    return null;
  });
  return userPromise;
}

// Listen for auth changes to update cache
supabase.auth.onAuthStateChange((event, session) => {
  cachedUser = session?.user || null;
});

// Active team id is read lazily at each call — cheap synchronous localStorage
// lookup, but dynamic so a future team switcher takes effect without needing
// module-level state here.
function getTeamId() {
  return getActiveWorkspaceId();
}

export async function loadStore(storeKey) {
  const user = await getUser();
  if (!user) return null;

  const teamId = getTeamId();
  if (!teamId) return null;

  // Cloud rows always use the clean base key — team_id is the isolation.
  const cleanKey = stripWsPrefix(storeKey);

  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('team_id', teamId)
    .eq('store_key', cleanKey)
    .maybeSingle()

  if (error) return null;
  return data?.data || null;
}

// ---- Save-status tracking (pub/sub for the app-bar indicator) ----------
// State is derived from the debounce machinery below: a key is "in flight"
// from the moment a save is queued until its write resolves. The indicator
// reads this via useSyncExternalStore — see src/hooks/useSaveStatus.js.
let saveState = 'idle';          // 'idle' | 'saving' | 'saved' | 'error'
let lastSavedAt = null;          // ms epoch of the last successful write
let inFlightCount = 0;           // keys currently queued or writing
const inFlight = {};             // storeKey -> true while in flight
const statusListeners = new Set();
let statusSnapshot = { state: 'idle', lastSavedAt: null };

function emitStatus() {
  statusSnapshot = { state: saveState, lastSavedAt };
  statusListeners.forEach((fn) => { try { fn(); } catch { /* listener threw */ } });
}

export function subscribeSaveStatus(listener) {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

// Stable reference between changes — required by useSyncExternalStore.
export function getSaveStatusSnapshot() {
  return statusSnapshot;
}

function markSaving(storeKey) {
  if (!inFlight[storeKey]) {
    inFlight[storeKey] = true;
    inFlightCount += 1;
  }
  if (saveState !== 'saving') {
    saveState = 'saving';
    emitStatus();
  }
}

function markDone(storeKey, ok) {
  if (inFlight[storeKey]) {
    delete inFlight[storeKey];
    inFlightCount = Math.max(0, inFlightCount - 1);
  }
  if (!ok) {
    saveState = 'error';
    emitStatus();
    return;
  }
  // Only settle to "saved" once every queued key has flushed, so rapid
  // multi-store edits don't flicker saved→saving→saved.
  if (inFlightCount === 0) {
    lastSavedAt = Date.now();
    saveState = 'saved';
    emitStatus();
  }
}

// Are there writes that haven't reached Supabase yet? Used by the
// beforeunload guard. Synchronous on purpose (no awaiting auth).
export function hasPendingSaves() {
  return inFlightCount > 0 || Object.keys(saveTimers).length > 0;
}

// Debounced save — batches rapid updates
const saveTimers = {};
const pendingSaves = {};

export async function saveStore(storeKey, storeData) {
  pendingSaves[storeKey] = storeData;
  markSaving(storeKey);

  if (saveTimers[storeKey]) clearTimeout(saveTimers[storeKey]);

  saveTimers[storeKey] = setTimeout(async () => {
    const data = pendingSaves[storeKey];
    delete pendingSaves[storeKey];
    delete saveTimers[storeKey];

    let ok = true;
    try {
      const user = await getUser();
      // Guest / signed-out: nothing persists. Treat as settled (the
      // indicator is hidden for guests anyway) so the counter doesn't stick.
      if (!user) return;

      const cleanKey = stripWsPrefix(storeKey);

      // Demo account writes ONLY to the public demo_data table — it never
      // has a workspace, so it doesn't participate in team-scoped storage.
      if (user.email === 'demo@getprodulog.com') {
        const { error } = await supabase
          .from('demo_data')
          .upsert({
            store_key: cleanKey,
            data,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'store_key' });
        if (error) ok = false;
        return;
      }

      const teamId = getTeamId();
      if (!teamId) return;

      const { error } = await supabase
        .from('user_data')
        .upsert({
          user_id: user.id,
          team_id: teamId,
          store_key: cleanKey,
          data,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'team_id,store_key' });
      if (error) ok = false;
    } catch (e) {
      ok = false;
      console.warn('[cloudStorage] Save failed:', e.message);
    } finally {
      markDone(storeKey, ok);
    }
  }, 1000); // 1 second debounce
}

// Flush any debounced saves immediately. Call this before destructive
// navigation (brand switch, logout, reload) so the user doesn't lose the
// last typed changes to the 1-second debounce window.
export async function flushPendingSaves() {
  const keys = Object.keys(saveTimers);
  if (keys.length === 0) return;

  const user = await getUser();
  if (!user) {
    // Clear timers so they don't fire stale data after reload.
    for (const key of keys) {
      clearTimeout(saveTimers[key]);
      delete saveTimers[key];
      delete pendingSaves[key];
      markDone(key, true);
    }
    return;
  }

  const writes = [];
  const processedKeys = [];
  for (const storeKey of keys) {
    clearTimeout(saveTimers[storeKey]);
    const data = pendingSaves[storeKey];
    delete saveTimers[storeKey];
    delete pendingSaves[storeKey];
    processedKeys.push(storeKey);

    const cleanKey = stripWsPrefix(storeKey);
    const teamId = getTeamId();

    if (user.email === 'demo@getprodulog.com') {
      writes.push(
        supabase.from('demo_data').upsert(
          { store_key: cleanKey, data, updated_at: new Date().toISOString() },
          { onConflict: 'store_key' }
        )
      );
      continue;
    }

    if (!teamId) continue;
    writes.push(
      supabase.from('user_data').upsert(
        {
          user_id: user.id,
          team_id: teamId,
          store_key: cleanKey,
          data,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'team_id,store_key' }
      )
    );
  }

  try {
    await Promise.all(writes);
    processedKeys.forEach((k) => markDone(k, true));
  } catch (e) {
    console.warn('[cloudStorage] flush failed:', e?.message);
    processedKeys.forEach((k) => markDone(k, false));
  }
}

// Best-effort save-on-exit. If a logged-in user closes/reloads with writes
// still inside the 1s debounce window, flush them and warn so changes aren't
// lost. Guests never reach here (cachedUser is null), so the demo never nags.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (cachedUser && hasPendingSaves()) {
      flushPendingSaves();
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

// Team-scoped loader that bypasses the active-workspace lookup — used by
// App bootstrap when it needs to load data for a specific team before the
// active id is finalized.
export async function loadStoreForTeam(teamId, storeKey) {
  const user = await getUser();
  if (!user) return null;
  if (!teamId) return null;

  const cleanKey = stripWsPrefix(storeKey);

  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('team_id', teamId)
    .eq('store_key', cleanKey)
    .maybeSingle()

  if (error) return null;
  return data?.data || null;
}
