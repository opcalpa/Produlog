// Vart en butiksimport ska LANDA när användaren redan har produkter
// (kort `ingest-replace-add-new-for-members`).
//
// Före det här skrev varje URL-/feed-import rakt in i tabellen via
// `importData`, som ERSÄTTER den. En gäst skyddades 2026-08-27 (hen får ett
// eget varumärke innan något skrivs), men en INLOGGAD med 300 produkter som
// läste in en ny butiksadress förlorade dem tyst. Det är dataförlust utan
// fråga, på den yta som betalar.
//
// 🔑 MÄTT 2026-08-27, och det sänkte kortets egen tredje option: kortet
// föreslog "Ny katalog" som ett sätt att skydda produkterna. Det stämmer inte.
// Tabellen är nycklad på ARBETSYTAN (`wsKey(BASE_KEYS.table)` i
// useTableStore), medan en katalog bara äger DESIGNEN (`catalogKey()` →
// specialPages/documentStyles). `createCatalog` säger det själv i klartext:
// "The table/images (per-brand) are unchanged." En ny katalog hade alltså
// skrivit över precis samma tabell — ett val som låter säkert och inte är det,
// vilket är värre än att inte erbjuda det.
//
// Det som FAKTISKT ger produkterna ett eget hem är ett nytt VARUMÄRKE (en ny
// arbetsyta) — exakt det gästvägen redan gör med `startOwnStoreBrand`. Därför
// heter tredje valet "Nytt varumärke", inte "Ny katalog".

export const INGEST_MODES = {
  REPLACE: 'replace',
  APPEND: 'append',
  NEW_BRAND: 'newBrand',
};

// De intents som bär PRODUKTER. En ren design-avläsning rör aldrig tabellen och
// ska därför inte ställa frågan.
const PRODUCT_TOKENS = ['ingestProducts', 'ingestBoth', 'replaceTable'];

export function carriesProducts(token) {
  return PRODUCT_TOKENS.includes(token);
}

/**
 * Ska vi fråga vart importen ska landa?
 *
 * Bara när det finns något att förlora. En tom tabell har inget att skydda, och
 * en gäst har redan fått ett eget varumärke innan något skrivs — att fråga där
 * vore ett extra steg utan innebörd.
 */
export function needsTargetChoice({ token, rowCount = 0, isGuest = false } = {}) {
  return carriesProducts(token) && !isGuest && rowCount > 0;
}

/**
 * Valen, i den ordning de ska visas. `Lägg till` ligger FÖRST och är förvalt:
 * det är det enda valet som inte kan förstöra något. Ersätt kräver en
 * bekräftelse som säger hur många rader som försvinner — ett tal, inte ett
 * "är du säker?", för talet är vad som gör risken verklig.
 */
export function targetOptions({ rowCount = 0, canCreateBrand = true } = {}) {
  const opts = [
    { mode: INGEST_MODES.APPEND, labelKey: 'ingestModeAppend', descKey: 'ingestModeAppendDesc', primary: true },
    { mode: INGEST_MODES.REPLACE, labelKey: 'ingestModeReplace', descKey: 'ingestModeReplaceDesc', confirmKey: 'ingestModeReplaceConfirm', confirmArgs: [rowCount] },
  ];
  if (canCreateBrand) {
    opts.push({ mode: INGEST_MODES.NEW_BRAND, labelKey: 'ingestModeNewBrand', descKey: 'ingestModeNewBrandDesc' });
  }
  return opts;
}
