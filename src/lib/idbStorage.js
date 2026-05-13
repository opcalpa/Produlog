// IndexedDB-backed storage for stores that can grow past the ~5-10MB
// localStorage cap (notably useImageStore — base64 uploads add up fast).
//
// Wraps idb-keyval with two extras:
//  - silent error handling (storage failures shouldn't crash the app)
//  - one-shot migration: if a localStorage entry exists for the same key,
//    copy it to IndexedDB and clear localStorage on the first read.

import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';

export async function read(key) {
  try {
    const fromIdb = await idbGet(key);
    if (fromIdb !== undefined) return fromIdb;
  } catch { /* ignore */ }

  // Migration from legacy localStorage
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Best-effort write — even if it fails we still return the data so the
      // app boots; next save attempt will retry the IDB write.
      try { await idbSet(key, parsed); } catch { /* ignore */ }
      try { localStorage.removeItem(key); } catch { /* ignore */ }
      return parsed;
    }
  } catch { /* ignore */ }

  return null;
}

export async function write(key, value) {
  try {
    await idbSet(key, value);
    // Ensure no stale localStorage shadow is left to confuse the migration on
    // the next read.
    try { localStorage.removeItem(key); } catch { /* ignore */ }
    return true;
  } catch {
    return false;
  }
}

export async function remove(key) {
  try { await idbDel(key); } catch { /* ignore */ }
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
