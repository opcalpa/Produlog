// Gästens arbete i ett demovarumärke (kort demo-says-what-is-kept, UX-ronden 2026-12-07).
//
// Två regler:
//   1. En omladdning tappar ingenting. Tabell och profil seedades förr om vid varje
//      omladdning, medan katalogen behölls: namnbytet försvann och mallen stod kvar.
//      Nu skrivs seeden till disk när ett varumärke VÄLJS, med en stämpel, och en
//      omladdning i samma varumärke läser det som ligger där.
//   2. Ett byte av demovarumärke går att ångra. Bytet är en omladdning, så det som
//      kastas läggs i sessionStorage före bytet och kan skrivas tillbaka därifrån.
//
// Demovarumärkena delar de oprefixade nycklarna (workspaceKey.js), så nycklarna
// nedan är basnycklarna.
import { BASE_KEYS } from './workspaceKey';
import { TABLE_PERSIST_KEYS } from './cloudMerge';

export const DEMO_WORK_SEED_KEY = 'produlog-demo-work-seed';
const DEMO_WORK_SIG_KEY = 'produlog-demo-work-sig';
export const DEMO_UNDO_KEY = 'produlog-demo-undo';
const UNDO_MAX_AGE_MS = 2 * 60 * 1000;

const KEYS = () => [BASE_KEYS.table, BASE_KEYS.profile, BASE_KEYS.catalog];

function get(k) { try { return localStorage.getItem(k); } catch { return null; } }
function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* full disk */ } }

/** Liten, stabil signatur av en sträng (djb2), för att se om något ändrats. */
export function signature(text = '') {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length}:${h >>> 0}`;
}

function workSignature() {
  return signature(`${get(BASE_KEYS.table) || ''}\u0000${get(BASE_KEYS.profile) || ''}`);
}

/**
 * Ett demovarumärke VÄLJS: skriv tabellen och profilen som seeden gav till disk och
 * stämpla dem med varumärket. Tar storarnas nuvarande läge (just seedat).
 */
export function writeDemoSeedToDisk(id, tableState, profileState) {
  if (tableState) {
    const data = {};
    for (const k of TABLE_PERSIST_KEYS) data[k] = tableState[k];
    put(BASE_KEYS.table, JSON.stringify(data));
  }
  if (profileState) {
    const data = {};
    for (const [k, v] of Object.entries(profileState)) if (typeof v !== 'function') data[k] = v;
    put(BASE_KEYS.profile, JSON.stringify(data));
  }
  put(DEMO_WORK_SEED_KEY, id);
  put(DEMO_WORK_SIG_KEY, workSignature());
}

/** Hör tabellen och profilen på disk till det här demovarumärket? */
export function demoWorkBelongsTo(id) {
  return !!id && get(DEMO_WORK_SEED_KEY) === id;
}

/** Har gästen ändrat något i det här demovarumärket sedan det valdes? */
export function demoWorkIsDirty(id) {
  if (!demoWorkBelongsTo(id)) return false;
  if (get(DEMO_WORK_SIG_KEY) !== workSignature()) return true;
  // Katalogens stämpel når disken först vid gästens första ändring (applyGuestSeed).
  try { return JSON.parse(get(BASE_KEYS.catalog) || 'null')?.guestSeedId === id; } catch { return false; }
}

/** Före ett byte: lägg undan det som kastas, bara om något är ändrat. */
export function stashDemoWorkBeforeSwitch(fromId, label) {
  if (!demoWorkIsDirty(fromId)) { clearDemoUndo(); return false; }
  const keys = {};
  for (const k of KEYS()) keys[k] = get(k);
  try {
    sessionStorage.setItem(DEMO_UNDO_KEY, JSON.stringify({ fromId, label, at: Date.now(), keys, sig: get(DEMO_WORK_SIG_KEY) }));
    return true;
  } catch { return false; }
}

/** Det som går att ångra efter ett byte, eller null. */
export function readDemoUndo(now = Date.now()) {
  try {
    const u = JSON.parse(sessionStorage.getItem(DEMO_UNDO_KEY) || 'null');
    if (!u || now - (u.at || 0) > UNDO_MAX_AGE_MS) return null;
    return u;
  } catch { return null; }
}

export function clearDemoUndo() {
  try { sessionStorage.removeItem(DEMO_UNDO_KEY); } catch { /* ignore */ }
}

/** Ångra: skriv tillbaka det förra varumärkets arbete. Anroparen laddar om. */
export function applyDemoUndo() {
  const u = readDemoUndo();
  if (!u) return null;
  for (const [k, v] of Object.entries(u.keys || {})) put(k, v);
  put(DEMO_WORK_SEED_KEY, u.fromId);
  if (u.sig) put(DEMO_WORK_SIG_KEY, u.sig);
  clearDemoUndo();
  return u.fromId;
}
