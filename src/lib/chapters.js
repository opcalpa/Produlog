// chapters.js — kapitlen som modell (kort `chapter-scoped-layout`).
//
// Ett KAPITEL är en sammanhängande radföljd med samma primära kategorivärde —
// alltså exakt det gruppindelningen redan producerar: en `_groupHeader`-rad
// följd av sina produkter. Utan gruppering finns ett enda kapitel, och då är
// hela kapitel-motorn en no-op (dagens väg, bit för bit).
//
// VARFÖR KAPITLET OCH INTE SIDAN: produktsidorna är HÄRLEDDA. En justering
// nycklad på "sida 3" byter tyst innehåll så fort en produkt läggs till, ett
// typsnitt växer eller en bild byts — se pagineringsfällan i
// `scope-vocabulary-per-anchor`. Kapitlet flyttar med sitt innehåll.
//
// Nyckeln är kategorins BASVÄRDE, samma som `categoryImages`/
// `categoryDescriptions` redan använder, och samma som `renameCategoryValue`
// kaskaderar. Ingen ny identitet, ingen ny kaskad.

// Vad ett kapitel får styra. FORM och sid-möbler — aldrig typsnitt, aldrig
// accent: de är identitet och bor på dokumentet (`template-building-blocks-flip`).
// Listan är en allow-lista med flit: en okänd nyckel ska inte kunna smyga in
// identitet via en kapitelstil.
export const CHAPTER_STYLE_KEYS = [
  'layout', 'cardsPerRow', 'labelStyle', 'rowGap', 'columnGap', 'sectionSpacing',
  'productImageRatio', 'cardDensity', 'categoryHeaderStyle', 'featuredMode', 'featuredNth',
  'imageStyle', 'imageShadow', 'heroFullBleed', 'accessoriesDisplay',
  // Färgvarianternas FORM får avvika per kapitel (prickar i "Ytterkläder",
  // ren text i ett tyst kapitel) — precis som accessoriesDisplay. Färgernas
  // VÄRDEN är produktdata och står i tabellen, aldrig här.
  'colorVariantsDisplay', 'colorVariantsAlign', 'colorVariantsMax', 'colorVariantsGap',
  'colorVariantsLabelPos',
  'catalogBgColor', 'pageMargin',
  'lifestyleEnabled', 'lifestyleEdge', 'lifestyleSize', 'lifestyleSource', 'lifestyleImage', 'lifestyleScrim',
];

/**
 * Dela radflödet i kapitel. En `_groupHeader` startar ett nytt kapitel; rader
 * före den första headern bildar ett inledande kapitel utan nyckel.
 *
 * @returns [{ key: string|null, rows: row[] }]
 */
export function splitByGroupHeaders(rows = []) {
  if (!rows.length) return [];
  const chapters = [];
  let current = null;

  for (const row of rows) {
    // Bara PRIMÄRA gruppheaders (`_groupLevel === 0`) bryter — en
    // underkategori ärver sitt kapitels form (beslut (d), Calle 2026-08-26).
    if (row?._groupHeader && (row._groupLevel ?? 0) === 0) {
      current = { key: chapterKeyOf(row), rows: [row] };
      chapters.push(current);
      continue;
    }
    if (!current) {
      current = { key: null, rows: [] };
      chapters.push(current);
    }
    current.rows.push(row);
  }
  return chapters;
}

/**
 * Kapitlets nyckel = `_chapterKey` på gruppheadern, satt av CatalogPage till
 * `categoryMetaKey(kolumn, basvärde)`. Alltså EXAKT samma nyckel som
 * kategoribilder och -beskrivningar redan använder: roll-baserad, oberoende av
 * kolumnnamn, och kaskaderad av `renameCategoryValue`. Aldrig `categoryName` —
 * den är den ÖVERSATTA etiketten, och en kapitelstil får inte försvinna för att
 * katalogen visas på ett annat språk.
 */
