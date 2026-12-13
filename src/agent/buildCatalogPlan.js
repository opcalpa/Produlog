// buildCatalogPlan.js — dirigentens RENA kärna (0 store-beroende, 0 credits).
//
// Kort: agent-conductor-core (strategisk pivot 2026-06-26).
// Kedjar de redan programmatiska bitarna till en KATALOGPLAN — ett rent
// dataobjekt — UTAN att röra någon zustand-store eller DOM. Det är därför
// den är "huvudlös/ren från start": exakt samma kärna återanvänds av Fas 5
// (MCP/Shopify-app) server-side. applyCatalogPlan() (i generateCatalog.js)
// är den enda biten som skriver till stores.
//
// SKYDDSRÄCKE 2: helt deterministisk. Ingen LLM, inga credits här.

import { parseCSV } from '../utils/csv';
import { inferColumnTypes } from '../utils/inferColumnTypes';
import { pickCoverImage, pickChapterImages } from './coverCandidates';
import { mapTemplateToDocumentStyles } from '../data/catalogTemplates';
import { resolveVibe } from './vibeRules';
import { defaultDocumentStyles } from '../data/catalogDefaults';
import { chaptersCarry } from '../lib/grouping';

// Slå ihop parsade headers + inferens-förslag till FÄRDIGA headers.
// Speglar exakt ColumnReviewStep.jsx (rad 81–89) så agent-läget och det
// manuella granskningssteget producerar identiska header-objekt.
function mergeHeaderTypes(headers, suggestions) {
  return headers.map((h, i) => {
    const d = suggestions[i] || { type: 'text' };
    const next = { id: h.id, name: h.name, type: d.type };
    if (d.type === 'image-library' && d.imageRole) next.imageRole = d.imageRole;
    if (d.type === 'category' && d.categoryLevel) next.categoryLevel = d.categoryLevel;
    if (d.type === 'price') next.currency = d.currency || 'kr';
    // Semantic roles (accessory-link) ride along so an imported "Tillbehör
    // till" column drives the accessory strip without any manual step.
    if (d.role) next.role = d.role;
    return next;
  });
}

// Typa en RÅ tabell (headers utan type + rows) med exakt samma regel som
// csv-vägen använder. Exporterad så källadaptrarna (feed-URL, Shopify, Woo)
// kan återanvända den i stället för att var och en bygga sin egen typning —
// två kopior av den regeln är precis den två-bilder-av-datat-klass som redan
// kostat oss fyra gånger. Ren, ingen store, inga credits.
export function typeTable({ headers, rows } = {}) {
  const h = Array.isArray(headers) ? headers : [];
  const r = Array.isArray(rows) ? rows : [];
  return { headers: mergeHeaderTypes(h, inferColumnTypes(h, r)), rows: r };
}

// Normalisera ett löst brandProfile-objekt till de fält adaptern sätter.
// Allt valfritt — saknas något hoppas det bara över (additivt).
function normalizeBrand(brandProfile = {}) {
  const brand = {};
  if (brandProfile.name || brandProfile.brandName) {
    brand.brandName = brandProfile.name || brandProfile.brandName;
  }
  if (brandProfile.companyName) brand.companyName = brandProfile.companyName;
  if (Array.isArray(brandProfile.colors) && brandProfile.colors.length) {
    // Acceptera ['#fff', ...] ELLER [{ name, hex }, ...].
    brand.colors = brandProfile.colors.map((c, i) =>
      typeof c === 'string'
        ? { name: ['Primary', 'Secondary', 'Accent'][i] || `Color ${i + 1}`, hex: c }
        : { name: c.name || `Color ${i + 1}`, hex: c.hex },
    );
  }
  if (brandProfile.logo || brandProfile.brandLogo) brand.logo = brandProfile.logo || brandProfile.brandLogo;
  if (brandProfile.story || brandProfile.brandStory) brand.story = brandProfile.story || brandProfile.brandStory;
  // Adressen katalogen kom ifrån. Bärs bara vidare — planen är fortfarande ren
  // och gör ingenting med den; `applyCatalogPlan` sätter sidhuvudets text ur
  // den (`page-header-off-by-default`). Utan den här raden hade onboardingens
  // dörr gett en katalog UTAN sidhuvud medan verktygets dörr gav en med — samma
  // "samma butik, halva resultatet" som afterImport.js finns för att förhindra.
  if (brandProfile.siteUrl || brandProfile.url) brand.siteUrl = brandProfile.siteUrl || brandProfile.url;
  return brand;
}

