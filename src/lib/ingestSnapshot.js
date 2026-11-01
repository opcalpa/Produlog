// Ångra en HEL inläsning — produkterna, identiteten och looken i EN gest.
//
// Bakgrunden är mätt, inte gissad (2026-08-26, live i en investerardemo): en
// gäst läste in en butiks-URL på demot, resultatet blev dåligt, och det fanns
// ingen väg tillbaka. Tre hål samverkade:
//
//   • UNDO:n från 2026-08-21 täckte bara DESIGN-benet (applyDesignSpec
//     snapshottar documentStyles/brandColors/brandLogo). Själva tabellskrivningen
//     — useTableStore.importData() — tog ingen snapshot alls, och ren
//     produktimport (`kind: 'ingestProducts'`) fick aldrig ens en Ångra-knapp.
//   • Ctrl+Z räddar inte heller: useUndoRedo bevakar useCatalogPageStore, aldrig
//     useTableStore. Produkterna ligger utanför varje ångra-spår som finns.
//   • Reload återställer INTE demot, medvetet (enterGuestMode håller kvar
//     gästens arbete så en LYCKAD import inte ser förlorad ut). Rätt beslut för
//     en lyckad import — men utan en väg tillbaka blir en misslyckad import
//     permanent.
//
// 🔑 BILDERNA HAR TVÅ SANNINGAR, OCH DET STYR HELA DESIGNEN. I gästläge skriver
// useImageStore ALDRIG till disk (persist() returnerar tidigt på guestMode) —
// bildbiblioteket är seed-drivet och lever bara i minnet. Att snapshotta
// bild-blobbar för en gäst vore alltså att spara något som ändå inte är
// sanningen. För en gäst är demo-seeden bildernas sanning, så vi noterar VILKET
// demo-varumärke sandlådan kom ur och låter återställningen köra samma seed-väg
// som ett varumärkesbyte redan använder. För en inloggad ligger biblioteket i
// IndexedDB och kan bäras i snapshotten — om det får plats.
//
// Skrivningarna går uteslutande via publika store-actions (skyddsräcke 1):
// loadSeedTable (persisterar UTAN att räkna en återställning som en import i
// aktiveringstratten), loadCatalogState, setField/setBrandColors/setBrandLogo,
// setPrefs, loadSeedFolders. Ingen parallell datamodell, ingen egen laddare.

import useTableStore from '../store/useTableStore';
import useProfileStore from '../store/useProfileStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useUiPrefsStore from '../store/useUiPrefsStore';
import useImageStore from '../store/useImageStore';
import useWorkspaceStore from '../store/useWorkspaceStore';
import { clearGuestClaim, readRawGuestClaim, GUEST_CLAIM_KEY } from './guestClaim';

const KEY = 'pl-ingest-undo';

// Ett dygn, samma horisont som gäst-claimen: en inläsning från i går är inte
// längre "det jag just gjorde", och att erbjuda en ångra-knapp för den vore att
// lova något användaren inte längre har någon modell av.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

// Taket är på den SERIALISERADE snapshotten, inte på antalet bilder: ett
// bibliotek med base64-uppladdningar kan spränga localStorage:s ~5 MB och då
// kastas HELA snapshotten, inklusive produkterna som väger några kilobyte.
// Bilderna är den enda slice som kan bli stor, så den är den enda som offras.
const MAX_BYTES = 1_500_000;

/** Deep-clone av en zustand-slice utan dess actions. */
function plainSlice(state, keys = null) {
  const out = {};
  for (const [k, v] of Object.entries(state || {})) {
    if (typeof v === 'function') continue;
    if (keys && !keys.includes(k)) continue;
    out[k] = v;
  }
  try {
    return JSON.parse(JSON.stringify(out));
  } catch {
    return {}; // cirkulärt/oserialiserbart — hellre tomt än en trasig snapshot
  }
}

// loadCatalogState tar emot exakt dessa; att snapshotta mer vore att spara
// något som ändå inte kan skrivas tillbaka.
const CATALOG_KEYS = ['documentStyles', 'specialPages', 'pageOrder', 'overrides', '_nextId'];

