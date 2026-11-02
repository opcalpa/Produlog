// ingestFolder.js — "Folder in. Catalog out." (Fas 1, deterministisk, 0 credits)
//
// EN ingest-pipeline, oavsett var man släpper mappen (onboarding-dörr, Kaisa,
// bildbiblioteket). Speglar dirigentens split:
//   • buildIngestPlan(manifest)  — HELT REN (0 store/DOM/I/O). Klassar filer,
//     härleder kategorier ur mappträdet, bygger ELLER syntetiserar tabellen,
//     taggar bilder, länkar bild↔SKU, samlar luckor + beslut. Testbar i node.
//   • applyIngestPlan(plan)      — enda biten som skriver: bildträd →
//     useImageStore, tabell+stilar → generateCatalog, SKU-länkning. Additivt.
//   • readDroppedItems / readDirectoryFileList — läser en OS-mapp (drag-drop
//     eller <input webkitdirectory>) till ett rent manifest.
//
// Resultatet är ETT berikat bildbibliotek kopplat till strukturerad data som
// direkt blir en snygg katalog. Samma kanoniska stores som allt annat — ingen
// parallell datamodell. SKU/namn/pris-heuristik lånas ALLTID från cardColumns
// (aldrig egna mönster — "två-bilder-av-datat"-buggklassen).

import { parseCSV, generateCSV } from '../utils/csv';
import { readOneImage } from '../lib/imageUpload';
import { analyzeImage, extractProductData } from '../utils/imageAnalyzer';
import { collectSkus } from '../lib/autoLinkImages';

// --- filklassning ---------------------------------------------------------
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif|bmp|svg|heic|heif)$/i;
// Explicit tabular formats — always a data table. .txt is handled separately
// (only a table if it actually LOOKS tabular; prose .txt must not become rows).
const CSV_EXT = /\.(csv|tsv)$/i;
const TEXT_EXT = /\.txt$/i;
const EXCEL_EXT = /\.(xlsx|xlsm|xlsb|xls)$/i;

function isImageFile(name, type) {
  return (type && type.startsWith('image/')) || IMAGE_EXT.test(name || '');
}
function isCsvFile(name, type) {
  return CSV_EXT.test(name || '') || type === 'text/csv' || type === 'text/tab-separated-values';
}
function isTextFile(name, type) {
  return TEXT_EXT.test(name || '') || type === 'text/plain';
}
function isExcelFile(name, type) {
  return EXCEL_EXT.test(name || '')
    || (type || '').includes('spreadsheetml') // .xlsx
    || type === 'application/vnd.ms-excel';    // .xls
}

// A .txt file is a data table ONLY if it actually looks tabular: several lines
// that share a consistent delimiter with ≥2 columns. Otherwise it's prose (a
// readme, notes) and must land in the gaps — never blindly parsed into phantom
// product rows. Checks the Swedish semicolon first (parseCSV smart-detects it).
export function looksTabular(text) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  if (lines.length < 2) return false;
  for (const delim of [';', ',', '\t']) {
    const cols = lines.map((l) => l.split(delim).length);
    if (cols[0] < 2) continue;
    const match = cols.filter((c) => c === cols[0]).length;
    if (match / cols.length >= 0.6) return true;
  }
  return false;
}

// --- filnamn → produktnyckel (för syntes utan kalkylark) ------------------
// "ABC-123_main.jpg" → "ABC-123", "oak-chair-lifestyle.jpg" → "oak-chair",
// "LMP-005-detail-2.jpg" → "LMP-005". Kapar avslutande ROLL-ord (main/detail/…),
// och en avslutande siffra BARA om den sitter efter ett roll-ord (ett
// sekvensindex som "detail-2") — aldrig en bar SKU-siffra ("ABC-123" bevaras).
// Konservativt med flit: hellre två rader för samma produkt (som Kaisa/du slår
// ihop) än att felaktigt slå ihop två olika SKU:er.
const TRAILING_ROLE_TOKEN =
  /^(main|hero|front|web|webshop|shop|packshot|pack|detail|detalj|closeup|macro|lifestyle|miljo|mood|ambient|variant|color|colour|farg|angle|side|back|top|bottom|group|set|bundle|banner|header|cover|bg|background|logo|campaign|kampanj|promo|sale)$/i;
