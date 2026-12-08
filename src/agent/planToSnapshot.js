// planToSnapshot.js — en KATALOGPLAN → en delbar snapshot, utan webbläsare.
//
// 🔑 DEN ENDA BITEN SOM SAKNADES (kort `mcp-plan-to-snapshot`, 2026-09-03).
//
// Mätningen bakom filen (specs/mcp-server-2026-09.md): fyra av fem bitar som en
// MCP-server behöver kör redan server-side i prod — intaget (ingest-feed /
// ingest-store), plan-motorn (buildCatalogPlan, "0 store-beroende, 0 credits"),
// den publika renderingen (shared_catalogs + /share/:id) och PDF:en. Det enda
// som bara fanns i klienten var KOMPOSITIONEN: `applyCatalogPlan` skriver
// planen genom zustand-actions, och snapshotten plockas sedan ur storen med
// `buildCatalogSnapshot`. En server kan inte göra något av det.
//
// Den här filen stänger gapet. Samma plan in, samma snapshot ut — men rent.
//
// TRE REGLER (specens §"De tre reglerna", och de är inte kosmetiska):
//
//  1. IMPORTERA, SKRIV ALDRIG AV. Varje regel som avgör hur katalogen ser ut
//     hämtas från sin befintliga hemvist: nolltillståndet ur `catalogDefaults`,
//     grupperingen ur `grouping`, sidvalet ur `afterImport.specialPagesForImport`,
//     bildurvalet ur `mirrorCsvImages.collectImageRecords`. Två producenter av
//     samma form som skriver av varandra är precis defektklassen bakom
//     labelStyle-läckan (2026-09-03) och de fyra "två bilder av datat"-buggarna.
//     Paritetstestet (tests/unit/planToSnapshot.test.js) är kortets kärna.
//
//  2. BILDER FÖRBLIR URL:er. Klientvägen bär base64 i biblioteket eftersom
//     användaren laddar upp filer; servern får ALDRIG hämta och bädda in. En
//     katalog med 200 produkter hade blivit en flersidig megabyte-rad i
//     Postgres, och servern en bildproxy med SSRF-yta. `images-as-roles-url-
//     citizens` (done) gör redan URL-bilder till fullvärdiga biblioteksbilder,
//     så renderaren ser ingen skillnad.
//
//  3. SKYDDSRÄCKE 1 GÄLLER SERVERN OCKSÅ. Ingen ny datamodell, ingen parallell
//     renderare — snapshotten har exakt formen `buildCatalogSnapshot` redan
//     producerar (`v: 1`, fem skivor), och `/share/:id` renderar den oförändrad.

import { defaultDocumentStyles, defaultSpecialPages, defaultPageOrder } from '../data/catalogDefaults';
import { DEFAULT_COVER_EYEBROW, defaultCoverTitle } from '../lib/coverDefaults';
import { specialPagesForImport } from '../lib/afterImport';
import { groupingFromHeaders } from '../lib/grouping';
import { collectImageRecords } from '../utils/mirrorCsvImages';
import { sharedContactProfile } from '../lib/coverObjects';

// Deterministiska id:n. Servern får inte använda Math.random()/Date.now() som
// identitet: två anrop med samma data ska ge samma snapshot, annars går
// paritetstestet inte att skriva och en omkörning ser ut som en ändring.
function seqId(prefix, n) {
  return `${prefix}_${n}`;
}

/**
 * Bildbiblioteket som ett FÄRSKT träd (server-vägen har inget befintligt
 * bibliotek att smälta in i). Samma urval som klienten via collectImageRecords;
 * bara skrivstrategin skiljer — se regel 1.
 */
function foldersFromTable(headers, rows, rootName = 'Import') {
  const columns = collectImageRecords(headers, rows);
  if (!columns.length) return [];
  let n = 0;
  const children = columns.map((col) => ({
    id: seqId('fld', ++n),
    name: col.column,
    children: [],
    images: col.records.map((rec) => ({
      id: seqId('img', ++n),
      createdAt: 0, // deterministiskt: snapshotten är data, inte en händelse
      ...rec,
    })),
  }));
  return [{ id: seqId('fld', 0), name: rootName, children, images: [] }];
}

/**
 * planToSnapshot({ plan }) → share-snapshot (samma form som buildCatalogSnapshot).
 *
 * Speglar `applyCatalogPlan` steg för steg, i samma ordning och med samma
 * villkor, men komponerar i stället för att skriva:
 *   1. produktdata + speglade bilder
 *   2. mallens documentStyles ovanpå nolltillståndet
 *   2b. grupperingen — bara när planen FANN kategorikolumner (annars är en
 *       platt lista ärligt), med chapterOrder 'source' = handlarens kuratering
 *   3. varumärket — bara satta fält
 *   4. omslagsbilden — bara när planen fann en
 *   5. sidorna datat motiverar (framsida alltid, TOC vid kategorier)
 *
 * @param {{plan: object, rootFolderName?: string}} p
 * @returns {object} snapshot med `v: 1`
 */
