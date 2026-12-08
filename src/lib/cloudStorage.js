import { supabase } from './supabase'
import { getActiveWorkspaceId, stripWsPrefix } from './workspaceKey'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Cache user to avoid repeated auth calls
let cachedUser = null;
let userPromise = null;
// Access token cached synchronously so the beforeunload keepalive flush can
// authenticate without awaiting (you can't await inside beforeunload).
let cachedAccessToken = null;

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
  cachedAccessToken = session?.access_token || null;
});

// Active team id is read lazily at each call — cheap synchronous localStorage
// lookup, but dynamic so a future team switcher takes effect without needing
// module-level state here.
function getTeamId() {
  return getActiveWorkspaceId();
}

// Optimistic-concurrency bookkeeping: the updated_at we last saw for each
// (team, store_key). Set on load and on our own successful writes. A write is
// only allowed to overwrite the cloud row if it hasn't advanced past this — so
// a second session can no longer silently clobber a newer snapshot. No schema
// change needed: the guard rides the existing updated_at column.
const lastKnownUpdatedAt = {};   // "teamId::cleanKey" -> ISO string
function ccKey(teamId, cleanKey) { return teamId + '::' + cleanKey; }

// Vilken molnversion DEN HÄR datorn senast skrev eller tog emot, sparad över omstart
// (kort cloud-older-local-overwrites-newer). Vid start: skiljer sig molnets
// updated_at från märket har en annan dator sparat sedan dess, och då ska molnet
// vinna över den lokala kopian. Jämförelsen är likhet, inte "större än", så att
// två datorers olika klockor inte spelar roll. Saknas märket (en dator som inte
// startat sedan detta byggdes) gäller det gamla: lokalt vinner, och märket sätts
// vid första sparningen.
const SYNC_MARK_PREFIX = 'produlog-synced-at::';
function writeSyncMark(key, at) {
  try { localStorage.setItem(SYNC_MARK_PREFIX + key, at); } catch { /* best effort */ }
}
function readSyncMark(key) {
  try { return localStorage.getItem(SYNC_MARK_PREFIX + key); } catch { return null; }
}
function rememberWrite(key, at) {
  lastKnownUpdatedAt[key] = at;
  writeSyncMark(key, at);
}

/** Har en annan dator sparat den här nyckeln sedan den här datorn senast synkade? Anropas efter loadStoreForTeam. */
export function cloudChangedElsewhere(teamId, storeKey) {
  const key = ccKey(teamId, stripWsPrefix(storeKey));
  const cloudAt = lastKnownUpdatedAt[key];
  const mark = readSyncMark(key);
  return !!(cloudAt && mark && cloudAt !== mark);
}

/** Den här datorn har tagit emot molnets version: märket följer med. */
export function markAdoptedFromCloud(teamId, storeKey) {
  const key = ccKey(teamId, stripWsPrefix(storeKey));
  if (lastKnownUpdatedAt[key]) writeSyncMark(key, lastKnownUpdatedAt[key]);
}

const BACKUP_PREFIX = 'produlog-backup::';
const BACKUP_DAYS = 7;
/** Lägg undan den lokala kopian som molnet ersatte, i sju dagar. */
export function stashLocalCopy(storeKey, raw) {
  try { localStorage.setItem(BACKUP_PREFIX + storeKey, JSON.stringify({ at: Date.now(), raw })); } catch { /* full disk: inget att göra */ }
}
/** Ta bort undanlagda kopior äldre än sju dagar. */
export function pruneLocalCopies(now = Date.now()) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(BACKUP_PREFIX)) continue;
      let at = 0;
      try { at = JSON.parse(localStorage.getItem(k))?.at || 0; } catch { /* trasig: städa */ }
      if (now - at > BACKUP_DAYS * 86400000) localStorage.removeItem(k);
    }
  } catch { /* best effort */ }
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
    .select('data, updated_at')
    .eq('team_id', teamId)
    .eq('store_key', cleanKey)
    .maybeSingle()

  if (error) return null;
  if (data?.updated_at) lastKnownUpdatedAt[ccKey(teamId, cleanKey)] = data.updated_at;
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