const PURE_NUMBER = /^\d{1,3}$/;

function splitBase(name) {
  return String(name || '').replace(/\.[^.]+$/, '').split(/[_\-\s.]+/).filter(Boolean);
}
export function productKeyFromFilename(name) {
  const parts = splitBase(name);
  let changed = true;
  while (changed && parts.length > 1) {
    changed = false;
    const last = parts[parts.length - 1];
    if (TRAILING_ROLE_TOKEN.test(last)) { parts.pop(); changed = true; continue; }
    // A trailing pure number is a sequence index only if a role word precedes it.
    if (PURE_NUMBER.test(last) && parts.length > 1 && TRAILING_ROLE_TOKEN.test(parts[parts.length - 2])) {
      parts.pop(); parts.pop(); changed = true;
    }
  }
  return parts.join('-') || (splitBase(name)[0] || 'item');
}

// Roles that describe a marketing/brand asset, not a sellable product — such an
// image should NOT spawn its own product row during synthesis (it still imports
// to the library). Uses the canonical role detector (analyzeImage w/o data).
const NON_PRODUCT_ROLES = new Set(['banner', 'logo', 'campaign']);
// The role detector is token-exact, so "brandlogo.png" (no separator) never
// resolves to role 'logo'. This catches a few UNAMBIGUOUS brand-asset words as a
// substring — words that essentially never appear in a real product name — so
// such files don't become phantom product rows during synthesis.
const BRAND_FILENAME_RE = /logo|favicon|watermark|letterhead|brandmark/i;
function isBrandAsset(name, folderPath) {
  const role = analyzeImage(name, folderPath, null).roles[0];
  return NON_PRODUCT_ROLES.has(role) || BRAND_FILENAME_RE.test(String(name || ''));
}
function titleCase(key) {
  return String(key || '').split(/[-_\s]+/).filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'Untitled';
}

// --- kategorier ur mappträdet --------------------------------------------
// Varje bilds path-segment blir kategorinivåer. Om ALLA bilder delar samma
// första segment (den släppta rot-/produktmappen) kapas det — det är behållaren,
// inte en kategori.
function categorySegmentsFor(image, commonPrefixLen) {
  return (image.path || []).slice(commonPrefixLen);
}
function commonPrefixLength(images) {
  const paths = images.map((i) => i.path || []).filter((p) => p.length);
  if (paths.length < 2) return 0;
  let n = 0;
  const first = paths[0];
  for (; n < first.length; n++) {
    if (!paths.every((p) => p[n] === first[n])) break;
  }
  // Behåll minst ett segment som kategori om trädet är platt under prefixet.
  const maxDepth = Math.max(...paths.map((p) => p.length));
  return Math.min(n, Math.max(0, maxDepth - 1));
}

// --- multi-sheet merge ----------------------------------------------------
// Two spreadsheets that share the SAME column signature (an Excel export + a
// CSV that are two halves of one price list, or several CSVs) are one dataset.
// Concatenate them, drop exact-duplicate rows, and re-id. Sheets with a
// DIFFERENT signature are NOT force-fitted — mismatched columns concatenated
// blindly is the "two-columns-of-the-same-data" bug class — they're returned as
// `skippedSheets` so the caller can surface them as a gap.
function sheetSignature(headers) {
  return headers.map((h) => String(h.name || '').trim().toLowerCase()).join('|');
}
export function mergeSameSchemaSheets(usableSheets) {
  const base = parseCSV(usableSheets[0].text);
  const headers = base.headers;
  const sig = sheetSignature(headers);
  const seen = new Set();
  const rows = [];
  const rowKey = (r) => r.cells.map((c) => String(c).trim().toLowerCase()).join('');
  const pushRows = (rs) => { for (const r of rs) { const k = rowKey(r); if (!seen.has(k)) { seen.add(k); rows.push(r); } } };
  const mergedFrom = [usableSheets[0].name];
  const skippedSheets = [];
  pushRows(base.rows);
  for (const s of usableSheets.slice(1)) {
    const p = parseCSV(s.text);
    if (sig && sheetSignature(p.headers) === sig) { pushRows(p.rows); mergedFrom.push(s.name); }
    else skippedSheets.push(s.name);
  }
  rows.forEach((r, i) => { r.id = `r${i}`; });
  return { headers, rows, mergedFrom, skippedSheets, from: usableSheets[0].from, multi: mergedFrom.length > 1 };
}

