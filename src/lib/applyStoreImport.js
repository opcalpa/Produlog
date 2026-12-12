// En butiksimport som redan passerat kolumndoktorn → in i tabellen.
//
// Utbruten ur ImportFromUrlDialog (kort `tbl-member-url-import-asks-target`,
// 2026-11-05) av två skäl:
//
// 1. Dialogen måste kunna FRÅGA innan den skriver. Hände på Calles konto:
//    tabellmenyns "Från butik / feed-adress" skrev bjorkandberries.com rakt
//    över Goatlanes 24 rader, eftersom bara BrandIngestOverlay ställde frågan
//    (`ingestTarget.needsTargetChoice`). Två dörrar, två sanningar.
// 2. "Ett nytt varumärke" kräver en omladdning (stores hydrerar sina nycklar
//    vid modulstart, samma väg som BrandSwitcher). Importen måste alltså kunna
//    slutföras EFTER omladdningen, av samma kod som annars kör den direkt.
//
// Skyddsräcke 1: inga nya store-actions — importData, appendRows och samma
// efter-import-steg som förut.

import useTableStore from '../store/useTableStore';
import useWorkspaceStore from '../store/useWorkspaceStore';
import { mirrorCsvImagesToLibrary } from '../utils/mirrorCsvImages';
import { brandFromTable } from './feedImport';
import { pickBrandName } from './brandNameGuess';
import { finishImport } from './afterImport';
import { INGEST_MODES } from './ingestTarget';

const PENDING_KEY = 'pl-pending-store-import';

/**
 * Skriv importen. `mode` är REPLACE (förval för alla befintliga vägar) eller
 * APPEND (uppdatera kända produkter, lägg till nya; `selection` ur
 * granskningsrutan styr vad). Returnerar { mode, rows, added?, updated? }.
 */
export async function applyStoreImport({ finalHeaders, pending, mode = INGEST_MODES.REPLACE, selection = null }) {
  const brandIngest = await import('./brandIngest');

  if (mode === INGEST_MODES.APPEND) {
    // Ångra-kopian före skrivningen, precis som för Ersätt.
    try { await brandIngest.beginStoreIngest({ kind: 'ingestProducts', url: pending.origin }); } catch { /* importen går före */ }
    // Med ett val ur granskningsrutan skrivs bara det ikryssade; utan val gäller
    // förvalet (uppdatera kända, lägg till nya, ta aldrig bort).
    const merged = useTableStore.getState().mergeImport(finalHeaders, pending.rows, selection);
    try { mirrorCsvImagesToLibrary(finalHeaders, pending.rows); } catch { /* ignore */ }
    // Lägg till rör inte katalogens identitet: samma regel som pullProductsFromUrl.
    return { mode, rows: pending.rows.length, ...merged };
  }

  // 🔑 TOM TABELL = FÄRSK KATALOG. Bara då tänds sidor och sätts kapitel: den
  // som medvetet släckt sitt omslag och importerar om ska inte få det tänt
  // igen bakom ryggen. Måste läsas FÖRE importData skriver. Ett nytt varumärke
  // (gästens eget utrymme) ÄR en färsk katalog.
  let brand = null;
  try { brand = await brandIngest.beginStoreIngest({ kind: 'ingestProducts', url: pending.origin }); } catch { /* importen går före */ }
  const fresh = !!brand || (useTableStore.getState().rows || []).length === 0;
  useTableStore.getState().importData(finalHeaders, pending.rows);
  try { mirrorCsvImagesToLibrary(finalHeaders, pending.rows); } catch { /* ignore */ }
  try { brandIngest.noteImportSource(pending); } catch { /* ignore */ }
  try {
    finishImport({
      headers: finalHeaders,
      rows: pending.rows,
      brandName: pickBrandName(pending.shopName, brandFromTable(finalHeaders, pending.rows)),
      url: pending.origin,
      siteImages: pending.coverCandidates,
      collection: pending.collection || '',
      fresh,
    });
  } catch { /* katalogens dressing får aldrig fälla en lyckad import */ }
  return { mode, rows: pending.rows.length };
}

/** Ett namn för det nya varumärket: butikens eget, annars värdnamnet. */
export function brandNameForImport(pending, finalHeaders) {
  // Utrymmets namn får vara värdnamnet ("klintaco.se"), men aldrig "1" ur vendor-fältet.
  const name = pickBrandName(
    pending?.shopName,
    brandFromTable(finalHeaders || pending?.headers || [], pending?.rows || []),
  ) || (pending?.host || '').replace(/^www\./, '');
  return String(name || 'Ny butik').slice(0, 60);
}

/**
 * Är importen en ANNAN butik än den varumärket redan bär? Då är ett nytt
 * varumärke det naturliga valet (byrån, en butik per kund); är det samma butik
 * är det en uppdatering (grundaren inför en ny säsong). Okänt = inte annan.
 */
export function isOtherShop(importHost, currentSite) {
  const norm = (s) => {
    const v = String(s || '').trim().toLowerCase();
    if (!v) return '';
    try { return new URL(/^[a-z]+:\/\//.test(v) ? v : `https://${v}`).hostname.replace(/^www\./, ''); } catch { return ''; }
  };
  const a = norm(importHost);
  const b = norm(currentSite);
  return !!a && !!b && a !== b;
}

/** Spara importen över en omladdning, knuten till varumärket den ska landa i. */
export function stashPendingImport({ teamId, finalHeaders, pending }) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ teamId, finalHeaders, pending, at: Date.now() }));
    return true;
  } catch {
    return false; // för stor eller blockerad — anroparen avbryter före bytet
  }
}

/**
 * Ta den sparade importen om den hör till det aktiva varumärket. Tas bort vid
 * läsning, så en omladdning till aldrig kör den två gånger. Äldre än tio
 * minuter = övergiven.
 */
export function takePendingImport(activeTeamId) {
  let raw = null;
  try { raw = sessionStorage.getItem(PENDING_KEY); } catch { return null; }
  if (!raw) return null;
  let data = null;
  try { data = JSON.parse(raw); } catch { /* korrupt */ }
  if (!data || data.teamId !== activeTeamId) {
    // Fel varumärke: låt den ligga om den är färsk (bytet kan vara på väg),
    // annars städa.
    if (!data || Date.now() - (data.at || 0) > 10 * 60 * 1000) {
      try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
    }
    return null;
  }
  try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
  if (Date.now() - (data.at || 0) > 10 * 60 * 1000) return null;
  return data;
}

/** Kör en sparad import när molnet har laddat det nya varumärket. */
export async function resumePendingImport() {
  const { activeId, isGuest } = useWorkspaceStore.getState();
  if (isGuest || !activeId) return null;
  const data = takePendingImport(activeId);
  if (!data) return null;
  return applyStoreImport({ finalHeaders: data.finalHeaders, pending: data.pending, mode: INGEST_MODES.REPLACE });
}
