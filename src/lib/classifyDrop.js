/* classifyDrop — the "Aha, this looks like…" brain for brand ingest.
   Pure + dependency-free: given a dropped File or a pasted/dropped URL string,
   decide WHAT it is and WHICH intents to offer. The router (useBrandIngest)
   maps each intent token to an existing public store action — this module
   never touches stores, so it stays trivially testable.

   Intent tokens (stable contract with the router):
     'replaceTable'    — parse rows → replace the product table
     'addColumns'      — parse rows → merge as new column(s) onto the current table
     'applyDesign'     — reverse-engineer a look → apply to the catalog design
     'addToLibrary'    — put image(s) into the image library
     'captureUrl'      — screenshot + read a website's design → applyDesign
     'ingestProducts'  — fetch a shop's products (Shopify/Woo/JSON-LD) → replace table
     'ingestBoth'      — both of the above from ONE source (PDF or shop URL)
*/

const DATA_EXT = ['csv', 'tsv', 'xlsx', 'xls', 'numbers', 'ods'];
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'heic'];
const DESIGN_DOC_EXT = ['pdf'];

const DATA_MIME = [
  'text/csv', 'text/tab-separated-values',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.spreadsheet',
];

export function extOf(name = '') {
  const m = /\.([a-z0-9]+)$/i.exec(String(name).trim());
  return m ? m[1].toLowerCase() : '';
}

// A dropped/pasted string that is a single http(s) URL (a website to capture).
export function isUrlString(s) {
  if (typeof s !== 'string') return false;
  const t = s.trim();
  if (/\s/.test(t)) return false;
  try {
    const u = new URL(t);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// Common TLDs used to tell a bare domain (aesop.com) from an abbreviation that
// merely LOOKS like one (Swedish "t.ex", "bl.a", "m.m", or "3.5") — the latter
// are all valid URL hosts syntactically, so isUrlString('https://t.ex') is true.
// A typed/pasted brand link almost always ends in one of these; requiring it
// kills the false positives that would otherwise fire brand-ingest mid-sentence.
// dev/page/me/ai/online/site/info/biz/tech/ie/ee/cz/nz (2026-12-09): demobutiken
// maja-linen.pages.dev skrevs utan https:// och knappen förblev grå.
const COMMON_TLD = /\.(com|net|org|io|co|shop|store|design|studio|art|nu|app|dev|page|me|ai|online|site|info|biz|tech|xyz|se|ie|ee|cz|nz|no|dk|fi|is|de|fr|nl|uk|eu|us|ca|au|es|it|ch|be|at|pl|pt|jp|cn|in|br)(?:\/|$)/i;

// Turn free text into a usable http(s) URL, or null. Accepts a full URL as-is;
// promotes a bare domain (aesop.com, byredo.com/en) to https:// ONLY when it
// carries a known TLD. Whitespace anywhere → not a URL. Shared by the Kaisa
// send-guard and the global paste listener so both judge URLs identically.
export function urlFromText(text) {
  const t = (text || '').trim();
  if (!t || /\s/.test(t)) return null;
  if (isUrlString(t)) return t;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t) && COMMON_TLD.test(t)) {
    const candidate = 'https://' + t;
    if (isUrlString(candidate)) return candidate;
  }
  return null;
}

// Classify one File. Returns { kind, label, question, intents:[{token,label,primary?}], meta }.
export function classifyFile(file) {
  const name = file?.name || '';
  const ext = extOf(name);
  const type = (file?.type || '').toLowerCase();
  const isData = DATA_EXT.includes(ext) || DATA_MIME.includes(type);
  const isImage = IMAGE_EXT.includes(ext) || type.startsWith('image/');
  const isPdf = DESIGN_DOC_EXT.includes(ext) || type === 'application/pdf';

  if (isData) {
    return {
      kind: 'data',
      label: name || 'Spreadsheet',
      question: 'ingestQData',            // "Aha, this looks like your product data…"
      intents: [
        { token: 'replaceTable', primary: true },
        { token: 'addColumns' },
      ],
      meta: { ext, type },
    };
  }

  if (isPdf) {
    // A PDF can be BOTH: its products (data, via native-PDF interpret) AND its
    // look (design, via the vision model reading the pages). So lead with
    // "both", then either alone.
    return {
      kind: 'pdf',
      label: name || 'PDF',
      question: 'ingestQPdf',             // "Aha, a catalog PDF — pull in its data, its look, or both?"
      intents: [
        { token: 'ingestBoth', primary: true },
        { token: 'replaceTable' },
        { token: 'applyDesign' },
      ],
      meta: { ext, type },
    };
  }

  if (isImage) {
    return {
      kind: 'image',
      label: name || 'Image',
      question: 'ingestQImage',           // "Aha, an image — add to your library, or match its look?"
      intents: [
        { token: 'applyDesign', primary: true },
        { token: 'addToLibrary' },
      ],
      meta: { ext, type },
    };
  }

  return { kind: 'unknown', label: name || 'File', question: 'ingestQUnknown', intents: [], meta: { ext, type } };
}

// Classify a dropped/pasted URL string (a shop to pull products and/or look from).
//
// A shop URL is the same "can be BOTH" case as a catalog PDF: the page carries
// the products AND the look. It offered only the look until 2026-08-25, which
// meant the strongest thing we do — a finished mockup of YOUR shop in one
// gesture — was unreachable from the one place users actually paste a URL.
// Leading with 'ingestBoth' (as the PDF case already does) is the whole pitch.
export function classifyUrl(url) {
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep empty */ }
  return {
    kind: 'url',
    label: host || url,
    question: 'ingestQUrl',               // "Aha, your shop — products, look, or both?"
    intents: [
      { token: 'ingestBoth', primary: true },
      { token: 'ingestProducts' },
      { token: 'captureUrl' },
    ],
    meta: { url, host },
  };
}

// Split a DataTransfer's files into the buckets ingest cares about, so a
// multi-file drop can be routed as a group (e.g. many images → library).
export function bucketFiles(files) {
  const buckets = { data: [], pdf: [], image: [], unknown: [] };
  for (const f of files || []) buckets[classifyFile(f).kind].push(f);
  return buckets;
}

// Top-level: given a native drop (files + optional text), return the single
// most relevant classification to act on. Files win over a URL when both are
// present (a real file is a stronger signal than a dragged link).
export function classifyDrop({ files = [], text = '' } = {}) {
  const fileList = Array.from(files);
  if (fileList.length > 1) {
    const b = bucketFiles(fileList);
    // Homogeneous image drop → one "add to library / match look" decision.
    if (b.image.length === fileList.length) {
      return {
        kind: 'images',
        label: `${fileList.length} images`,
        question: 'ingestQImages',
        intents: [{ token: 'addToLibrary', primary: true }, { token: 'applyDesign' }],
        meta: { files: fileList },
      };
    }
    // Mixed multi-drop → act on the first data/pdf file, else the first file.
    const lead = b.data[0] || b.pdf[0] || fileList[0];
    return { ...classifyFile(lead), meta: { ...classifyFile(lead).meta, batch: fileList } };
  }
  if (fileList.length === 1) return classifyFile(fileList[0]);
  if (isUrlString(text)) return classifyUrl(text.trim());
  return { kind: 'empty', intents: [] };
}