/**
 * buildIngestPlan(manifest, opts) — REN. Inga sidoeffekter.
 *
 * manifest = {
 *   images: [{ name, path: string[], dataUrl }],
 *   sheets: [{ name, path: string[], text }],
 *   others: [{ name, path: string[] }],
 * }
 * opts = { vibe?, brandProfile? }
 *
 * @returns {{
 *   dataMode: 'sheet'|'synth'|'empty',
 *   csv: string,                 // matar generateCatalog (EN väg in)
 *   headers, rows,               // tabellen (för insyn/gaps)
 *   categoryTree,                // { name, children }[] ur mapparna
 *   folders: string[][],         // unika bild-mapp-paths att skapa
 *   images: [{ name, path, dataUrl, tags }],  // taggade bilder
 *   skus: string[],              // för SKU-länkning
 *   links: { matched, unmatched },
 *   gaps: [{ kind, refs, hint }],
 *   decisions: [{ key, label, value, reason }],
 *   vibe, brandProfile,
 * }}
 */
export function buildIngestPlan(manifest = {}, opts = {}) {
  const images = Array.isArray(manifest.images) ? manifest.images : [];
  const sheets = Array.isArray(manifest.sheets) ? manifest.sheets : [];
  const others = Array.isArray(manifest.others) ? manifest.others : [];

  if (!images.length && !sheets.length) {
    return {
      dataMode: 'empty', csv: '', headers: [], rows: [], categoryTree: [], folders: [],
      images: [], skus: [], links: { matched: [], unmatched: [] },
      gaps: others.length ? [{ kind: 'unparsed-file', refs: others.map((o) => o.name), hint: 'Inga bilder eller kalkylark hittades i mappen' }] : [],
      decisions: [{ key: 'empty', label: 'Tomt', value: '0', reason: 'Mappen innehöll varken bilder eller kalkylark' }],
      vibe: opts.vibe, brandProfile: opts.brandProfile,
    };
  }

  const prefixLen = commonPrefixLength(images);
  const catImages = images.map((img) => ({ ...img, cats: categorySegmentsFor(img, prefixLen) }));
  const maxDepth = catImages.reduce((m, i) => Math.max(m, i.cats.length), 0);

  // --- datakälla -----------------------------------------------------------
  let headers, rows, csv, dataMode, productData;
  let sheetMerge = null;
  // Largest sheet first = the base/authoritative one. Multiple sheets with the
  // SAME columns (Excel + CSV that are two parts of one list, or several CSVs)
  // are merged; mismatched ones are surfaced as a gap, never force-fitted.
  const usableSheets = sheets.filter((s) => s.text && s.text.trim()).sort((a, b) => b.text.length - a.text.length);

  if (usableSheets.length) {
    dataMode = 'sheet';
    if (usableSheets.length === 1) {
      // Single sheet → unchanged path (raw text straight to the generator).
      const only = usableSheets[0];
      csv = only.text;
      ({ headers, rows } = parseCSV(csv));
      sheetMerge = { mergedFrom: [only.name], skippedSheets: [], from: only.from, multi: false };
    } else {
      sheetMerge = mergeSameSchemaSheets(usableSheets);
      headers = sheetMerge.headers;
      rows = sheetMerge.rows;
      csv = generateCSV(headers, rows);
    }
    productData = extractProductData(headers, rows);
  } else {
    // Inget kalkylark → syntetisera tabellen UR bilderna (kompisens vision:
    // en välnamngiven bildmapp blir en start-katalog helt utan spreadsheet).
    dataMode = 'synth';
    const groups = new Map(); // productKey → { sku, name, cats }
    for (const img of catImages) {
      // A banner/logo/campaign image has no product identity — import it, but
      // don't turn it into a product row.
      if (isBrandAsset(img.name, (img.path || []).join('/'))) continue;
      const key = productKeyFromFilename(img.name);
      if (!groups.has(key)) groups.set(key, { sku: key, name: titleCase(key), cats: img.cats });
    }
    const catHeaders = Array.from({ length: maxDepth }, (_, i) => ({
      id: `cat${i + 1}`, name: maxDepth === 1 ? 'Category' : `Category ${i + 1}`, type: 'category', categoryLevel: i + 1,
    }));
    headers = [
      { id: 'name', name: 'Name', type: 'text' },
      { id: 'sku', name: 'SKU', type: 'text' },
      ...catHeaders,
      { id: 'image', name: 'Image', type: 'image-library', imageRole: 'main' },
    ];
    rows = Array.from(groups.values()).map((p, ri) => ({
      id: `r${ri}`,
      cells: [p.name, p.sku, ...Array.from({ length: maxDepth }, (_, i) => p.cats[i] || ''), ''],
    }));
    csv = generateCSV(headers, rows);
    productData = extractProductData(headers, rows);
  }

  // --- tagga bilder (roll ur mapp/namn, SKU/kategori ur produktdata) -------
  const synthKeys = new Set(rows.map((r) => r.cells[1])); // SKU-kolumnen vid syntes
  const taggedImages = catImages.map((img) => {
    const tags = analyzeImage(img.name, (img.path || []).join('/'), productData);
    // Kategori-fallback: om ingen kategori matchades, ta mappens leaf-segment.
    if (!tags.categories.length && img.cats.length) tags.categories = [img.cats[img.cats.length - 1]];
    // Vid syntes: säkra SKU-koppling — men BARA om nyckeln blev en riktig
    // produktrad (banner/logo förblir okopplade → hamnar i luckorna, ärligt).
    if (dataMode === 'synth' && !tags.skus.length) {
      const key = productKeyFromFilename(img.name);
      if (synthKeys.has(key)) tags.skus = [key];
    }
    return { name: img.name, path: img.path || [], dataUrl: img.dataUrl, tags };
  });

  const skus = collectSkus(headers, rows);

  // --- länkar + luckor -----------------------------------------------------
  const matched = taggedImages.filter((i) => i.tags.skus?.length).map((i) => i.name);
  const unmatched = taggedImages.filter((i) => !i.tags.skus?.length).map((i) => i.name);

  const gaps = [];
  if (unmatched.length) gaps.push({ kind: 'unmatched-image', refs: unmatched, hint: `${unmatched.length} bild(er) kunde inte kopplas till en produkt` });
  const hasPrice = headers.some((h) => h.type === 'price' || /pris|price/i.test(h.name || ''));
  if (!hasPrice) gaps.push({ kind: 'missing-price', refs: [], hint: 'Ingen priskolumn hittades — lägg till priser för en färdig katalog' });
  if (others.length) gaps.push({ kind: 'unparsed-file', refs: others.map((o) => o.name), hint: `${others.length} fil(er) kunde inte tolkas automatiskt (t.ex. PDF)` });
  if (sheetMerge?.skippedSheets?.length) gaps.push({ kind: 'unmerged-sheet', refs: sheetMerge.skippedSheets, hint: `${sheetMerge.skippedSheets.length} kalkylark hade andra kolumner och slogs inte ihop — granska separat` });

  // --- kategoriträd (för insyn) --------------------------------------------
  const categoryTree = buildCategoryTree(catImages.map((i) => i.cats));

  // --- unika mapp-paths att skapa ------------------------------------------
  const folderSet = new Map();
  for (const img of taggedImages) folderSet.set((img.path || []).join('/'), img.path || []);
  const folders = [...folderSet.values()];

  // Categories come from the folder tree (image sub-folders) OR a category
  // COLUMN in the product data. Count whichever applies so the summary never
  // says "Inga" when the table clearly has categories (the column case).
  const catColIdx = headers.findIndex((h) => /kategori|category/i.test(String(h?.name || '')));
  const colCats = catColIdx >= 0
    ? new Set(rows.map((r) => String(r.cells?.[catColIdx] ?? '').trim()).filter(Boolean))
    : new Set();
  const catValue = colCats.size ? `${colCats.size} st` : (maxDepth ? `${maxDepth} nivå(er)` : 'Inga');
  const catReason = colCats.size
    ? 'Ur kategori-kolumnen i produktdatan'
    : (maxDepth ? 'Härledda ur mappstrukturen' : 'Platt mapp — inga underkategorier');

  const decisions = [
    { key: 'source', label: 'Datakälla', value: dataMode === 'sheet' ? `Kalkylark (${sheetMerge.mergedFrom[0]})${sheetMerge.multi ? ` +${sheetMerge.mergedFrom.length - 1}` : ''}` : 'Syntetiserad ur bilderna', reason: dataMode === 'sheet' ? (sheetMerge.multi ? `Slog ihop ${sheetMerge.mergedFrom.length} kalkylark med samma kolumner` : (sheetMerge.from === 'excel' ? 'Läste produkttabellen ur Excel-filen' : 'Hittade ett kalkylark i mappen')) : 'Inget kalkylark — byggde produkter ur bildfilnamnen' },
    { key: 'products', label: 'Produkter', value: String(rows.length), reason: `${rows.length} produktrad(er)` },
    { key: 'images', label: 'Bilder', value: String(taggedImages.length), reason: `${matched.length} kopplade, ${unmatched.length} okopplade` },
    { key: 'categories', label: 'Kategorier', value: catValue, reason: catReason },
  ];

  // Fas 2: files we couldn't parse deterministically but CAN send to AI (PDFs
  // whose bytes we read). Base64 (no data: prefix) is what ingest-interpret wants.
  const interpretable = others
    .filter((o) => o.dataUrl && o.mediaType === 'application/pdf')
    .map((o) => ({ name: o.name, mediaType: o.mediaType, dataBase64: String(o.dataUrl).replace(/^data:[^,]*,/, '') }));

  return {
    dataMode, csv, headers, rows, categoryTree, folders,
    images: taggedImages, skus, links: { matched, unmatched }, gaps, decisions,
    interpretable,
    vibe: opts.vibe, brandProfile: opts.brandProfile,
  };
}

