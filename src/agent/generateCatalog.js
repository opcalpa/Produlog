// generateCatalog.js — dirigentens store-adapter + bekvämlighets-entry.
//
// Kort: agent-conductor-core (strategisk pivot 2026-06-26).
// buildCatalogPlan() (separat fil) gör allt RENT arbete. Här lever den
// ENDA biten som skriver till appens tillstånd — och den gör det BARA via
// befintliga publika store-actions.
//
// SKYDDSRÄCKE 1 (ADDITIVT, ALDRIG DESTRUKTIVT): ingen ny datamodell, ingen
// parallell renderare. Vi anropar samma importData / setDocumentStyle /
// setBrandColors som det manuella läget redan använder. Efter generering
// står användaren i dagens vanliga editor — manuellt läge är orört.
// SKYDDSRÄCKE 2: deterministisk, 0 credits. Ingen LLM här.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import { buildCatalogPlan } from './buildCatalogPlan';
import { mapPaletteToTemplate } from '../lib/paletteMapping';
import { mirrorCsvImagesToLibrary } from '../utils/mirrorCsvImages';
import { groupingFromHeaders } from '../lib/grouping';
import { enableImportedSpecialPages, seedPageHeader, seedCoverText } from '../lib/afterImport';

export { buildCatalogPlan };

/**
 * designExistingCatalog({ vibe }) — the in-app conductor over the CURRENT
 * table. Builds a plan from the live headers/rows + a vibe and applies ONLY
 * the design half (template documentStyles + the user's brand palette folded
 * onto the template's colour roles) — never re-imports data, so existing rows,
 * ids and edits are untouched. Same public actions the manual template/BrandKit
 * controls use; deterministic, 0 credits. Returns { plan, decisions, template }.
 */
export function designExistingCatalog({ vibe } = {}) {
  const table = useTableStore.getState();
  const catalog = useCatalogPageStore.getState();
  const profile = useProfileStore.getState();
  const headers = table.headers || [];
  const rows = table.rows || [];

  const plan = buildCatalogPlan({ headers, rows, vibe });
  const hadGrouping = !!catalog.documentStyles?.grouping?.primary;
  catalog.setDocumentStyle(plan.documentStyles);

  // Kvittot säger "grupperar efter Kategori" (plan.groupBy) — då ska katalogen
  // också grupperas, som i applyCatalogPlan (Cowork-fynd aug: löftet landade
  // som "Ingen (platt lista)"). Bara när hon inte redan valt en gruppering:
  // hennes eget val skrivs aldrig över.
  if (!hadGrouping && Array.isArray(plan.groupBy) && plan.groupBy.length) {
    const grouping = groupingFromHeaders(headers);
    if (grouping) catalog.setDocumentStyle({ grouping, thinChapterHeader: 'inline' });
  }

  const decisions = [...(plan.decisions || [])];
  const brandColors = profile.brandColors;
  if (Array.isArray(brandColors) && brandColors.length) {
    const mapped = mapPaletteToTemplate(brandColors, plan.documentStyles);
    if (mapped.patch && Object.keys(mapped.patch).length) {
      catalog.setDocumentStyle(mapped.patch);
      if (mapped.decisions?.length) decisions.push(...mapped.decisions);
    }
  }

  return { plan, decisions, template: plan.template };
}

/**
 * applyCatalogPlan(plan) — skriver en katalogplan till appens stores via
 * publika actions. Returnerar en katalog-snapshot (samma form som
 * getCatalogSnapshot/loadCatalogState använder).
 *
 * Varje skrivning är vaktad: saknas data hoppas den över (additivt).
 */