function demoBrandIdOfSandbox() {
  if (!useWorkspaceStore.getState().isGuest) return null;
  try {
    return sessionStorage.getItem('produlog-demo-brand') || null;
  } catch {
    return null;
  }
}

function write(snap) {
  let payload = { ...snap };
  let json = '';
  try {
    json = JSON.stringify(payload);
  } catch {
    return null;
  }
  if (json.length > MAX_BYTES && payload.images) {
    // Ärligt: bilderna kom inte med, och återställningen ska SÄGA det i stället
    // för att tyst låta ett halvt bibliotek stå kvar.
    payload = { ...payload, images: null, imagesOmitted: true };
    try { json = JSON.stringify(payload); } catch { return null; }
  }
  if (json.length > MAX_BYTES) return null;
  try {
    localStorage.setItem(KEY, json);
    // Samma flik får inget `storage`-event (det är per definition ett
    // cross-tab-event), så ångra-baren skulle inte dyka upp förrän någon annan
    // render råkade köra. Ett eget event gör affordansen synlig direkt.
    try { window.dispatchEvent(new Event('produlog-ingest-snapshot')); } catch { /* ingen DOM */ }
    return payload;
  } catch {
    return null; // storage blockerad/full — inläsningen fortsätter, utan ångra
  }
}

/**
 * Fånga läget FÖRE en inläsning skriver något.
 *
 * Anropas från runIngestIntent innan produkt- och designbenen kör, så EN
 * snapshot täcker båda — det är hela poängen: användaren upplever "inläsningen"
 * som en handling, inte som två.
 */
export function captureIngestSnapshot({ kind, host, guestBrandId, previousGuestBrandId } = {}) {
  const isGuest = useWorkspaceStore.getState().isGuest;
  const snap = {
    at: Date.now(),
    kind: kind || 'ingest',
    host: host || '',
    demoBrandId: demoBrandIdOfSandbox(),
    // Skapade den här inläsningen ett EGET gäst-varumärke? Då är ångringen en
    // annan och enklare sak — se restoreIngestSnapshot.
    guestBrandId: guestBrandId || null,
    // …och stod hon på ett ANNAT eget varumärke före? Då förs hon tillbaka DIT
    // vid ångra, med den claim det varumärket hade (kort
    // `adopt-one-brand-per-shop`). Claimen läses rå här, före inläsningen
    // hinner skriva över den.
    previousGuestBrandId: previousGuestBrandId || null,
    previousGuestClaim: previousGuestBrandId ? readRawGuestClaim() : null,
    table: plainSlice(useTableStore.getState()),
    profile: plainSlice(useProfileStore.getState()),
    catalog: plainSlice(useCatalogPageStore.getState(), CATALOG_KEYS),
    uiPrefs: plainSlice(useUiPrefsStore.getState()),
    // Gästens bilder ligger aldrig på disk (se filhuvudet) — seeden är deras
    // sanning, och den återställs via demoBrandId. Att bära dem här hade sparat
    // en kopia av något som ändå skrivs över av nästa seed-körning.
    images: isGuest ? null : plainSlice(useImageStore.getState(), ['folders']),
  };
  return write(snap);
}

/** Den lagrade snapshotten, eller null när det inte finns någon färsk. */
export function readIngestSnapshot() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap.at !== 'number') return null;
    if (Date.now() - snap.at > MAX_AGE_MS) { clearIngestSnapshot(); return null; }
    return snap;
  } catch {
    return null;
  }
}

export function clearIngestSnapshot() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/**
 * Lägg tillbaka allt inläsningen rörde.
 *
 * Ordningen är inte godtycklig: för en gäst körs demo-seeden FÖRST (den är
 * bildernas enda sanning och nollställer bild-/mapp-pekare som importen flyttat),
 * och snapshotten läggs OVANPÅ — annars skulle en gäst som hann redigera något
 * före sin import få tillbaka ett orört demo i stället för sitt eget arbete.
 *
 * Returnerar ett kvitto över vad som FAKTISKT lades tillbaka. Kvittot får aldrig
 * påstå mer än som hände (fyra kvittolögner mättes på en dag 2026-08-25).
 */