function buildCategoryTree(pathList) {
  const root = [];
  for (const segs of pathList) {
    let level = root;
    for (const seg of segs) {
      let node = level.find((n) => n.name === seg);
      if (!node) { node = { name: seg, children: [] }; level.push(node); }
      level = node.children;
    }
  }
  return root;
}

/**
 * applyIngestPlan(plan) — skriver planen till appens stores via publika actions.
 * Bildträd + bilder → useImageStore. Tabell + stilar → generateCatalog. SKU-
 * länkning som skyddsnät. Returnerar en IngestResult.
 *
 * Injicerbara deps (för test); default = de riktiga modulerna.
 */
export async function applyIngestPlan(plan, deps = {}) {
  if (!plan || plan.dataMode === 'empty') {
    return { imagesAdded: 0, foldersCreated: 0, table: null, gaps: plan?.gaps || [], decisions: plan?.decisions || [], links: plan?.links || { matched: [], unmatched: [] } };
  }
  const imageStore = deps.imageStore || (await import('../store/useImageStore')).default.getState();
  const generate = deps.generate || (await import('./generateCatalog')).generateCatalog;
  const prefs = deps.prefs || (await import('../store/useUiPrefsStore')).default.getState();

  // deps.skipImages = the images already live in the library (FolderView door) —
  // don't duplicate them; just synthesize the table + point the catalog at the
  // given deps.productFolderIds.
  const pathToId = new Map();
  let imagesAdded = 0;
  let foldersCreated = 0;

  if (!deps.skipImages) {
    // 1. Skapa mapp-kedjor och samla path → folderId.
    const ensureChain = (segs) => {
      let parentId = null;
      let acc = [];
      for (let i = 0; i < segs.length; i++) {
        acc = segs.slice(0, i + 1);
        const key = acc.join('/');
        if (!pathToId.has(key)) {
          // Toppmappen taggas som produktmapp så den syns i asset-panelerna.
          const opts = i === 0 ? { types: ['product'] } : {};
          pathToId.set(key, imageStore.addFolder(parentId, segs[i], opts));
        }
        parentId = pathToId.get(key);
      }
      return parentId;
    };
    for (const segs of plan.folders) { if (segs.length) { ensureChain(segs); } }
    foldersCreated = pathToId.size;

    // 2. Lägg bilderna i rätt mapp (grupperat per folderId).
    const byFolder = new Map();
    for (const img of plan.images) {
      const key = (img.path || []).join('/');
      const folderId = pathToId.get(key) || ensureChain(img.path || ['Images']);
      if (!byFolder.has(folderId)) byFolder.set(folderId, []);
      byFolder.get(folderId).push({ name: img.name, src: img.dataUrl, tags: img.tags });
    }
    for (const [folderId, imgs] of byFolder) { imageStore.addImages(folderId, imgs); imagesAdded += imgs.length; }
  }

  // 2b. Peka katalogens produktbild-källa på de ingesterade toppmapparna (eller
  // den angivna mappen vid skipImages), så bilderna dyker upp i katalogen direkt
  // — oavsett dörr och oavsett tidigare val (auto-detect körs bara på null).
  if (prefs && typeof prefs.setPref === 'function') {
    const topIds = deps.productFolderIds?.length
      ? deps.productFolderIds
      : [...new Set(plan.folders.map((segs) => pathToId.get((segs[0] ?? ''))).filter(Boolean))];
    if (topIds.length) prefs.setPref('catalogProductImageType', topIds);
  }

  // 3. Tabell + mall-stilar via generatorn (EN väg in).
  const gen = generate({ csv: plan.csv, vibe: plan.vibe, brandProfile: plan.brandProfile });

  // 4. SKU-länkning som skyddsnät (idempotent — hoppar redan taggade).
  if (plan.skus?.length && typeof imageStore.autoLinkImagesBySku === 'function') {
    imageStore.autoLinkImagesBySku(plan.skus);
  }

  return {
    imagesAdded,
    foldersCreated,
    table: { headers: plan.headers, rows: plan.rows, synthesized: plan.dataMode === 'synth' },
    decisions: [...plan.decisions, ...(gen?.decisions || [])],
    gaps: plan.gaps,
    links: plan.links,
  };
}

