// The guest's work must survive signing up (guest-claim-on-signup).
//
// Measured 2026-08-25: the signup gate is 100 % hard (usePersist.gate throws
// GUEST_GATED), and there was no adoption path at all — `enterGuestMode`
// builds a sandbox, SIGNED_IN builds a fresh member workspace, and the two
// never meet. So "import my shop as a guest → sign up" ended in an EMPTY
// table. That is the worst possible place in the funnel to lose someone: they
// have just seen their own brand in a catalog, and the reward is nothing.
//
// How it works, and why this way:
//   • In demo context `getActiveWorkspaceId()` returns null, so the stores
//     already persist to the UNPREFIXED base keys (`produlog-data`, …). The
//     guest's work is therefore on disk — orphaned, not lost.
//   • Those same base keys can also hold stale pre-workspaces data from a
//     member who was never a guest. Copying that into a new account would be
//     worse than copying nothing, so a claim only happens when this marker
//     says a guest did REAL work recently.
//   • "Real work" = the guest brought their own products in (importData).
//     A pristine demo seed is never claimed: adopting an unfinished sample
//     catalog into someone's brand-new account is not a gift.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import useImageStore from '../store/useImageStore';
import { read as idbRead } from './idbStorage';
import { BASE_KEYS, getGuestWorkspaceId, GUEST_WORK_MAX_AGE_MS } from './workspaceKey';
import { touchGuestBrand } from './guestBrands';
import { USER, isSeedOwned, brandFieldOfProfileKey } from './brandSources';

const KEY = 'pl-guest-claim';
export const GUEST_CLAIM_KEY = KEY;
// Se GUEST_WORK_MAX_AGE_MS: 30 dagar sedan 2026-11-01 (var 24 h).
const MAX_AGE_MS = GUEST_WORK_MAX_AGE_MS;

// Brand identity the guest actually chose. Deliberately narrow — the demo
// seed's own identity fields must not ride along into a real account (the
// same leak that had to be fixed for the sample starter, loadSeedProfile).
const CLAIMABLE_PROFILE_FIELDS = ['brandName', 'companyName', 'websiteUrl', 'seasonTitle'];

// Det skörden hämtade ur HENNES butik (story, kontakt, kanaler), kort
// `guest-claim-drops-harvested-contact`. Mätt 2026-09-11: listan ovan flyttade bara
// fyra fält, så baksidans kontaktblock blev tomt i samma stund som gästen sparade.
// Här avgör källboken, inte en lista: ett fält följer med bara när dess ägare är
// en adress-import (`url`) eller hon själv (`user`). Demots fält har ingen sådan
// ägare (eller är seedens), så Majas Instagram stannar i demot.
const HARVESTED_PROFILE_KEYS = [
  'brandStory', 'tagline', 'brandImage',
  'email', 'phone', 'contacts',
  'companyAddress', 'addressLine2', 'postalCode', 'city', 'country',
  'instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest',
];

const hasValue = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');

/**
 * Vilka skördade fält i gästens profil som är hennes att ta med, och vem som äger dem.
 * Ren funktion: { values: { profilnyckel: värde }, owners: { ord: 'user' | källa } }.
 */
export function harvestedForClaim(profile = {}) {
  const fieldSources = profile?.brandFieldSources || {};
  const sources = Array.isArray(profile?.brandSources) ? profile.brandSources : [];
  const values = {};
  const owners = {};
  for (const key of HARVESTED_PROFILE_KEYS) {
    const value = profile?.[key];
    const word = brandFieldOfProfileKey(key);
    if (!word || !hasValue(value)) continue;
    if (isSeedOwned(word, fieldSources, value)) continue;
    const owner = fieldSources[word];
    if (owner === USER) { values[key] = value; owners[word] = USER; continue; }
    const src = owner ? sources.find((x) => x?.id === owner) : null;
    if (src?.kind !== 'url') continue;
    values[key] = value;
    owners[word] = src;
  }
  return { values, owners };
}

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null; // corrupt or blocked — treat as "nothing to claim"
  }
}