/**
 * buildCatalogPlan({ csv, vibe, brandProfile }) — REN. Inga sidoeffekter.
 *
 * @param {object}  input
 * @param {string}  input.csv           Rå CSV-text.
 * @param {string}  input.vibe          Fri vibe-text ("skandinaviskt, dämpat").
 * @param {object} [input.brandProfile] { name?, colors?, logo?, story?, ... }
 * @returns {{
 *   headers: object[],          // färdigtypade headers (importeras rakt av)
 *   rows: object[],
 *   columnTypes: object[],      // inferens-förslagen (för beslutsraden)
 *   template: object,           // vald arketyp
 *   documentStyles: object,     // mappade stilar + vibe-justeringar
 *   brand: object,              // normaliserade brand-fält att sätta
 *   groupBy: { name, level }[], // kategorikolumner i nivåordning
 *   decisions: object[],        // agentens val (review-rail-curation-ui)
 * }}
 */
export function buildCatalogPlan({ csv, headers: preHeaders, rows: preRows, vibe, brandProfile } = {}) {
  // 1. Parsa + inferera kolumntyper (rena utils) — ELLER ta emot redan typade
  //    headers/rows direkt (in-app-dirigenten designar den befintliga tabellen
  //    utan att re-importera; samma rena kärna, ingen ny väg). Additivt: csv-
  //    vägen är orörd.
  let finalHeaders, rows, columnTypes;
  if (Array.isArray(preHeaders) && Array.isArray(preRows)) {
    finalHeaders = preHeaders;
    rows = preRows;
    columnTypes = preHeaders.map((h) => ({ type: h.type || 'text' }));
  } else {
    const parsed = parseCSV(csv || '');
    columnTypes = inferColumnTypes(parsed.headers, parsed.rows);
    finalHeaders = mergeHeaderTypes(parsed.headers, columnTypes);
    rows = parsed.rows;
  }

  // 2. Vibe → mall + deterministiska justeringar (0 credits).
  const vibeResult = resolveVibe(vibe);

  // 3. Mall → documentStyles, lägg vibe-patch ovanpå.
  const documentStyles = {
    ...mapTemplateToDocumentStyles(vibeResult.template),
    ...vibeResult.adjustments,
  };

  // 4. Brand.
  const brand = normalizeBrand(brandProfile);

  // 4b. En BUTIKSIMPORT landar alltid i kort, bild först (mätt 2026-11-26 inför
  //     LinkedIn). Mallar som `tokyo-precision` har tabell, och en butik vars
  //     sajt läses som "precis" fick en prislista med frimärksstora bilder:
  //     oläslig i mobilen (390 px) och inget WOW efter omslaget. Det är butikens
  //     BILDER som är smakprovet. Mallens övriga form (typsnitt, färger, linjer)
  //     står kvar, och tabellen är ett klick bort i Layout. CSV och den inbyggda
  //     dirigenten (designExistingCatalog) berörs inte: de saknar siteUrl.
  const storeImport = !!brand.siteUrl;
  if (storeImport && documentStyles.layout === 'table') documentStyles.layout = 'cards';

  // 5. Härled grupperingsstrategi ur kategorikolumnerna (implicit i appen).
  let groupBy = finalHeaders
    .filter((h) => h.type === 'category')
    .map((h) => ({ name: h.name, level: h.categoryLevel || 1 }))
    .sort((a, b) => a.level - b.level);

  // 5b. R0: bär kapitlen sig? Mätt mot den layout katalogen faktiskt får
  //     (mallens kort per rad, annars startläget). Ett sortiment där de flesta
  //     produkterna står ensamma i sin kategori blir ett grid utan kapitel;
  //     kategorin står kvar i tabellen och grupperingen är ett klick bort.
  const carry = groupBy.length
    ? chaptersCarry(finalHeaders, rows, {
      perRow: documentStyles.cardsPerRow ?? defaultDocumentStyles.cardsPerRow,
      layout: documentStyles.layout ?? defaultDocumentStyles.layout,
    })
    : null;
  const thinChapters = !!carry && !carry.carry;
  if (thinChapters) groupBy = [];

  const imageRoles = finalHeaders
    .filter((h) => h.type === 'image-library')
    .map((h) => h.imageRole || 'main');

  // 6. Beslutsrad-data (förbrukas senare av review-rail-curation-ui).
  const decisions = [
    { key: 'template', label: 'Mall', labelKey: 'genDecTemplate', value: vibeResult.template.name, reason: vibeResult.reason },
    {
      key: 'group',
      label: 'Gruppering',
      labelKey: 'genDecGroup',
      value: groupBy.length ? groupBy.map((g) => g.name).join(' › ') : 'Ingen (platt lista)',
      ...(groupBy.length ? {} : { valueKey: 'genDecGroupNone' }),
      reason: groupBy.length
        ? `Hittade ${groupBy.length} kategorikolumn(er) och grupperade på dem`
        : thinChapters
          ? `${carry.chapters} kategorier på ${carry.products} produkter: de flesta skulle stå ensamma under sin rubrik, så produkterna står tätt utan kapitel`
          : 'Inga kategorikolumner hittades',
    },
    {
      key: 'images',
      label: 'Bildroller',
      labelKey: 'genDecImages',
      ...(imageRoles.length ? {} : { valueKey: 'genDecImagesLibrary' }),
      // No image COLUMN in the data isn't a gap — the renderer resolves product
      // images from the image library. Say that, so uploaded/linked library
      // images don't read as "didn't come through" (cowork fynd 8).
      value: imageRoles.length ? [...new Set(imageRoles)].join(', ') : 'Från bildbiblioteket',
      reason: imageRoles.length
        ? `${imageRoles.length} bildkolumn(er) identifierade`
        : 'Inga bildkolumner i datan — produktbilder hämtas ur bildbiblioteket',
    },
    {
      key: 'columns',
      label: 'Kolumntyper',
      labelKey: 'genDecColumns',
      value: `${finalHeaders.length} kolumner`,
      valueKey: 'genDecColumnsN',
      valueArgs: [finalHeaders.length],
      reason: summarizeColumnTypes(finalHeaders),
    },
  ];
  if (vibeResult.adjustmentLabels.length) {
    decisions.push({
      key: 'adjustments',
      label: 'Justeringar',
      labelKey: 'genDecAdjust',
      value: vibeResult.adjustmentLabels.join(', '),
      valueEn: (vibeResult.adjustmentLabelsEn || []).join(', '),
      reason: 'Härledda direkt ur vibe-texten',
    });
  }
  if (brand.brandName || brand.colors) {
    decisions.push({
      key: 'brand',
      label: 'Varumärke',
      labelKey: 'genDecBrand',
      value: brand.brandName || '(färger satta)',
      ...(brand.brandName ? {} : { valueKey: 'genDecBrandColours' }),
      reason: brand.colors ? `${brand.colors.length} brandfärg(er) applicerade` : 'Brandnamn satt',
    });
  }

  // Omslagsbilden — hämtad ur datat, inte uppfunnen (`ur-goatlane-cover-void`).
  // Beslutet blir en RAD, inte magi: "Vi läste av"-panelen visar var bilden kom
  // ifrån och hon byter den med ett klick. Utan bild sägs det rakt ut, så ett
  // typografiskt omslag läser som ett val och inte som ett fel.
  const coverImage = pickCoverImage(finalHeaders, rows);
  decisions.push({
    key: 'cover',
    label: 'Omslag',
    labelKey: 'genDecCover',
    value: coverImage ? 'Bild från din data' : 'Typografiskt (ingen bild)',
    valueKey: coverImage ? 'genDecCoverImage' : 'genDecCoverType',
    reason: coverImage
      ? 'Första produktbilden i din egen ordning — byt den på omslaget'
      : 'Inga bild-URL:er i datan — omslaget bygger på typografi',
  });

  // Kapitelbilderna — utan dem blir Overlay/Editorial/Full page en helfärgad
  // ruta (`chapter-image-from-chapter-products`). Bara när planen grupperar:
  // utan kapitel finns inga rubriker att bära en bild.
  const chapterImages = groupBy.length ? pickChapterImages(finalHeaders, rows, { exclude: [coverImage] }) : {};

  return {
    headers: finalHeaders,
    rows,
    columnTypes,
    template: vibeResult.template,
    documentStyles,
    brand,
    groupBy,
    thinChapters,
    coverImage,
    chapterImages,
    decisions,
  };
}

function summarizeColumnTypes(headers) {
  const counts = {};
  for (const h of headers) counts[h.type] = (counts[h.type] || 0) + 1;
  return Object.entries(counts).map(([type, n]) => `${n}× ${type}`).join(', ');
}

export { mergeHeaderTypes, normalizeBrand };
