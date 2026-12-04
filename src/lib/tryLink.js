// Provlänken (kort `plg-try-link`, Fable-dom 2026-11-06).
//
// En delningslänk vars ögonblicksbild hydreras in i MOTTAGARENS eget
// gästvarumärke i stället för att visas som läsrum, och som sedan går dit
// avsändaren pekade (t.ex. studion med en viss produkt öppen). Ingen
// inläsning, ingen väntan, ingen IP-kvot, inget konto.
//
// 🔑 TVÅ STEG MED EN OMLADDNING EMELLAN. Alla stores läser sitt utrymme vid
// modulstart. Skrev vi ögonblicksbilden direkt hade allt som INTE finns i den
// (demots adress, en annan butiks recept) följt med från utrymmet besökaren
// stod i. Steg 1 skapar ett tomt eget varumärke och laddar om; steg 2 skriver
// in länken i det, när varje store har startat tomt i rätt utrymme.
//
// Allt skrivs via publika store-actions (skyddsräcke 1), samma som
// restoreIngestSnapshot: loadSeedTable, loadCatalogState, setField, setPrefs,
// loadSeedFolders, rememberForOrigin.
import useTableStore from '../store/useTableStore';
import useProfileStore from '../store/useProfileStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useUiPrefsStore from '../store/useUiPrefsStore';
import useImageStore from '../store/useImageStore';
import useCustomStore from '../store/useCustomStore';
import { getGuestWorkspaceId } from './workspaceKey';
import { listGuestBrands, activateGuestBrand, startTryBrand } from './guestBrands';
import { markGuestWork } from './guestClaim';
import { getShareMeta, getSharedCatalog, brandSlug } from './shareCatalog';

const PENDING_KEY = 'pl-try-pending';

/** Where a try link may send its visitor: the app's own pages, nothing else. */
const ALLOWED = ['/', '/catalog', '/images', '/custom'];
export function safeTryNext(next) {
  const raw = String(next || '/');
  const [path, query = ''] = raw.split('?');
  if (!ALLOWED.includes(path)) return '/';
  const q = new URLSearchParams(query);
  const keep = new URLSearchParams();
  for (const k of ['row', 'via']) if (q.get(k)) keep.set(k, q.get(k).slice(0, 200));
  const qs = keep.toString();
  return qs ? `${path}?${qs}` : path;
}

const TRY_ID = /^[A-Za-z0-9_-]{4,80}$/;

/**
 * Kort try-link-redirect-not-shareable: the address the door lands on carries
 * `try=<id>`, so the address bar can be copied and sent on. `row=13` alone
 * means row 13 in whatever brand the next browser happens to hold (mätt
 * 2026-11-13: handtvålar; 2026-12-04: en tom studio).
 */
export function withTryId(next, id) {
  if (!TRY_ID.test(String(id || ''))) return next;
  const [path, query = ''] = String(next || '/').split('?');
  const q = new URLSearchParams(query);
  q.set('try', id);
  return `${path}?${q.toString()}`;
}

/**
 * An address with `?try=<id>` opened in a browser whose active brand is not
 * that link's copy: the door address to go through first, else null.
 */
export function tryDoorFor(search, activeSid) {
  const id = new URLSearchParams(search || '').get('try');
  if (!id || !TRY_ID.test(id) || id === activeSid) return null;
  return `/demo/try/${encodeURIComponent(id)}`;
}

/** The id in /demo/try/<id>, or null. */
export function tryIdFromPath(pathname) {
  const m = String(pathname || '').match(/^\/demo\/try\/([A-Za-z0-9_-]{4,80})\/?$/);
  return m ? m[1] : null;
}

function hostOf(snapshot, title) {
  const site = snapshot?.profile?.websiteUrl || '';
  try { if (site) return new URL(/^https?:/i.test(site) ? site : `https://${site}`).hostname.replace(/^www\./i, ''); } catch { /* fall through */ }
  return brandSlug(snapshot?.profile?.brandName || title || '') || 'produlog';
}

function readPending() {
  try { return JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null'); } catch { return null; }
}

/** Write a share snapshot into the (fresh) active guest brand. */
export function applyTrySnapshot(snapshot) {
  if (snapshot?.table && Array.isArray(snapshot.table.rows)) useTableStore.getState().loadSeedTable(snapshot.table);
  if (snapshot?.catalog) useCatalogPageStore.getState().loadCatalogState(snapshot.catalog);
  if (snapshot?.profile) {
    const p = useProfileStore.getState();
    for (const [field, value] of Object.entries(snapshot.profile)) p.setField(field, value);
  }
  if (snapshot?.uiPrefs) useUiPrefsStore.getState().setPrefs(snapshot.uiPrefs);
  if (snapshot?.images?.folders) {
    // Own guest brand: the library is written under its ws-prefix (IDB), then
    // back to guest mode so nothing goes to a member's cloud.
    useImageStore.getState().loadSeedFolders(snapshot.images.folders);
    useImageStore.setState({ guestMode: true });
  }
  const recipes = snapshot?.custom?.byOrigin || {};
  for (const [rowId, entry] of Object.entries(recipes)) {
    if (entry?.recipe) useCustomStore.getState().rememberForOrigin(rowId, entry.recipe);
  }
}

/**
 * Run the door. Returns one of:
 *   { reload: true }                    → the caller reloads (step 1 done)
 *   { next: '/custom?row=…' }           → the caller navigates to /demo + next
 *   { error: 'password' | 'gone' | 'expired' | 'failed' }
 */
export async function runTryDoor(id, password = null) {
  const pending = readPending();

  // Step 2: an empty guest brand was made for this link and the page reloaded.
  if (pending?.id === id && pending.ws && pending.ws === getGuestWorkspaceId()) {
    let row;
    try { row = await getSharedCatalog(id, password || pending.password || null); } catch { return { error: 'failed' }; }
    if (!row?.snapshot) return { error: 'failed' };
    applyTrySnapshot(row.snapshot);
    try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
    markGuestWork('try', { sid: id });
    return { next: withTryId(safeTryNext(row.snapshot.try?.next), id) };
  }

  // Opened before in this browser: back to HER copy, her changes win.
  const known = listGuestBrands().find((b) => b.sid === id);
  if (known) {
    activateGuestBrand(known.id);
    return { next: withTryId(safeTryNext(known.next), id), reloadTo: true };
  }

  // Step 1: check the link, make an empty brand for it, reload into it.
  let meta;
  try { meta = await getShareMeta(id); } catch { return { error: 'failed' }; }
  // The RPC answers `row_exists` (mätt i prod 2026-11-06; kommentaren i getShareMeta
  // sa `exists`, och provlänken föll på det i första riktiga försöket).
  if (!(meta?.row_exists ?? meta?.exists)) return { error: 'gone' };
  if (meta.expired) return { error: 'expired' };
  let row;
  try { row = await getSharedCatalog(id, password); } catch { return { error: 'failed' }; }
  if (!row?.snapshot) return { error: meta.has_password ? 'password' : 'failed' };
  const next = safeTryNext(row.snapshot.try?.next);
  const entry = startTryBrand(hostOf(row.snapshot, meta.title), id, next);
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id, ws: entry.id, password: password || null })); } catch { /* ignore */ }
  return { reload: true };
}
