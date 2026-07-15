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
import { analyzeImage, extractProductData } from '../utils/imageAnalyzer';
import { collectSkus } from '../lib/autoLinkImages';

// --- filklassning ---------------------------------------------------------
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif|bmp|svg|heic|heif)$/i;
const SHEET_EXT = /\.(csv|tsv|txt)$/i;

function isImageFile(name, type) {
  return (type && type.startsWith('image/')) || IMAGE_EXT.test(name || '');
}
function isSheetFile(name, type) {
  return SHEET_EXT.test(name || '') || type === 'text/csv' || type === 'text/tab-separated-values';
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
  const sheet = sheets.slice().sort((a, b) => (b.text?.length || 0) - (a.text?.length || 0))[0];

  if (sheet && sheet.text && sheet.text.trim()) {
    // Kalkylark finns → det är auktoritativt (samma smart-parse som CSV-dörren).
    dataMode = 'sheet';
    csv = sheet.text;
    ({ headers, rows } = parseCSV(csv));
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

  // --- kategoriträd (för insyn) --------------------------------------------
  const categoryTree = buildCategoryTree(catImages.map((i) => i.cats));

  // --- unika mapp-paths att skapa ------------------------------------------
  const folderSet = new Map();
  for (const img of taggedImages) folderSet.set((img.path || []).join('/'), img.path || []);
  const folders = [...folderSet.values()];

  const decisions = [
    { key: 'source', label: 'Datakälla', value: dataMode === 'sheet' ? `Kalkylark (${sheet.name})` : 'Syntetiserad ur bilderna', reason: dataMode === 'sheet' ? 'Hittade ett kalkylark i mappen' : 'Inget kalkylark — byggde produkter ur bildfilnamnen' },
    { key: 'products', label: 'Produkter', value: String(rows.length), reason: `${rows.length} produktrad(er)` },
    { key: 'images', label: 'Bilder', value: String(taggedImages.length), reason: `${matched.length} kopplade, ${unmatched.length} okopplade` },
    { key: 'categories', label: 'Kategorier', value: maxDepth ? `${maxDepth} nivå(er)` : 'Inga', reason: maxDepth ? 'Härledda ur mappstrukturen' : 'Platt mapp — inga underkategorier' },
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

async function classify(file, pathSegs, manifest) {
  const name = file.name;
  if (isImageFile(name, file.type)) {
    manifest.images.push({ name, path: pathSegs, dataUrl: await readFileAsDataURL(file) });
  } else if (isSheetFile(name, file.type)) {
    manifest.sheets.push({ name, path: pathSegs, text: await readFileAsText(file) });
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