/**
 * VILKA nycklar gästens arbete ligger under.
 *
 * 🔑 Sedan `ingest-url-into-own-brand-not-over-demo` har en gäst som läst in
 * sin egen butik ett EGET utrymme (`ws-<guestId>-…`), medan demo-varumärkena
 * fortfarande ligger oprefixat. Att läsa BASE_KEYS rakt av — som den här filen
 * gjorde — hade fått registreringen att adoptera DEMOTS produkter i stället för
 * kundens egna. Exakt det signup-löftet inte får bryta.
 *
 * Id:t tas från claim-markören, inte från getGuestWorkspaceId(): claimen körs
 * EFTER registreringen, då sökvägen inte längre är /demo och den aktiva
 * workspace-pekaren redan pekar på det nya kontot.
 */
function guestKey(claim, baseKey) {
  const id = claim?.workspaceId;
  return id ? `ws-${id}-${baseKey}` : baseKey;
}

/** Record that a guest brought their own data in. Safe to call repeatedly. */
export function markGuestWork(kind, meta = {}) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      at: Date.now(), kind,
      // Vilket utrymme arbetet hamnade i — se guestKey ovan.
      workspaceId: getGuestWorkspaceId(),
      ...meta,
    }));
  } catch { /* storage blocked — the claim simply won't happen */ }
  touchGuestBrand();
}

/**
 * Hon kom tillbaka till sitt eget arbete: förnya både claimen och väljarens
 * ålder, så 30-dagarshorisonten räknas från senaste besöket. Rör ingenting om
 * det inte finns en giltig claim för JUST det här utrymmet — ett besök får
 * aldrig väcka en utgången eller främmande claim.
 */
export function refreshGuestWork() {
  const c = readGuestClaim();
  const id = getGuestWorkspaceId();
  if (!c || !id || c.workspaceId !== id) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...c, at: Date.now() }));
  } catch { /* storage blocked */ }
  touchGuestBrand(id);
}

export function readGuestClaim() {
  const c = readJson(KEY);
  if (!c || typeof c.at !== 'number') return null;
  if (Date.now() - c.at > MAX_AGE_MS) return null;
  return c;
}

/**
 * Is there real guest work on disk right now?
 *
 * The same question the claim asks at signup, asked earlier: before re-seeding
 * a demo brand over a sandbox. A guest who imported 24 products and then
 * reloaded used to get the 8-product sample back, because restoring the picked
 * brand re-ran the seed — their work was still on disk, just no longer on
 * screen (Cowork: "butiksimport i demo försvinner vid nästa navigering").
 *
 * Both halves are required: the marker proves a guest brought their OWN data in
 * recently, and the rows prove it is still there. The marker alone would let a
 * stale one-hour-old flag protect an empty table.
 */
export function hasClaimableGuestWork() {
  const claim = readGuestClaim();
  if (!claim) return false;
  const table = readJson(guestKey(claim, BASE_KEYS.table));
  return Array.isArray(table?.rows) && table.rows.length > 0
    && Array.isArray(table?.headers) && table.headers.length > 0;
}

/**
 * Skyddar claimen det utrymme gästen STÅR i just nu?
 *
 * 🔑 En claim skyddar sitt eget utrymme, inte alla (kort
 * `demo-pick-after-import-skips-the-seed`). Efter en butiksimport ligger
 * claimen och raderna under `ws-guest<id>-`. Byter gästen sedan till ett
 * demovarumärke står hon i demots oprefixade utrymme, och då ska demot seedas.
 * Utan jämförelsen hoppade restore-vägen över seeden och visade det tomma
 * sample-fallbacket: bokstavscirklar, ingen mall, mätt i prod 2026-11-03.
 * En äldre claim utan workspaceId (import i demots eget utrymme) matchar
 * null === null och skyddas som förut.
 */