export async function restoreIngestSnapshot(snapshot) {
  const snap = snapshot || readIngestSnapshot();
  if (!snap) return { ok: false };

  const receipt = { ok: true, rows: 0, reseeded: false, imagesOmitted: !!snap.imagesOmitted, needsReload: false };

  // 0. SKAPADE INLÄSNINGEN ETT EGET VARUMÄRKE? Då är ångringen inte en
  //    återställning — den är ett BYTE TILLBAKA. Demots data ligger orörd på
  //    sina basnycklar (vi slutade bara skriva till dem), så att lämna det egna
  //    utrymmet ger tillbaka exakt det gästen såg, ner till sista bokstaven.
  //    Att i stället lägga snapshotten ovanpå hade skrivit demots innehåll in i
  //    den inlästa butikens utrymme — två varumärken med samma data.
  //    Anroparen laddar om: stores hydrerar från nycklarna vid modulstart.
  if (snap.guestBrandId && useWorkspaceStore.getState().isGuest) {
    try {
      const { forgetGuestBrand, activateGuestBrand } = await import('./guestBrands');
      forgetGuestBrand(snap.guestBrandId);
      // Stod hon på en annan egen butik före? Tillbaka DIT, inte till demot.
      if (snap.previousGuestBrandId && activateGuestBrand(snap.previousGuestBrandId)) {
        if (snap.previousGuestClaim) {
          try { localStorage.setItem(GUEST_CLAIM_KEY, snap.previousGuestClaim); } catch { /* ignore */ }
        } else {
          clearGuestClaim();
        }
      } else {
        clearGuestClaim();
      }
      clearIngestSnapshot();
      return { ...receipt, leftGuestBrand: true, needsReload: true };
    } catch { /* föll igenom → den vanliga återställningen nedan */ }
  }

  // 1. Gäst: kör samma seed-väg som ett varumärkesbyte. Den återställer
  //    bildbiblioteket, bildmapps-pekarna (catalogProductImageType) och
  //    specialsidorna, och rensar gäst-claimen så en efterföljande registrering
  //    inte adopterar den övergivna importen.
  if (snap.demoBrandId && useWorkspaceStore.getState().isGuest) {
    try {
      await useWorkspaceStore.getState().enterGuestMode(snap.demoBrandId);
      receipt.reseeded = true;
    } catch { /* seeden kunde inte laddas — snapshotten nedan står kvar ändå */ }
  }

  // 2. Snapshotten ovanpå: användarens eget läge vinner över seeden.
  if (snap.table && Array.isArray(snap.table.rows)) {
    useTableStore.getState().loadSeedTable(snap.table);
    receipt.rows = snap.table.rows.length;
  }

  if (snap.catalog) useCatalogPageStore.getState().loadCatalogState(snap.catalog);

  if (snap.profile) {
    // setField är den generiska publika settern och gör exakt samma sak som
    // setBrandColors/setBrandLogo (`set({[field]: value}); persist(get)`) —
    // mätt i storen, inte antaget. En loop över snapshottens EGNA nycklar lägger
    // därför tillbaka hela identiteten inklusive KÄLLBOKEN (brandSources,
    // brandFieldSources), så fält som importen tog ägarskap över lämnar tillbaka
    // det utan att någon separat forgetSource behövs.
    const p = useProfileStore.getState();
    for (const [field, value] of Object.entries(snap.profile)) p.setField(field, value);
  }

  if (snap.uiPrefs) useUiPrefsStore.getState().setPrefs(snap.uiPrefs);

  // Bara för inloggade: gästens bildläge ägs av seeden i steg 1, och
  // loadSeedFolders skulle dessutom slå av guestMode → biblioteket började
  // skriva till en riktig användares IndexedDB-cache.
  if (snap.images?.folders && !useWorkspaceStore.getState().isGuest) {
    useImageStore.getState().loadSeedFolders(snap.images.folders);
  }

  // Importen är inte längre "gästens eget arbete" — den finns inte kvar.
  if (useWorkspaceStore.getState().isGuest) clearGuestClaim();

  clearIngestSnapshot();
  return receipt;
}
