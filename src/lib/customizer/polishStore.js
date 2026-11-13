// Kort custom-ai-picture-never-replaces-the-design (Calle 2026-11-12: "nu ligger inga tidigare
// AI-genereringar kvar?!"): the AI pictures of a design survive a reload. A version is a picture
// and nothing more (Calle: "ok ifall AI-versionerna sparas endast som icke redigerbar bild"):
// the picture, a thumbnail, when, and the key of the design it was made from. They are too big
// for localStorage, so IndexedDB, one entry per design. Calle 2026-11-12: "jag hittar inte min
// första ai bild längre, får bara 3 bilder plats" → keep them all (a cap only against runaway).

import { wsKey } from '../workspaceKey.js';

const DB = 'produlog-custom';
const STORE = 'polishes';
export const KEEP_POLISHES = 24;

function open() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no-idb')); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const out = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(out?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

/** What is kept of a version: plain data, the picture as a JPEG data URL. */
export function toStored(p) {
  if (!p) return null;
  let src = p.src || '';
  if (!src && p.img?.toDataURL) { try { src = p.img.toDataURL('image/jpeg', 0.92); } catch { src = ''; } }
  if (!src) return null;
  return { id: p.id, n: p.n, thumb: p.thumb, key: p.key, src, frame: p.frame || null, warn: !!p.warn, size: p.size || '', model: p.model || '', at: p.at || Date.now(), forced: !!p.forced };
}

/** Save the newest KEEP_POLISHES of a design; failures are silent (the pictures are a convenience). */
export async function savePolishes(designId, list) {
  if (!designId) return;
  const rows = (list || []).slice(0, KEEP_POLISHES).map(toStored).filter(Boolean);
  try { await run('readwrite', (st) => (rows.length ? st.put(rows, designId) : st.delete(designId))); } catch { /* private window, blocked storage */ }
}

/** The stored versions of a design, each with an <img> ready to draw. */
export async function loadPolishes(designId) {
  if (!designId) return [];
  let rows = [];
  try { rows = (await run('readonly', (st) => st.get(designId))) || []; } catch { return []; }
  const load = (r) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ ...r, img });
    img.onerror = () => resolve(null);
    img.src = r.src;
  });
  return (await Promise.all(rows.map(load))).filter(Boolean);
}

/**
 * Kort custom-ai-pictures-belong-to-the-brand: whose drawer the pictures are in. A brand (signed in,
 * or a guest's own brand) has its workspace prefix; the unprefixed demo is split per demo brand, and a
 * guest without one gets its own drawer, so a picture never shows up under another brand or account.
 */
export function polishScope(isDemo, { prefix = wsKey(''), demoBrand } = {}) {
  if (prefix) return prefix;
  if (!isDemo) return 'base';
  let brand = demoBrand;
  if (brand === undefined) { try { brand = sessionStorage.getItem('produlog-demo-brand') || ''; } catch { brand = ''; } }
  return `demo-${brand || 'guest'}`;
}

export const polishOwnerKey = (scope, local) => `${scope}|${local}`;