/**
 * ingestFolder(manifest, opts) — bekvämlighet: plan + apply.
 */
export async function ingestFolder(manifest, opts = {}) {
  const plan = buildIngestPlan(manifest, opts);
  const result = await applyIngestPlan(plan, opts.deps);
  return { plan, result };
}

// === Läsare: OS-mapp → manifest ==========================================
// Två ingångar, samma manifest: drag-drop (webkitGetAsEntry) och
// <input webkitdirectory> (File.webkitRelativePath).

function readFileAsText(file) {
  return new Promise((res) => { const r = new FileReader(); r.onload = (e) => res(e.target.result); r.onerror = () => res(''); r.readAsText(file); });
}
function readFileAsDataURL(file) {
  return new Promise((res) => { const r = new FileReader(); r.onload = (e) => res(e.target.result); r.onerror = () => res(''); r.readAsDataURL(file); });
}

const PDF_EXT = /\.pdf$/i;
const MAX_PDF_BYTES = 15 * 1024 * 1024; // keep interpret payloads sane
function isPdfFile(name, type) { return type === 'application/pdf' || PDF_EXT.test(name || ''); }

// A real Excel file is a container: .xlsx/.xlsm/.xlsb are ZIP (magic "PK"),
// legacy .xls is an OLE2 compound file. SheetJS is happy to fall back to reading
// unknown bytes as raw text — which would turn a mislabeled/corrupt file into
// garbage product rows. Reject anything that isn't a genuine spreadsheet
// container so it lands honestly in the gaps instead.
function isRealSpreadsheetContainer(bytes) {
  if (!bytes || bytes.length < 8) return false;
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK" — xlsx/xlsm/xlsb
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0; // .xls
  return zip || ole;
}