export function chapterKeyOf(headerRow) {
  const k = headerRow?._chapterKey;
  const s = k == null ? '' : String(k).trim();
  return s || null;
}

/**
 * Kapitlets effektiva stil = dokumentets stil + kapitlets egna FORM-nycklar.
 * Okända nycklar filtreras bort (allow-listan ovan). Saknas kapitelstil
 * returneras dokumentets objekt OFÖRÄNDRAT — samma referens, så React-memo och
 * paginerarnas beroendelistor ser ingen förändring alls. Det är nollregressionen
 * i praktiken, inte bara i teorin.
 */
export function effectiveChapterStyles(documentStyles = {}, key) {
  const all = documentStyles.chapterStyles;
  if (!all || !key) return documentStyles;
  const own = all[key];
  if (!own) return documentStyles;

  const patch = {};
  for (const k of CHAPTER_STYLE_KEYS) {
    if (own[k] !== undefined) patch[k] = own[k];
  }
  if (!Object.keys(patch).length) return documentStyles;
  return { ...documentStyles, ...patch };
}

/**
 * Brytregeln (beslut (b), Calle 2026-08-26): ett kapitel vars FORM skiljer sig
 * från föregående börjar på ny sida. Två renderare kan inte dela en sida, och
 * två `cardsPerRow` kan inte dela ett CSS-grid. Kapitel med identisk form
 * flyter ihop precis som i dag.
 *
 * Jämförelsen sker på de nycklar som faktiskt ändrar geometrin — inte på hela
 * stilobjektet, annars hade en färgändring brutit sidan i onödan.
 */
const GEOMETRY_KEYS = [
  'layout', 'cardsPerRow', 'labelStyle', 'rowGap', 'columnGap', 'sectionSpacing',
  'productImageRatio', 'cardDensity', 'heroFullBleed', 'pageMargin', 'featuredMode',
  'lifestyleEnabled', 'lifestyleEdge', 'lifestyleSize',
];

export function formSignature(styles = {}) {
  return GEOMETRY_KEYS.map((k) => `${k}:${styles[k] ?? ''}`).join('|');
}

export function startsNewPage(prevStyles, nextStyles) {
  if (!prevStyles) return false; // första kapitlet börjar där flödet börjar
  return formSignature(prevStyles) !== formSignature(nextStyles);
}

/** Har katalogen några kapitelstilar alls? Grinden för hela kapitel-läget. */
export function hasChapterStyles(documentStyles = {}) {
  const all = documentStyles?.chapterStyles;
  return !!all && Object.keys(all).length > 0;
}

/**
 * FORM-KÖRNINGAR — pagineringens verkliga enhet.
 *
 * Intilliggande kapitel med identisk form slås ihop till EN körning och mäts
 * tillsammans. Det är skillnaden mellan en fix och en regression: mäter man
 * varje kapitel för sig blir kapitelgränsen en sidgräns, och varje grupperad
 * katalog som finns i dag hade paginerat om sig (kapitel som flyter ihop på en
 * sida hade fått var sin). Utan `chapterStyles` har alla kapitel samma form →
 * EN körning → exakt dagens sidor.
 *
 * @returns [{ rows, styles, signature, chapterKeys }]
 */
export function buildFormRuns(rows = [], documentStyles = {}) {
  const chapters = splitByGroupHeaders(rows);
  const runs = [];
  for (const chapter of chapters) {
    if (!chapter.rows.length) continue;
    const styles = effectiveChapterStyles(documentStyles, chapter.key);
    const signature = formSignature(styles);
    const last = runs[runs.length - 1];
    if (last && last.signature === signature) {
      last.rows.push(...chapter.rows);
      if (chapter.key) last.chapterKeys.push(chapter.key);
    } else {
      runs.push({
        rows: [...chapter.rows],
        styles,
        signature,
        chapterKeys: chapter.key ? [chapter.key] : [],
      });
    }
  }
  return runs;
}

