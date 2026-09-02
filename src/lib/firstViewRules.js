// FÖRSTAVYNS REGLER — rena predikat, inga store- eller DOM-beroenden, så de
// unit-testas utan browser (samma skäl som readinessCore.js: sviten kör mot
// Node 20 utan `navigator`, och en regel som bor i en komponentfil drar med sig
// i18n-storen och faller).
//
// Hemvist för WOW-grinden (`.claude/skills/wow-grinden/SKILL.md`, grind 6 i
// SIL). Bakgrunden, mätt 2026-09-02 på ett nytt varumärke: förstavyn bar 12
// konkurrerande handlingar, kalkylark-importen syntes på tre ställen samtidigt
// och fyra system låg staplade — var och en med en INDIVIDUELLT KORREKT
// visningsvakt. Ingen granskade summan. Poängen med att lägga reglerna här är
// att summan får en enda läsbar plats.
//
// Linsen: en yta som syns före första WOW:et måste förtjäna sin plats. Den
// skär i SYNLIGHET och ORDNING, aldrig i existens — skyddsräcke 1 (manuella
// läget 100 % intakt) står över den.

import { readinessFromState } from './readinessCore';

/**
 * Äger onrampen tomvyn just nu? Styr mer än sig själv: när den är sann tystnar
 * syskonen (SampleStarterCard) och tabellen ritas inte alls, så skärmen ställer
 * EN fråga i stället för tolv.
 *
 * `synced` är inte en detalj: en molnsynkad men ohydrerad tabell läser 0 rader
 * ett ögonblick, och utan vakten blinkar onrampen förbi under laddning.
 * `isGuest` hålls utanför för att gästens väg börjar i /demo.
 */
export function emptyOnrampVisible({ isGuest, synced, dismissed, rowCount } = {}) {
  return !isGuest && !!synced && !dismissed && rowCount === 0;
}

/**
 * catalogGapList(state) → [{ key, count }] — vad som FAKTISKT återstår EFTER en
 * import (wow-checklist-reads-the-import).
 *
 * Skiljer sig från readinessFromState på tre punkter, alla avsiktliga:
 *   1. RADVAKT. Noll rader → tom lista. Ytan före data tillhör onrampen ensam,
 *      och en läxlista på en tom tabell bad om precis det importen numera gör
 *      själv (afterImport.js skriver namn, omslag, kapitel och logga).
 *   2. TRE LUCKOR, inte hela batteriet — foto, omslagsbild, varumärkesnamn.
 *      Kaisa äger den fullständiga genomgången via readiness-gaugens dörr.
 *   3. OMSLAGSBILDEN räknas bara när framsidan är TÄND (en släckt framsida
 *      saknar ingenting) och ligger medvetet UTANFÖR readiness-poängen: ett
 *      medvetet typografiskt omslag ska inte sänka gauge-siffran.
 *
 * Uppfyllda villkor ger ingen rad alls — aldrig en avbockad. En läxa som aldrig
 * fanns är bättre än en genomstruken.
 */
export function catalogGapList(state = {}) {
  if (!(state.rows || []).filter((r) => !r.hidden).length) return [];
  const { gaps } = readinessFromState(state);
  const photos = gaps.find((g) => g.key === 'photos');
  const brand = gaps.find((g) => g.key === 'brand');
  const out = [];
  if (photos) out.push({ key: 'photos', count: photos.count || 0 });
  if (state.coverEnabled && !state.coverImage) out.push({ key: 'cover' });
  if (brand) out.push({ key: 'brand' });
  return out;
}