// Excel → CSV, entirely in the browser (0 credits, offline). SheetJS is loaded
// lazily so it never weighs down the initial bundle — only pulled in when an
// actual .xlsx/.xls lands in the folder. Returns '' on any failure so the
// caller routes it to gaps.
//
// A workbook is often ONE dataset split across tabs (e.g. "Candles" + "Scents",
// same columns). We convert every non-empty sheet, take the tab with the most
// rows as the base, and append the rows of every OTHER tab that shares the same
// header signature — so the whole assortment comes in, not just the biggest tab.
// Tabs with a different signature (a "Notes" sheet) are dropped rather than
// force-fitted into mismatched columns. Header-signature comparison is done on
// raw first lines; rows are concatenated verbatim so quoted fields stay intact.
function excelHeaderSig(headerLine) {
  return headerLine.split(',').map((c) => c.trim().toLowerCase()).join('|');
}
export async function readExcelAsCsv(file) {
  try {
    const buf = await file.arrayBuffer();
    if (!isRealSpreadsheetContainer(new Uint8Array(buf))) return '';
    const XLSX = await import('xlsx');
    const wb = XLSX.read(buf, { type: 'array' });
    const sheets = [];
    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      if (!ws || !ws['!ref']) continue;
      const csv = XLSX.utils.sheet_to_csv(ws);
      const lines = csv.split('\n').filter((l) => l.trim() !== '');
      if (lines.length < 2) continue; // header-only / empty tab → nothing to import
      sheets.push({ lines, sig: excelHeaderSig(lines[0]), dataRows: lines.length - 1 });
    }
    if (!sheets.length) return '';
    sheets.sort((a, b) => b.dataRows - a.dataRows); // base = the tab with most rows
    const base = sheets[0];
    const out = [...base.lines];
    for (const s of sheets.slice(1)) {
      if (s.sig && s.sig === base.sig) out.push(...s.lines.slice(1)); // same schema → append rows only
    }
    return out.join('\n');
  } catch { return ''; }
}