// ── Tunna kapitel (kort `chapters-thin-pack-rules`, R1) ──────────────────────
//
// Calle 2026-11-05 (Björk): "väldigt många kategorier har bara 1 produkt … 1 hel
// egen sida per kategori känns inte optimalt." Mätt: ingen regel bryter sidan
// per kapitel; det är bandets höjd. Ett bildband (overlay/banner/editorial) är
// förtjänat av VOLYM: ett kapitel som ryms på en rad får den tunna rubriken, så
// två–tre tunna kapitel delar sida. Den tunna formen är `rule` (hårlinje + text,
// målar aldrig ett band): `inline` målar `groupHeaderBg`, som i en importerad
// katalog utan mallfärg är catalogDefaults ljusindigo (mätt på Björk-PDF:en).
//
// 🔑 AVGÖRS NÄR SIDAN RITAS, INTE VID IMPORTEN (Calles villkor: "olika
// layout-options gör att bilderna tar olika storlek"). Ett kapitel med 3
// produkter är tunt med 4 per rad och fyllt med 2 per rad; ett sparat val per
// kapitel hade blivit fel vid första layoutbytet. Höjderna mäts som alltid i
// DOM:en av pagineraren, så regeln behöver inga px.
//
// Storleken är HELA kapitlets (`_chapterSize`, satt där rubrikraden byggs), inte
// sidans del av det: annars byter rubriken stil när sidan bryts, och
// pagineringen kan pendla.

const BAND_STYLES = new Set(['overlay', 'banner', 'editorial']);
/** Ett kapitel på högst så här många produktrader får den tunna rubriken. */
export const THIN_MAX_ROWS = 2;

/**
 * Kapitelrubrikens stil för den här raden.
 * @param {object} row  rubrikraden (`_groupHeader`, `_chapterKey`, `_chapterSize`)
 * @param {object} ds   dokumentets stilar
 * @returns {string}    'rule' (tunt) | 'overlay' | …
 */
export function chapterHeaderStyle(row = {}, ds = {}) {
  const own = row._chapterKey ? ds.chapterStyles?.[row._chapterKey]?.categoryHeaderStyle : undefined;
  if (own) return own; // hennes val för just det här kapitlet vinner alltid
  const base = ds.categoryHeaderStyle || 'inline';
  if (ds.thinChapterHeader !== 'inline' || !BAND_STYLES.has(base)) return base;
  const size = Number(row._chapterSize) || 0;
  if (!size) return base;
  const eff = effectiveChapterStyles(ds, row._chapterKey);
  const perRow = Number(eff.cardsPerRow ?? ds.cardsPerRow ?? 3) || 3;
  // Hjältekortet tar två spalter av första raden: en extra plats.
  const slots = size + (eff.featuredMode === 'first-in-category' ? 1 : 0);
  // R1′ (Fable 2026-11-05, specs/tunna-kapitel-dom-2026-11-05.md): bandet är en
  // kapitelÖPPNARE och förtjänar sin höjd bara när kapitlet fyller en sida, dvs.
  // minst tre rader (3-rader-regeln, `fit-three-rows`). Ett kapitel på en eller
  // två rader får den tunna rubriken. Mätt på Drakenberg (6 · 7 · 4 vid 4 per
  // rad): med gränsen en rad fick alla band, och band + två rader fyller exakt
  // en sida, så tre halvtomma sidor.
  return Math.ceil(slots / perRow) <= THIN_MAX_ROWS ? 'rule' : base;
}

/** Har regeln gjort just den här rubriken tunn (och inte hon själv)? */
export function chapterHeaderThinned(row = {}, ds = {}) {
  const own = row._chapterKey ? ds.chapterStyles?.[row._chapterKey]?.categoryHeaderStyle : undefined;
  if (own) return false;
  return chapterHeaderStyle(row, ds) !== (ds.categoryHeaderStyle || 'inline');
}