export function applyCatalogPlan(plan) {
  if (!plan) return null;
  const table = useTableStore.getState();
  const catalog = useCatalogPageStore.getState();
  const profile = useProfileStore.getState();

  // 1. Produktdata → tabellen (samma action som manuell import).
  if (Array.isArray(plan.headers) && Array.isArray(plan.rows)) {
    table.importData(plan.headers, plan.rows);
    // Spegla bild-URL-celler (Shopify/Woo-CSV) till bildbiblioteket — samma steg
    // båda MANUELLA vägarna redan kör (OnboardingWizard/TablePage). Utan det
    // renderar den snabbaste, mest promotade generate-dörren en BILDLÖS katalog,
    // eftersom renderaren löser produktbilder enbart ur biblioteket. Additivt,
    // best-effort (try/catch precis som manuella vägen).
    try { mirrorCsvImagesToLibrary(plan.headers, plan.rows); } catch { /* ignore */ }
  }

  // 2. Mall-stilar → katalogens documentStyles (shallow-merge i storen).
  if (plan.documentStyles) {
    catalog.setDocumentStyle(plan.documentStyles);
  }
  // Tre produktrader per sida (kort `fit-three-rows`): redigeraren mäter mallens
  // sidor och tar minsta förminskning som behövs. Samma nyckel i planToSnapshot.
  catalog.setDocumentStyle({ fitRows: 'pending', fitRowsFrom: undefined, fitRowsStep: undefined });

  // 2b. GRUPPERINGEN — planen räknade ut den, ingenting applicerade den.
  // Cowork-fyndet: erbjudandet lovar "jag väljer gruppering från din data",
  // sammanfattningen sa "Category Main › Category Sub", och katalogen blev en
  // platt lista. Ett löfte i en kvittotext är inget löfte. Bara när planen
  // FANN kategorikolumner (plan.groupBy) — annars är "platt lista" ärligt.
  if (Array.isArray(plan.groupBy) && plan.groupBy.length && Array.isArray(plan.headers)) {
    const grouping = groupingFromHeaders(plan.headers);
    // `chapterOrder: 'size'` — radernas ordning i källan är handlarens egen
    // kuratering (`ur-goatlane-chapter-order`). Sätts bara HÄR, på en färsk
    // generering: en befintlig katalog utan nyckeln renderar alfabetiskt som
    // förut, så ingens kapitel kastas om under fötterna på dem.
    // `thinChapterHeader`: kapitel som ryms på en rad får en tunn rubrik i stället
    // för bildbandet (kort `chapters-thin-pack-rules`, R1). Synlig växel i
    // kapitelinspektorn; avgörs när sidan ritas, så den följer layoutbyten.
    if (grouping) catalog.setDocumentStyle({ grouping, chapterOrder: 'size', thinChapterHeader: 'inline' });
  }

  // 2c. KAPITELBILDERNA (`chapter-image-from-chapter-products`). Via befintlig
  // `updateCategoryImage` — samma skrivväg som Data-fliken — och bara där
  // kapitlet saknar bild: hennes egen kapitelbild skrivs aldrig över.
  if (plan.chapterImages) {
    const existing = useTableStore.getState().categoryImages || {};
    for (const [key, src] of Object.entries(plan.chapterImages)) {
      if (src && !existing[key]) table.updateCategoryImage(key, src);
    }
  }

  // 3. Varumärke → profil-storen (bara satta fält).
  const brand = plan.brand || {};
  if (brand.brandName) profile.setField('brandName', brand.brandName);
  if (brand.companyName) profile.setField('companyName', brand.companyName);
  if (brand.story) profile.setField('brandStory', brand.story);
  if (Array.isArray(brand.colors) && brand.colors.length) profile.setBrandColors(brand.colors);
  if (brand.logo) profile.setBrandLogo(brand.logo);

  // 4. OMSLAGSBILDEN (`ur-goatlane-cover-void`). Fram till 2026-09-01 satte
  // dirigenten namn, story, färger och logga — men aldrig framsidans bild, så
  // en butik med hundratals foton fick ett ordmärke på vitt. Tomrummet var
  // konstruerat, inte en hämtningsbugg.
  //
  // Skrivs via BEFINTLIGA `setPageColors` (skyddsräcke 1 — ingen ny skrivväg,
  // ingen ny datamodell) och bara när planen FANN en bild. Skriver aldrig över
  // ett omslag användaren redan valt: hennes bild är identitet, vår är ett
  // förslag. Mallens `coverImageTreatment` drar den sedan i vibens ton, så en
  // rå produktbild landar som art-directad och inte som ett klistermärke.
  if (plan.coverImage) {
    const front = useCatalogPageStore.getState().specialPages?.page_front;
    // Markören säger att bilden är dirigentens förslag, inte hennes val, så
    // nästa butiks import får byta den (afterImport.coverFromOtherShop).
    if (front && !front.heroImage) catalog.setPageColors('page_front', { heroImage: plan.coverImage, heroImageAuto: plan.coverImage, heroImageAutoFrom: '' });
  }

  // 5. SIDORNA KATALOGEN VISAR. Dirigenten satte omslagets bild, namn, färger
  // och logga — men ingen tände själva framsidan. Det såg rätt ut ändå i demot,
  // för `resetPagesForGuest` tänder den där. En INLOGGAD medlem som genererade
  // sin katalog i onboardingen fick i stället standardsidorna som de föds,
  // `enabled: false`, alltså en katalog med bara produktsidor. Samma tomrum
  // Calle mätte i verktygets URL-dörr 2026-09-01, en dörr bort.
  //
  // Regeln är delad (afterImport) och tänder via befintlig `togglePage`.
  // Idempotent: en omgenerering släcker aldrig det den nyss tände.
  enableImportedSpecialPages(plan.headers, { chapters: !plan.thinChapters });

  // 6. SIDHUVUDET på produktsidorna — loggan och butikens adress, upprepat på
  // varje uppslag. Samma delade regel som verktygets URL-dörr kör, så båda
  // dörrarna ger samma katalog. Idempotent (rör inget tänt sidhuvud och ingen
  // skriven rubriktext), så en omgenerering aldrig skriver över hennes text.
  seedPageHeader(plan.brand?.siteUrl);

  // 7. OMSLAGETS TEXT — samma färdiga rad som verktygsdörren seedar, så båda
  // dörrarna ger samma katalog (afterImport.js finns för just den symmetrin).
  // Efter steg 3, som skrev varumärkets namn: titeln komponeras ur det.
  seedCoverText(plan.brand?.brandName);

  return useCatalogPageStore.getState().getCatalogSnapshot();
}

/**
 * generateCatalog({ csv, vibe, brandProfile }) — hela dirigenten.
 * Bygger en plan (rent) och applicerar den (via publika actions).
 *
 * @returns {{ plan: object, snapshot: object, decisions: object[] }}
 */
export function generateCatalog(input) {
  const plan = buildCatalogPlan(input);
  const snapshot = applyCatalogPlan(plan);
  return { plan, snapshot, decisions: plan.decisions };
}

export default generateCatalog;
