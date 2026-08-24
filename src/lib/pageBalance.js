// Sista sidans balans.
//
// En katalog med udda produktantal slutar med en sida där ETT kort ligger uppe
// till vänster och resten är tomt. Det läser inte som ett designval utan som att
// något gick fel i sista steget — och det är det sista intrycket katalogen ger.
// Syns i varje katalog med udda antal: lågt allvar, hög frekvens.
//
// Åtgärden är avsiktligt den minsta möjliga: flytta bara STARTSPALTEN för första
// kortet så resten centreras horisontellt. Korten behåller sin bredd, radernas
// höjd är orörd, och pagineringsmotorn rörs INTE — vilket är viktigt, för den är
// den känsligaste delen i appen (se reference_pagination_engine).
//
// 🔑 Centrera INTE vertikalt. Det är redan prövat och reverterat: en halvfull
// sista sida med vertikalt centrerade rader läste som trasig, inte som luft
// (cowork R2 fynd 5, se alignContent-noteringen i PreviewGrid/PreviewCards).
//
// Delad av BÅDA kort-renderarna (PreviewCards och PreviewGrid) — samma regel ska
// aldrig finnas i två kopior som kan glida isär.

/**
 * 1-baserad `grid-column-start` för sidans FÖRSTA kort, eller 0 när sidan är
 * full (= ingen förskjutning). Bara underfulla sidor påverkas, vilket i praktiken
 * bara är den sista.
 */
export function orphanColumnStart(productCount, cardsPerRow) {
  const per = Number(cardsPerRow) || 0;
  const n = Number(productCount) || 0;
  if (per < 2 || n <= 0 || n >= per) return 0;
  return Math.floor((per - n) / 2) + 1;
}