export function claimGuardsActiveSpace() {
  if (!hasClaimableGuestWork()) return false;
  const claim = readGuestClaim();
  return (claim?.workspaceId || null) === (getGuestWorkspaceId() || null);
}

/** Claimen som den ligger på disk (rå sträng), för ångra-kopian. */
export function readRawGuestClaim() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function clearGuestClaim() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/**
 * Adopt the guest sandbox into the freshly created account.
 *
 * Writes ONLY through public store actions (guardrail 1: additive, no parallel
 * data path) — importData, loadCatalogState, setField/setBrandColors/
 * setBrandLogo, adoptLibrary — so the member's normal persist + cloud sync picks it up.
 *
 * Returns a receipt describing what ACTUALLY moved, or null when there was
 * nothing to claim. The caller shows the receipt; it must never claim more
 * than happened (four receipt lies were found in one day on 2026-08-25).
 */
export async function claimGuestWorkspace() {
  const claim = readGuestClaim();
  if (!claim) return null;

  const table = readJson(guestKey(claim, BASE_KEYS.table));
  const rows = table?.rows;
  const headers = table?.headers;
  if (!Array.isArray(rows) || rows.length === 0 || !Array.isArray(headers) || headers.length === 0) {
    clearGuestClaim();
    return null;
  }

  const catalog = readJson(guestKey(claim, BASE_KEYS.catalog));
  const profile = readJson(guestKey(claim, BASE_KEYS.profile));

  // Products first — everything else decorates them.
  useTableStore.getState().importData(headers, rows);

  let hadDesign = false;
  if (catalog && (catalog.documentStyles || catalog.specialPages)) {
    useCatalogPageStore.getState().loadCatalogState(catalog);
    hadDesign = !!catalog.documentStyles;
  }

  let hadLogo = false;
  let harvested = 0;
  if (profile) {
    const p = useProfileStore.getState();
    CLAIMABLE_PROFILE_FIELDS.forEach((f) => {
      if (profile[f]) p.setField(f, profile[f]);
    });
    // Story, kontakt och kanaler från hennes butik, med sin källa: en adress-import
    // förblir en import (nästa import får uppdatera den), hennes egna rättelser förblir hennes.
    const { values, owners } = harvestedForClaim(profile);
    Object.entries(values).forEach(([f, v]) => p.setField(f, v));
    const bySource = new Map();
    for (const [word, owner] of Object.entries(owners)) {
      if (owner === USER) { p.claimBrandField(word); continue; }
      if (!bySource.has(owner.id)) bySource.set(owner.id, { source: owner, words: [] });
      bySource.get(owner.id).words.push(word);
    }
    for (const { source, words } of bySource.values()) p.recordBrandSource(source, words);
    harvested = Object.keys(values).length;
    if (Array.isArray(profile.brandColors) && profile.brandColors.length) p.setBrandColors(profile.brandColors);
    // The logo only ever FILLS AN EMPTY SLOT — same identity rule as the
    // ingest path. A brand-new account is empty, but this keeps the rule in
    // one shape everywhere rather than relying on that.
    if (profile.brandLogo && !p.brandLogo) { p.setBrandLogo(profile.brandLogo); hadLogo = true; }
  }

  // The library lives in IndexedDB, not localStorage, and only a guest with
  // her OWN brand persists one (a demo brand's library is the seed). Until
  // 2026-11-03 nothing read it here: every image she uploaded or imported
  // from her shop was gone after signing up, while her rows came along.
  let images = 0;
  if (claim.workspaceId) {
    try {
      const lib = await idbRead(guestKey(claim, BASE_KEYS.images));
      if (lib?.folders) images = useImageStore.getState().adoptLibrary(lib);
    } catch { /* the rows are already in; a library read failure must not undo that */ }
  }

  clearGuestClaim();
  return { rows: rows.length, columns: headers.length, images, hadDesign, hadLogo, harvested, kind: claim.kind || 'unknown' };
}