async function classify(file, pathSegs, manifest) {
  const name = file.name;
  if (isImageFile(name, file.type)) {
    // Samma läsare som varje annan uppladdning: nedskalad, över taket nekad
    // (och nämnd i en notis i stället för att tyst försvinna).
    const dataUrl = await readOneImage(file);
    if (dataUrl) manifest.images.push({ name, path: pathSegs, dataUrl });
  } else if (isExcelFile(name, file.type)) {
    const csv = await readExcelAsCsv(file);
    if (csv && csv.trim()) manifest.sheets.push({ name, path: pathSegs, text: csv, from: 'excel' });
    else manifest.others.push({ name, path: pathSegs }); // unreadable Excel → gap, not a silent drop
  } else if (isCsvFile(name, file.type)) {
    manifest.sheets.push({ name, path: pathSegs, text: await readFileAsText(file) });
  } else if (isTextFile(name, file.type)) {
    const text = await readFileAsText(file);
    if (looksTabular(text)) manifest.sheets.push({ name, path: pathSegs, text });
    else manifest.others.push({ name, path: pathSegs }); // prose .txt → gap, never phantom rows
  } else if (isPdfFile(name, file.type) && (file.size || 0) <= MAX_PDF_BYTES) {
    // Read PDFs so Fas 2 (AI interpretation) has the bytes — but they still
    // count as "unparsed" for the deterministic plan (a gap until interpreted).
    manifest.others.push({ name, path: pathSegs, mediaType: 'application/pdf', dataUrl: await readFileAsDataURL(file) });
  } else {
    manifest.others.push({ name, path: pathSegs });
  }
}

// Drag-drop: DataTransferItemList → manifest.
export async function readDroppedItems(items) {
  const manifest = { images: [], sheets: [], others: [] };
  const entries = [];
  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry) entries.push(entry);
  }
  const getFile = (fe) => new Promise((res) => fe.file(res, () => res(null)));
  const readDir = (dirEntry) => new Promise((resolve) => {
    const reader = dirEntry.createReader(); const all = [];
    const batch = () => reader.readEntries((es) => { if (!es.length) resolve(all); else { all.push(...es); batch(); } }, () => resolve(all));
    batch();
  });
  const walk = async (entry, pathSegs) => {
    if (entry.isFile) {
      const file = await getFile(entry);
      if (file) await classify(file, pathSegs, manifest);
    } else if (entry.isDirectory) {
      const children = await readDir(entry);
      for (const child of children) await walk(child, [...pathSegs, entry.name]);
    }
  };
  for (const entry of entries) await walk(entry, []);
  return manifest;
}

// <input type=file webkitdirectory>: FileList → manifest.
export async function readDirectoryFileList(fileList) {
  const manifest = { images: [], sheets: [], others: [] };
  for (const file of Array.from(fileList)) {
    const rel = file.webkitRelativePath || file.name;
    const segs = rel.split('/').slice(0, -1); // mappväg utan filnamnet
    await classify(file, segs, manifest);
  }
  return manifest;
}