// Concurrency-conflict pub/sub. Fires when a write was refused because the
// cloud already holds a newer snapshot, so the app can offer a reload/reconcile
// instead of silently losing the other session's data.
const conflictListeners = new Set();
export function subscribeSaveConflict(listener) {
  conflictListeners.add(listener);
  return () => conflictListeners.delete(listener);
}
function notifyConflict(storeKey) {
  conflictListeners.forEach((fn) => { try { fn(storeKey); } catch { /* listener threw */ } });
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

// A concurrency CONFLICT is not a failed save — the local write landed, the
// cloud just holds a newer snapshot. Surface it as its own calm "reload to
// sync" state, never the red "Save failed" (which reads as data loss and is the
// single biggest trust-killer users reported). Settles the in-flight counter
// like markDone so the counter never sticks.
function markConflict(storeKey) {
  if (inFlight[storeKey]) {
    delete inFlight[storeKey];
    inFlightCount = Math.max(0, inFlightCount - 1);
  }
  saveState = 'conflict';
  emitStatus();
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

// Debounced save — batches rapid updates
const saveTimers = {};
const pendingSaves = {};
const retryCounts = {};
const MAX_RETRIES = 4;

// TWO different questions, deliberately kept apart — conflating them cost us a
// regression on 2026-08-25 that only the e2e suite surfaced.
//
// 1. "Is a write still coming?" — a timer is armed or a request is in flight.
//    Waiting helps, so switchCatalog/BrandSwitcher drain on this before they
//    reload, and it is what may legitimately block an unload with a prompt.
export function hasPendingSaves() {
  return inFlightCount > 0 || Object.keys(saveTimers).length > 0;
}

// 2. "Is there work that never reached the cloud?" — a payload survives its
//    write on two paths (a flush that hit a transient error, and a runSave that
//    gave up after MAX_RETRIES) and on BOTH the timer is gone and the counter
//    has settled. This is the work most at risk, and the exit beacon must fire
//    for it.
//
//    It must NOT gate the unload prompt as well: a payload that has given up
//    stays here for the rest of the session, so blocking on it would nag the
//    user on every navigation forever — and switchCatalog reloads THROUGH this
//    guard, so a single failed save would silently leave the editor showing the
//    old catalog. Beaconing costs nothing and can still rescue the data;
//    blocking cannot.
export function hasUnsavedPayloads() {
  return Object.keys(pendingSaves).length > 0;
}

// Perform one team-scoped write with optimistic concurrency.
// Returns 'ok' | 'conflict' | 'error'.
async function writeUserData(user, teamId, cleanKey, data) {
  const now = new Date().toISOString();
  const key = ccKey(teamId, cleanKey);
  const known = lastKnownUpdatedAt[key];

  if (known) {
    // Guarded UPDATE: only lands if the cloud row hasn't advanced past what we
    // last saw. This is atomic in Postgres, so there's no read-modify-write
    // race — a concurrent newer write makes this match 0 rows.
    const { data: rows, error } = await supabase
      .from('user_data')
      .update({ data, updated_at: now })
      .eq('team_id', teamId)
      .eq('store_key', cleanKey)
      .lte('updated_at', known)
      .select('updated_at');
    if (error) return 'error';
    if (rows && rows.length === 1) {
      rememberWrite(key, now);
      return 'ok';
    }
    // 0 rows: either the row is newer (conflict) or it no longer exists.
    const { data: cur, error: readErr } = await supabase
      .from('user_data')
      .select('updated_at')
      .eq('team_id', teamId)
      .eq('store_key', cleanKey)
      .maybeSingle();
    if (readErr) return 'error';
    if (cur?.updated_at) {
      // Diagnostic: log the baseline-vs-cloud gap so a recurring FALSE conflict
      // (cloud advanced within one session with no other device) is traceable.
      // A large/legit gap = real multi-device edit; a tiny gap right after an
      // exit-beacon = the stale-baseline bug this session also fixes.
      console.warn('[cloudStorage] conflict', cleanKey, '· baseline', known, '· cloud', cur.updated_at);
      return 'conflict';   // newer snapshot exists — don't clobber
    }
    // Row vanished — fall through to (re)create it.
  }

  // No prior snapshot this session (fresh store) or the row was absent — upsert
  // to create it.
  const { error } = await supabase
    .from('user_data')
    .upsert({
      user_id: user.id,
      team_id: teamId,
      store_key: cleanKey,
      data,
      updated_at: now,
    }, { onConflict: 'team_id,store_key' });
  if (error) return 'error';
  rememberWrite(key, now);
  return 'ok';
}

export async function saveStore(storeKey, storeData) {
  pendingSaves[storeKey] = storeData;   // payload stays until a write SUCCEEDS
  retryCounts[storeKey] = 0;            // a fresh edit resets the retry budget
  markSaving(storeKey);

  if (saveTimers[storeKey]) clearTimeout(saveTimers[storeKey]);
  saveTimers[storeKey] = setTimeout(() => { runSave(storeKey); }, 1000); // 1s debounce
}

async function runSave(storeKey) {
  delete saveTimers[storeKey];
  const data = pendingSaves[storeKey];
  if (data === undefined) { markDone(storeKey, true); return; }

  let result = 'ok';
  try {
    const user = await getUser();
    // Guest / signed-out: nothing persists. Settle so the counter doesn't stick.
    if (!user) { delete pendingSaves[storeKey]; delete retryCounts[storeKey]; markDone(storeKey, true); return; }

    const cleanKey = stripWsPrefix(storeKey);

    if (user.email === 'demo@getprodulog.com') {
      // Demo account writes only to the public demo_data table (single-writer,
      // low stakes) — plain upsert, no concurrency guard.
      const { error } = await supabase
        .from('demo_data')
        .upsert({ store_key: cleanKey, data, updated_at: new Date().toISOString() }, { onConflict: 'store_key' });
      result = error ? 'error' : 'ok';
    } else {
      const teamId = getTeamId();
      if (!teamId) { delete pendingSaves[storeKey]; delete retryCounts[storeKey]; markDone(storeKey, true); return; }
      result = await writeUserData(user, teamId, cleanKey, data);
    }
  } catch (e) {
    result = 'error';
    console.warn('[cloudStorage] Save failed:', e?.message);
  }

  if (result === 'ok') {
    delete pendingSaves[storeKey];
    delete retryCounts[storeKey];
    markDone(storeKey, true);
    return;
  }

  if (result === 'conflict') {
    // A newer cloud snapshot exists — refuse to overwrite it (no clobber, no
    // infinite retry). Signal so the app can reload/reconcile.
    delete pendingSaves[storeKey];
    delete retryCounts[storeKey];
    console.warn('[cloudStorage] Save skipped for', storeKey, '— cloud has a newer version. Reload to reconcile.');
    notifyConflict(storeKey);
    markConflict(storeKey);
    return;
  }

  // Transient error → keep the payload and retry with bounded exponential
  // backoff. This is the fix for silently dropped saves on flaky connections.
  const n = (retryCounts[storeKey] || 0) + 1;
  retryCounts[storeKey] = n;
  if (n > MAX_RETRIES) {
    console.warn('[cloudStorage] Save giving up after', MAX_RETRIES, 'retries:', storeKey);
    markDone(storeKey, false);   // payload stays in pendingSaves for a later flush/edit
    return;
  }
  const delay = Math.min(1000 * 2 ** n, 15000);
  saveTimers[storeKey] = setTimeout(() => { runSave(storeKey); }, delay); // stays "in flight"
}

// Flush any debounced saves immediately. Call this before destructive
// navigation (brand switch, logout, reload) so the user doesn't lose the
// last typed changes to the 1-second debounce window.
export async function flushPendingSaves() {
  const keys = new Set([...Object.keys(saveTimers), ...Object.keys(pendingSaves)]);
  if (keys.size === 0) return;

  const user = await getUser();
  if (!user) {
    for (const key of keys) {
      if (saveTimers[key]) clearTimeout(saveTimers[key]);
      delete saveTimers[key];
      delete pendingSaves[key];
      delete retryCounts[key];
      markDone(key, true);
    }
    return;
  }

  for (const storeKey of keys) {
    if (saveTimers[storeKey]) clearTimeout(saveTimers[storeKey]);
    delete saveTimers[storeKey];
    const data = pendingSaves[storeKey];
    if (data === undefined) { markDone(storeKey, true); continue; }

    const cleanKey = stripWsPrefix(storeKey);
    try {
      let result;
      if (user.email === 'demo@getprodulog.com') {
        const { error } = await supabase.from('demo_data').upsert(
          { store_key: cleanKey, data, updated_at: new Date().toISOString() },
          { onConflict: 'store_key' });
        result = error ? 'error' : 'ok';
      } else {
        const teamId = getTeamId();
        if (!teamId) { delete pendingSaves[storeKey]; markDone(storeKey, true); continue; }
        result = await writeUserData(user, teamId, cleanKey, data);
      }
      if (result === 'ok') { delete pendingSaves[storeKey]; delete retryCounts[storeKey]; markDone(storeKey, true); }
      else if (result === 'conflict') { delete pendingSaves[storeKey]; delete retryCounts[storeKey]; notifyConflict(storeKey); markDone(storeKey, false); }
      else { markDone(storeKey, false); } // keep payload on transient error
    } catch (e) {
      console.warn('[cloudStorage] flush failed:', e?.message);
      markDone(storeKey, false);
    }
  }
}

// Keepalive exit-flush. An async flush can't complete inside beforeunload, so
// the last ≤1s debounced edit used to be lost on close/reload. keepalive:true
// fetches survive the unload (like sendBeacon, but they can carry the auth
// headers Supabase REST needs). Blind upsert is acceptable for the single
// last-edit-on-exit; the guarded path above covers steady-state concurrency.
function sendExitBeacons() {
  const keys = Object.keys(pendingSaves);
  if (!keys.length || !cachedUser || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  const isDemo = cachedUser.email === 'demo@getprodulog.com';
  const token = cachedAccessToken || SUPABASE_ANON_KEY;

  for (const storeKey of keys) {
    const data = pendingSaves[storeKey];
    if (data === undefined) continue;
    const cleanKey = stripWsPrefix(storeKey);
    const now = new Date().toISOString();

    let table, onConflict, row;
    if (isDemo) {
      table = 'demo_data';
      onConflict = 'store_key';
      row = { store_key: cleanKey, data, updated_at: now };
    } else {
      const teamId = getTeamId();
      if (!teamId) continue;
      table = 'user_data';
      onConflict = 'team_id,store_key';
      row = { user_id: cachedUser.id, team_id: teamId, store_key: cleanKey, data, updated_at: now };
    }

    try {
      fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=${onConflict}`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify([row]),
      });
      // This beacon advances the cloud row's updated_at to `now`. If the page
      // SURVIVES (a cancelled reload — e.g. a blocked catalog-switch, or the user
      // dismissing the "leave site?" prompt), the in-memory baseline would still
      // hold the OLD updated_at, so the next guarded save reads cloud-is-newer
      // and shows a FALSE "Reload to sync". Advance the baseline to match what we
      // just wrote so a surviving session stays consistent (P3 root cause).
      // Bara minnet, inte märket på disk: om beaconen kom fram vet vi inte. Kom den
      // fram blir molnet != märket vid nästa start och molnet (= samma data) tas;
      // kom den inte fram är molnet == märket och det lokala vinner, som det ska.
      if (!isDemo && row.team_id) lastKnownUpdatedAt[ccKey(row.team_id, cleanKey)] = now;
    } catch { /* best effort on exit */ }
  }
}

// Best-effort save-on-exit. If a logged-in user closes/reloads with writes
// still inside the 1s debounce window, flush them via keepalive fetch and warn
// so changes aren't lost. Guests never reach here (cachedUser is null).
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (!cachedUser) return;
    // Always try to rescue whatever never landed — including a payload that has
    // exhausted its retries, which is precisely the work the user would lose.
    if (hasPendingSaves() || hasUnsavedPayloads()) sendExitBeacons();
    // Only interrupt the user when a write is genuinely still on its way.
    if (hasPendingSaves()) {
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
    .select('data, updated_at')
    .eq('team_id', teamId)
    .eq('store_key', cleanKey)
    .maybeSingle()

  if (error) return null;
  if (data?.updated_at) lastKnownUpdatedAt[ccKey(teamId, cleanKey)] = data.updated_at;
  return data?.data || null;
}