export function planToSnapshot({ plan, rootFolderName = 'Import' } = {}) {
  if (!plan) return null;
  const headers = Array.isArray(plan.headers) ? plan.headers : [];
  const rows = Array.isArray(plan.rows) ? plan.rows : [];

  // 2. Mallens stilar ovanpå nolltillståndet — samma shallow-merge som
  //    storens setDocumentStyle gör.
  let documentStyles = { ...defaultDocumentStyles, ...(plan.documentStyles || {}), fitRows: 'pending' };

  // 2b. Grupperingen. Villkoret är applyCatalogPlan:s, ordagrant: bara när
  //     planen faktiskt hittade kategorikolumner.
  if (Array.isArray(plan.groupBy) && plan.groupBy.length && headers.length) {
    const grouping = groupingFromHeaders(headers);
    if (grouping) documentStyles = { ...documentStyles, grouping, chapterOrder: 'source', thinChapterHeader: 'inline' };
  }

  // 5. Sidorna. Samma regel som alla andra dörrar (afterImport): framsidan
  //    alltid, innehållsförteckningen bara när datat bär kategorier.
  const specialPages = defaultSpecialPages();
  for (const id of specialPagesForImport(headers, { chapters: !plan.thinChapters })) {
    if (specialPages[id]) specialPages[id] = { ...specialPages[id], enabled: true };
  }

  // 4. Omslagsbilden — planen har redan valt den (pickCoverImage, miljöbild
  //    före packshot). Skrivs bara när den finns; en tom hjältebild är inget val.
  if (plan.coverImage && specialPages.page_front) {
    specialPages.page_front = { ...specialPages.page_front, heroImage: plan.coverImage, heroImageAuto: plan.coverImage, heroImageAutoFrom: '' };
  }

  // 4b. Omslagets TEXT — samma färdiga rad som klientvägens `seedCoverText`
  //     skriver (afterImport.js). Paritetstestet mot buildCatalogSnapshot
  //     fäller varje glidning här, och det gjorde det direkt när klienten fick
  //     titeln men servern inte: en MCP-genererad katalog hade fått ett
  //     namnlöst omslag där appens hade en komponerad titel. Samma villkor som
  //     klienten: bara TOMMA fält skrivs.
  if (specialPages.page_front) {
    const front = specialPages.page_front;
    const patch = {};
    if (!String(front.frontEyebrow || '').trim()) patch.frontEyebrow = DEFAULT_COVER_EYEBROW;
    if (!String(front.frontTitle || '').trim()) patch.frontTitle = defaultCoverTitle(plan.brand?.brandName);
    if (Object.keys(patch).length) specialPages.page_front = { ...front, ...patch };
  }

  // 3. Varumärket — bara satta fält, precis som applyCatalogPlan.
  const brand = plan.brand || {};
  const profile = {
    companyName: brand.companyName || '',
    brandName: brand.brandName || '',
    brandStory: brand.story || '',
    brandImage: '',
    brandLogo: brand.logo || '',
    seasonTitle: '',
    seasonSubtitle: '',
    seasonImage: '',
    seasonDescription: '',
    seasonBgColor: '',
    // Samma kontaktnycklar som klientvägens delningssnapshot — planen bär inga
    // kontaktuppgifter, så alla blir tomma, men formen måste vara densamma.
    ...sharedContactProfile(specialPages, {}),
  };

  return {
    v: 1,
    // Kapitelbilderna ur planen — samma som klientvägens `updateCategoryImage`.
    table: { headers, rows, categoryImages: { ...(plan.chapterImages || {}) }, categoryDescriptions: {}, collectionImages: {}, collectionDescriptions: {} },
    catalog: {
      specialPages,
      pageOrder: defaultPageOrder(),
      _nextId: 1,
      documentStyles,
      overrides: {},
    },
    profile,
    images: { folders: foldersFromTable(headers, rows, rootFolderName), customRoles: [] },
    // `null` = auto-detect (useUiPrefsStore rad 45–46: "null = auto-detect,
    // [] = user cleared"). Jag skrev först 'main' här på ren gissning, och
    // paritetstestet fällde det på första körningen — vilket är precis varför
    // testet skrevs före koden var klar. Auto-detect är dessutom RÄTT för en
    // maskingenererad katalog: renderaren väljer bildtyp ur datat.
    uiPrefs: { catalogProductImageType: null, catalogCategoryImageType: null },
  };
}

export default planToSnapshot;
