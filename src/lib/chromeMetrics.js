// Appens två horisontella rader — översta app-baren och canvasens toolbar.
//
// Calle 2026-08-27: "se ifall det är oproffsiga ojämnheter i stil och font,
// marginal etc. … skillnader kan ju finnas, men måste väl vara motiverade då."
//
// MÄTT i DOM:en 2026-08-27 (inte härlett ur koden — reference_measure_dont_derive):
//
//   rad          höjd  versal-etikett              kontrollhöjd  etikettfärg
//   app-bar      48    11px / 0.88px / vikt 500-600  31-33        --fg-3
//   toolbar      33    11px / 0.88px / vikt 400      28           --fg-2
//
// Slutsatsen av mätningen, skillnad för skillnad:
//
// 1. VERSALETIKETTENS VIKT var den enda ÄKTA ojämnheten. Samma storlek, samma
//    tracking, samma roll ("en liten versal etikett") — men 400 mot 500. Det
//    finns ingen anledning, det är två ställen som satte vikt var för sig.
//    Åtgärd: EN delad token (`CAPS`), använd på båda raderna.
//
// 2. BARHÖJD 48 mot 33 är MOTIVERAD och ska stå kvar. App-baren är appens ram
//    (arbetsyta, lägen, export); toolbaren är en list som hör till canvasen och
//    ligger i linje med panelrubrikerna (PANEL_BAR_H = 33, satt 2026-08-27 när
//    PAGES · CATALOG · SELECTION blev en bar). Att göra dem lika höga skulle
//    bryta den linjen och göra canvasens list till en andra app-bar.
//
// 3. KONTROLLHÖJD 31-33 mot 28 följer av punkt 2: en kontroll kan inte vara
//    högre än sin rad. Kvoten är densamma (~0,66 respektive ~0,85 av raden),
//    och 28 px är den minsta höjd som fortfarande är ett bekvämt klickmål.
//
// 4. ETIKETTFÄRG --fg-3 mot --fg-2 är MOTIVERAD: app-barens versaler är
//    NAVIGATION med två lägen (inaktiv --fg-3, aktiv accent), toolbarens är
//    KONTROLLER som alltid är tillgängliga. Att göra inaktiv navigation lika
//    mörk som en aktiv kontroll hade tagit bort just den skillnad som säger
//    var man är.
//
// 5. EXPORT (10px / vikt 600 / inverterad) är den enda primära åtgärden i
//    app-baren och ska sticka ut. Undantag, inte ojämnhet.
//
// Punkt 2-5 är alltså avsiktliga och dokumenterade HÄR, så nästa mätning inte
// "rättar" dem tillbaka. Bara punkt 1 ändrades.

/** Den delade versaletiketten. Båda raderna, samma värden. */
export const CAPS = {
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
};

/** Radhöjder — olika med flit, se punkt 2. */
export const APPBAR_H = 48;
export const TOOLBAR_H = 33;

/** Kontrollhöjder per rad, se punkt 3. */
export const APPBAR_CONTROL_H = 31;
export const TOOLBAR_CONTROL_H = 28;
