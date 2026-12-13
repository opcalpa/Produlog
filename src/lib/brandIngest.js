/* brandIngest — the router behind "drop → detect → confirm → apply".
   classifyDrop.js decides WHAT a drop is; this module DOES the chosen intent by
   calling ONLY existing public store actions + existing edge functions. No new
   data model, no parallel renderer (guardrail 1). Shared by the global drop
   overlay AND Kaisa so both behave identically.

   Intent tokens → what they do:
     replaceTable  → parse/interpret → useTableStore.importData
     addColumns    → parse/interpret → useTableStore.mergeColumns (join by SKU/name)
     applyDesign   → analyze-design (image) → setDocumentStyle + brand palette
     addToLibrary  → useImageStore.addFolder + addImages
     captureUrl    → /api/capture-site (screenshot + DOM styles) → applyDesign
     ingestProducts→ ingest-store/ingest-feed (importProductsFromUrl) → importData
     ingestBoth    → PDF: data + look. URL: products + look, fetched in parallel.
*/

import { supabase } from './supabase';
import { readImageFiles } from './imageUpload';
import { parseCSV } from '../utils/csv';
import { inferColumnTypes } from '../utils/inferColumnTypes';
import { mergeHeaderTypes } from '../agent/buildCatalogPlan';
import { readExcelAsCsv } from '../agent/ingestFolder';
import { interpretDocument, productsToTable } from './interpretDocument';
import { specToDocumentStyles } from './vibeRefine';
import { filterBySources, makeSource } from './brandSources';
import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import useImageStore from '../store/useImageStore';
import useUiPrefsStore from '../store/useUiPrefsStore';
import useWorkspaceStore from '../store/useWorkspaceStore';
import { importProductsFromUrl, brandFromTable, listingAsTable, FLOOR_REASONS, hostFromInput, suggestionsFromTypedHeaders } from './feedImport';
import { pickBrandName } from './brandNameGuess';
import { trackActivation, FUNNEL } from './activation';
import { captureIngestSnapshot } from './ingestSnapshot';
import { INGEST_MODES } from './ingestTarget';
import { mirrorCsvImagesToLibrary } from '../utils/mirrorCsvImages';
import { releasePreviousImport } from './afterImport';
import { FONT_LIST } from '../hooks/useGoogleFonts';
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { lookPatch, brandOf, brandLookAvailable } from './applyTemplate';
import { applyStartTemplate } from './startTemplate';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// ── helpers ──────────────────────────────────────────────────────────────
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

async function fileToBase64(file) {
  const dataUrl = await fileToDataUrl(file);
  return String(dataUrl).replace(/^data:[^;]+;base64,/, '');
}

// ── DESIGN capture (image OR pdf → spec) ─────────────────────────────────
// verify_jwt on → send the user's JWT. Accepts { imageBase64 } (screenshot /
// inspiration / remote image url) or { pdfBase64 } (a catalog PDF read natively
// by the model as document pages — no client rasterisation).
export async function analyzeDesignSource({ imageBase64, pdfBase64 } = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return { error: 'LOGIN_REQUIRED' };
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/analyze-design`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(pdfBase64 ? { pdfBase64 } : { imageBase64 }),
    });
  } catch { return { error: 'OFFLINE' }; }
  if (!res.ok) return { error: `analyze-design ${res.status}` };
  const data = await res.json().catch(() => ({}));
  if (data.error) return { error: data.error };
  try {
    const raw = String(data.content || '').replace(/```json\n?|\n?```/g, '').trim();
    return { spec: JSON.parse(raw) };
  } catch { return { error: 'PARSE' }; }
}

// Apply a captured design spec ADDITIVELY through existing public actions:
// catalog documentStyles (undoable), the Brand Kit palette, and register the
// captured fonts so they're pickable.
export function applyDesignSpec(spec, origin = {}) {
  if (!spec) return { applied: false };
  // Resolve the AI's own font choices to loadable ones (same gate the DOM path
  // uses, now on the VLM's picks too). An unloadable font like the VLM's
  // "Garamond" would silently render as Times; resolveDesignFont maps near-hits
  // (Garamond→EB Garamond) or returns null → we then drop the key so the current,
  // loadable font stays instead. This is why the shared funnel is the right seam:
  // every AI design path (image, PDF, URL) flows through here.
  const resolved = { ...spec };
  const h = resolveDesignFont(spec.headingFont);
  const b = resolveDesignFont(spec.bodyFont);
  if (h) resolved.headingFont = h; else delete resolved.headingFont;
  if (b) resolved.bodyFont = b; else delete resolved.bodyFont;

  const page = useCatalogPageStore.getState();
  const profile = useProfileStore.getState();

  // KÄLLBOKEN (kort `ingest-source-provenance`): ett fält användaren själv
  // rättat ägs av henne och får inte skrivas över av nästa import. Filtret
  // körs FÖRE något skrivs — annars vore låset en efterhandskonstruktion.
  const readValues = {
    paper: resolved.bgColor, text: resolved.textColor, heading: resolved.headingColor,
    accent: resolved.accentColor, headingFont: resolved.headingFont,
    bodyFont: resolved.bodyFont, logo: resolved.logo,
  };
  const { allowed, blocked } = filterBySources(readValues, profile.brandFieldSources);
  for (const field of blocked) {
    const key = { paper: 'bgColor', text: 'textColor', heading: 'headingColor', accent: 'accentColor', headingFont: 'headingFont', bodyFont: 'bodyFont', logo: 'logo' }[field];
    if (key) delete resolved[key];
  }

  // Capture the exact BEFORE-state so the ingest is fully reversible in ONE
  // action. A URL/PDF/image drop rewrites typography AND the palette across two
  // separate stores (catalog documentStyles + profile brandColors), and those
  // live on different undo tracks (the toolbar Undo reads the useUndoRedo hook,
  // not this lib call) — so the drop-overlay path had no working undo at all.
  // We snapshot both here and hand the caller a `restoreDesignSnapshot`-ready
  // object for an explicit "Undo style match" button. See [[brandIngest]].
  const undo = {
    documentStyles: JSON.parse(JSON.stringify(page.documentStyles || {})),
    brandColors: JSON.parse(JSON.stringify(profile.brandColors || [])),
    brandLogo: profile.brandLogo || '',
    headingFont: profile.headingFont || '',
    bodyFont: profile.bodyFont || '',
  };

  page.snapshot?.();
  const patch = specToDocumentStyles(resolved);
  if (patch) {
    // Strip undefined values (a dropped font must NOT overwrite the current one
    // with undefined → that would clear it to the Arial default).
    for (const k of Object.keys(patch)) if (patch[k] === undefined) delete patch[k];
    // 🔑 EN BLOCKERAD ACCENT LÄCKER GENOM ETT HÄRLETT FÄLT. specToDocumentStyles
    // skriver `borderColor: (accentColor || '#000000') + '44'` — utan accent blir
    // det en SVART ram, alltså skriver låset ändå över hennes val, bara i en
    // annan nyckel. Ägda fält måste städas ur allt de härleder, inte bara ur
    // sig själva.
    if (blocked.includes('accent')) delete patch.borderColor;
    page.setDocumentStyle(patch);
  }

  // `resolved`, inte `spec`: ett fält hon rättat själv är redan bortfiltrerat
  // ovan och ska inte smyga tillbaka via paletten. Men setBrandColors ERSÄTTER
  // hela paletten — så ett blockerat fält måste bäras vidare från den gamla,
  // annars försvinner hennes färg helt (mätt i browsern 2026-08-26: accenten
  // var respekterad men BORTA ur paletten. Att skydda ett värde och sedan tappa
  // det är värre än att skriva över det).
  const prevColors = profile.brandColors || [];
  // Var bor fältets NUVARANDE värde? I dokumentet, inte i paletten: paletten är
  // en fri lista där namnen kan vara vad som helst (demo-brandens palett har
  // andra namn än ingestens), medan documentStyles ÄR det som renderas. Mätt i
  // browsern: namnuppslaget missade och den skyddade accenten föll bort ändå.
  // Kartan är inversen av specToDocumentStyles.
  const before = undo.documentStyles || {};
  const RENDERED = {
    accent: before.headerBg || before.priceColor,
    heading: before.headerColor || before.nameColor,
    paper: before.catalogBgColor,
    text: before.cellColor || before.descColor,
  };
  const entry = (field, name, value) => {
    if (value) return { name, hex: value };
    if (!blocked.includes(field)) return null;
    const kept = prevColors.find((c) => c.name === name)?.hex || RENDERED[field];
    return kept ? { name, hex: kept } : null;
  };
  const colors = [
    entry('accent', 'Accent', resolved.accentColor),
    entry('heading', 'Heading', resolved.headingColor),
    entry('paper', 'Background', resolved.bgColor),
    entry('text', 'Text', resolved.textColor),
  ].filter(Boolean);
  if (colors.length) profile.setBrandColors(colors);

  // 🔑 EN LOGGA SKRIVS ALDRIG ÖVER. Samma regel som varumärkesnamnet:
  // förifyll en TOM ruta, rör aldrig en hon redan valt. Hon bad om "matcha den
  // här stilen", inte om att byta ut sin logotyp — och en tyst överskrivning
  // upptäcks kanske först i en utskickad PDF. Är rutan tom är loggan däremot
  // det mest igenkännbara vi kan ge henne gratis.
  let logoApplied = false;
  if (resolved.logo && !String(profile.brandLogo || '').trim()) { profile.setBrandLogo(resolved.logo); logoApplied = true; }
  // Only register fonts we can actually load — never leave an unloadable name in
  // the "Your fonts" picker for the user to re-pick into Times.
  [resolved.headingFont, resolved.bodyFont].filter(Boolean).forEach((name) => {
    try { profile.addCustomFont?.({ name, value: name }); } catch { /* best-effort */ }
  });
  // Kort profile-drawer-everywhere-and-polished: the fonts are the BRAND's too, not only this
  // catalog's. `resolved` already lost every field she set herself (filterBySources above).
  if (resolved.headingFont) profile.setField?.('headingFont', resolved.headingFont);
  if (resolved.bodyFont) profile.setField?.('bodyFont', resolved.bodyFont);
  // Vad vi FAKTISKT läste av, i den form panelen visar den. Tolkningen har
  // hittills bara funnits som en effekt (färger bytte, typsnitt bytte) och
  // aldrig som något användaren kan granska — en fel accent (en CTA-knapp i
  // stället för varumärkets färg) upptäcktes först på omslaget. `dropped` är
  // lika viktig som värdena: ett typsnitt sajten bar men vi inte kan ladda ska
  // synas som "kunde inte användas", inte tigas ihjäl. Se
  // `ingest-interpretation-panel`.
  //
  // Skriv in källan och peka de fält den faktiskt gav på den. Fälten hon äger
  // står inte i `allowed` → källan gör inte anspråk på dem.
  const gave = Object.keys(allowed).filter((f) => (f !== 'logo' || logoApplied));
  if (gave.length) {
    profile.recordBrandSource?.(
      makeSource({ kind: origin.kind || 'url', ref: origin.ref || '', at: Date.now() }),
      gave,
    );
  }

  const read = {
    paper: resolved.bgColor || null,
    text: resolved.textColor || null,
    heading: resolved.headingColor || null,
    accent: resolved.accentColor || null,
    headingFont: resolved.headingFont || null,
    bodyFont: resolved.bodyFont || null,
    logo: resolved.logo || null,
    logoApplied,
    // Fält användaren äger — lästes av, men vi rörde dem inte. Panelen ska
    // kunna säga "din accent behölls", inte tiga om att vi såg en annan.
    kept: blocked,
    dropped: {
      // Fanns i avläsningen men föll på laddbarhets-grinden ovan.
      headingFont: !!spec.headingFont && !resolved.headingFont,
      bodyFont: !!spec.bodyFont && !resolved.bodyFont,
      // Loggan hittades men rutan var redan tagen — vi rör aldrig en vald logga.
      logo: !!spec.logo && !logoApplied,
    },
  };
  return { applied: true, description: spec.description || '', fonts: [resolved.headingFont, resolved.bodyFont].filter(Boolean), logoApplied, undo, read };
}

// Reverse an applyDesignSpec() in one gesture: put the captured documentStyles
// and brandColors back. setDocumentStyle merges, but `before` is the COMPLETE
// pre-ingest documentStyles object (fixed shape from defaultDocumentStyles), so
// merging it wholesale overwrites every value the ingest touched back to what it
// was. Registered fonts are left in the picker (additive, harmless). Returns
// true when there was something to restore.
export function restoreDesignSnapshot(undo) {
  if (!undo) return false;
  try {
    if (undo.documentStyles) useCatalogPageStore.getState().setDocumentStyle(undo.documentStyles);
    if (undo.brandColors) useProfileStore.getState().setBrandColors(undo.brandColors);
    // Loggan sätts bara i en tom ruta, så `brandLogo: ''` betyder "hon hade
    // ingen" — och då ska Ångra ta bort den vi la dit. `undefined` (en äldre
    // ögonblicksbild utan fältet) lämnar den däremot orörd.
    if (undo.brandLogo !== undefined) useProfileStore.getState().setBrandLogo(undo.brandLogo);
    if (undo.headingFont !== undefined) useProfileStore.getState().setField?.('headingFont', undo.headingFont);
    if (undo.bodyFont !== undefined) useProfileStore.getState().setField?.('bodyFont', undo.bodyFont);
    return true;
  } catch {
    return false;
  }
}

// ── DATA capture (sheet/pdf → {headers, rows}) ───────────────────────────
export async function fileToTable(file) {
  try {
    let csvText;
    if (/\.(xlsx|xls|numbers|ods)$/i.test(file.name) || /sheet|excel/i.test(file.type)) {
      csvText = await readExcelAsCsv(file);
    } else {
      csvText = await file.text();
    }
    const { headers, rows } = parseCSV(csvText || '');
    if (!headers?.length || !rows?.length) return { error: 'EMPTY' };
    const types = inferColumnTypes(headers, rows);
    return { headers: mergeHeaderTypes(headers, types), rows };
  } catch (e) {
    return { error: String(e?.message || e) };
  }
}

// A PDF's DESIGN — the same file, read as document pages by the vision model.
export async function pdfToDesign(file) {
  const pdfBase64 = await fileToBase64(file);
  return analyzeDesignSource({ pdfBase64 });
}

// A PDF is read natively by the interpret edge fn (login-gated, cost-capped).
export async function pdfToTable(file) {
  const dataBase64 = await fileToBase64(file);
  const { result, userError, error } = await interpretDocument({
    fileName: file.name, mediaType: file.type || 'application/pdf', dataBase64,
  });
  if (error) return { error };
  if (userError) return { userError };
  if (!result?.products?.length) return { error: 'NO_PRODUCTS' };
  return productsToTable(result.products);
}

// ── IMAGE capture (files → library) ──────────────────────────────────────
export async function addFilesToLibrary(files, folderName = 'Ingested') {
  const store = useImageStore.getState();
  const folderId = store.addFolder(null, folderName, {});
  const imagesData = (await readImageFiles(files)).map(({ file, dataUrl }) => ({ name: file.name, src: dataUrl }));
  store.addImages(folderId, imagesData);
  return { count: imagesData.length };
}

// ── URL capture (website → design) ───────────────────────────────────────
// The DOM's computed font-family often resolves to a generic CSS keyword or a
// system-font-stack token (a huge share of sites ship `system-ui`/`-apple-system`
// /`sans-serif`). Those are NOT nameable, loadable typefaces — letting them
// "win" over the VLM's aesthetic pick downgrades a premium catalog to the OS
// font and litters the font picker with junk entries. Return null for those so
// ground-truth only overrides when it's a real named face. Also title-case
// fully-lowercase names (Tailwind ships `inter`) so they match the "Inter"
// catalog entry instead of creating a mismatched duplicate.
const GENERIC_FONTS = new Set([
  'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded',
  '-apple-system', 'apple-system', 'blinkmacsystemfont',
  'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'math', 'emoji',
  'inherit', 'initial', 'unset', 'revert', 'revert-layer', 'none', 'normal',
]);
// The fonts Produlog can actually LOAD (web-safe + the bundled Google set). A
// DOM font not in here would render as the browser default (Times) if applied,
// so it must NOT win over the VLM's pick — same gate as the generics below.
const LOADABLE_FONTS = new Set(FONT_LIST.flatMap((f) => [f.name, f.value]).map((n) => String(n).toLowerCase()));
function cleanCapturedFont(name) {
  const raw = String(name || '').trim();
  if (!raw) return null;
  const low = raw.toLowerCase();
  if (GENERIC_FONTS.has(low)) return null;
  // Title-case fully-lowercase names (Tailwind ships `inter`) so they match the
  // catalog's `Inter` entry.
  const normalized = (raw === low && /^[a-z][a-z0-9 -]*$/.test(raw))
    ? raw.replace(/\b[a-z]/g, (c) => c.toUpperCase())
    : raw;
  // Ground-truth only wins when it's a font we can render. A site's proprietary
  // webfont (e.g. `byredoSans`) is real but unloadable here → drop it so the
  // VLM's tasteful, loadable pick survives instead of falling back to Times.
  if (!LOADABLE_FONTS.has(normalized.toLowerCase())) return null;
  return normalized;
}

// An ACCENT color read straight from the DOM is usually the brand's — except two
// traps that show up constantly: (1) the browser's default unstyled-link blue
// (#0000EE / #0000FF and near), which is a link color, not a brand color; and
// (2) (near-)white, which is invisible as an accent on a light catalog. Return
// null for those so the VLM's tasteful pick wins instead. Non-hex values (rgb(),
// named) are left untouched — we can't judge them. Accent ONLY: a white bg or a
// blue heading can be perfectly legitimate.
function cleanCapturedAccent(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim().toLowerCase();
  const m3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(h);
  if (m3) h = `#${m3[1]}${m3[1]}${m3[2]}${m3[2]}${m3[3]}${m3[3]}`;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(h);
  if (!m) return hex;
  const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
  if (r < 60 && g < 60 && b > 170) return null;   // unstyled-link blue
  if (r >= 240 && g >= 240 && b >= 240) return null; // (near-)white
  return hex;
}

// Common premium/system fonts a VLM (or a site) may name that aren't in
// FONT_LIST, mapped to the nearest font Produlog CAN load — so the AI's own
// choice degrades to a beautiful loadable face instead of silently becoming
// Times. Targets are all verified present in FONT_LIST.
const FONT_ALIASES = {
  'garamond': 'EB Garamond',
  'adobe garamond': 'EB Garamond',
  'cormorant': 'Cormorant Garamond',
  'baskerville': 'Libre Baskerville',
  'didot': 'Playfair Display',
  'bodoni': 'Playfair Display',
  'helvetica neue': 'Helvetica',
  'times': 'Times New Roman',
  'futura': 'Poppins',
  'avenir': 'Nunito Sans',
  'gill sans': 'Lato',
  'proxima nova': 'Montserrat',
};

// Resolve any font name (VLM/DOM/manual) to one Produlog reliably renders:
// the FONT_LIST name as-is when loadable, else a near-hit alias, else null.
// null means "don't apply" — the caller keeps the current, loadable font, so a
// premium catalog never silently drops to the browser default serif (Times).
export function resolveDesignFont(name) {
  const direct = cleanCapturedFont(name);
  if (direct) return direct;
  const alias = FONT_ALIASES[String(name || '').trim().toLowerCase()];
  return alias ? (cleanCapturedFont(alias) || null) : null;
}

// Calls the /api/capture-site CF function: it screenshots the page AND reads
// the live DOM's computed fonts/colors (ground-truth). We overlay that truth
// onto the VLM's aesthetic read (hybrid), or fall back to DOM-only.
//
// `skipVlm` hoppar över den estetiska halvan och returnerar DOM-sanningen rakt
// av. Finns för anropare som bara vill ha ETT fält som ändå bara DOM-vägen kan
// ge — loggan (se raden "Loggan finns bara i DOM-vägen" nedan). Att köra
// modellen då kostar pengar och sekunder för ett svar den inte påverkar, och
// det första någon vill ha av en logghämtning är att den går FORT.
export async function captureSiteDesign(url, { skipVlm = false, listing = false } = {}) {
  let res;
  try {
    res = await fetch('/api/capture-site', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // `listing` ber capture-site läsa produktkorten också (golvet); opt-in så
      // ingen annan anropare betalar för steget.
      body: JSON.stringify(listing ? { url, listing: true } : { url }),
    });
  } catch { return { error: 'OFFLINE' }; }
  // 503 = Cloudflares Browser Rendering är upptagen, inte "din sajt gick inte
  // att läsa". Servern skiljer på dem sedan 2026-08-26; klienten måste bära
  // den skillnaden vidare, annars läser handlaren kapacitetsbrist som ett
  // omdöme om sin egen butik och gör inte om försöket.
  if (res.status === 503) {
    const busy = await res.json().catch(() => ({}));
    return { error: busy.error || 'We are busy right now — try again in a moment.', busy: true };
  }
  if (!res.ok) return { error: `capture-site ${res.status}` };
  const data = await res.json().catch(() => ({}));
  if (data.error) return { error: data.error, busy: !!data.busy };
  const d = data.domStyles || {};
  // Listningen rider med i VARJE svar nedan, även när designen inte gick att
  // läsa: produkterna är golvets huvudnummer, stilen en bonus.
  const withListing = (out) => (data.listing ? { ...out, listing: data.listing } : out);
  // 🔑 RENDERBARHET OCH AVLÄSNING ÄR TVÅ OLIKA FRÅGOR. `cleanCapturedFont`
  // nedan kastar varje typsnitt vi inte kan RITA (goatlanes `minion-3-subhead`
  // är en riktig antikva men ingen laddbar familj hos oss) — helt rätt för
  // katalogens stilar, och förödande för formavläsningen: `presetForSite` fick
  // se `Inter` och läste sajten som sans. Namnet är bevis även när filen är
  // otillgänglig, så råvärdena rider med i `signals`, som ingen ritar med.
  const rawFonts = { headingFontRaw: d.headingFont || '', bodyFontRaw: d.bodyFont || '' };
  // Drop generic/system-stack fonts and normalize case before they overlay the
  // spec — most colors are usable, but the ACCENT has two DOM traps: the
  // browser's unstyled-link blue and (near-)white — both read as "captured
  // wrong" in a premium catalog. Null them so the VLM's aesthetic accent wins
  // (same "DOM truth isn't always usable" gate we apply to fonts).
  d.headingFont = cleanCapturedFont(d.headingFont);
  d.bodyFont = cleanCapturedFont(d.bodyFont);
  d.accentColor = cleanCapturedAccent(d.accentColor);
  let host = url; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep */ }

  if (data.screenshotBase64 && !skipVlm) {
    const vlm = await analyzeDesignSource({ imageBase64: data.screenshotBase64 });
    if (vlm.spec) {
      const s = { ...vlm.spec };
      if (d.headingFont) s.headingFont = d.headingFont;   // DOM ground-truth wins
      if (d.bodyFont) s.bodyFont = d.bodyFont;
      if (d.accentColor) s.accentColor = d.accentColor;
      if (d.bgColor) s.bgColor = d.bgColor;
      if (d.textColor) s.textColor = d.textColor;
      // Loggan finns bara i DOM-vägen — VLM:en ser den på skärmdumpen men kan
      // inte lämna ifrån sig en bild. Den rider därför med oavsett källa.
      if (d.logo) s.logo = d.logo;
      // Orsaken rider med ÄVEN när loggan uteblir: `logoFrom` bär sedan
      // 2026-09-04 utgången (`named:too-big:412kb`), och den är värdelös om den
      // stannar på servern där ingen kan läsa den.
      if (d.logoFrom) s.logoFrom = d.logoFrom;
      // Sajtens egna stora bilder (miljö/kampanj/lookbook) — samma skäl som
      // loggan: de finns bara i DOM-vägen, VLM:en kan se dem men inte lämna
      // ifrån sig en URL. `ur-site-images-never-harvested`.
      if (Array.isArray(d.images) && d.images.length) s.images = d.images;
      // Råa formsignaler (radie, skugga, bläckandel, bildandel, textmängd).
      // Samma klass som loggan och bilderna: proben MÄTER dem, `coverSignals`
      // kan väga dem — men de stannade på servern eftersom specen byggdes
      // fält för fält. Utan den här raden faller `presetForSite` alltid till
      // "osäker", och en URL-only-katalog får standardmallen oavsett butik.
      if (d.signals || rawFonts.headingFontRaw) s.signals = { ...(d.signals || {}), ...rawFonts };
      return withListing({ spec: s, source: 'hybrid' });
    }
    if (vlm.error === 'LOGIN_REQUIRED' && !(d.headingFont || d.bodyFont)) return withListing({ error: 'LOGIN_REQUIRED' });
  }
  if (d.headingFont || d.bodyFont || d.accentColor || d.logo) {
    return withListing({
      spec: {
        bgColor: d.bgColor || '#ffffff', textColor: d.textColor || '#1a1a1a',
        accentColor: d.accentColor || '#333333', headingColor: d.headingColor || d.textColor || '#1a1a1a',
        bodyFont: d.bodyFont || 'Inter', headingFont: d.headingFont || d.bodyFont || 'Inter',
        spacing: 'normal', description: `Captured from ${host}`,
        logo: d.logo || undefined,
        logoFrom: d.logoFrom || undefined,
        images: Array.isArray(d.images) && d.images.length ? d.images : undefined,
        // Se hybrid-grenen ovan — signalerna är formens råmaterial och måste
        // med i BÅDA grenarna; generate-vägen kör `skipVlm` och landar alltid här.
        signals: (d.signals || rawFonts.headingFontRaw) ? { ...(d.signals || {}), ...rawFonts } : undefined,
      },
      source: 'dom',
    });
  }
  return withListing({ error: 'NO_DESIGN' });
}

// 🔑 IDENTITETEN ÄR HENNES — utom i sandlådan.
//
// En gäst i /demo/catalog ärver demo-seedens identitet. Importerar hon
// Allbirds produkter står det fortfarande "Nordbrenn" över ett uppslag med
// sneakers — exakt cowork-fynd 2 (identitetsläckan), och det första hon ser.
// Gästsandlådan har ingen identitet värd att skydda, så butikens eget namn
// vinner där.
//
// En INLOGGAD användares varumärke rörs däremot ALDRIG. En tyst överskrivning
// av hennes namn är samma bugg som sample-starterns identitetsläcka var, och
// den kostar mer: hon upptäcker den kanske först i en utskickad PDF.
//
// Butikens eget namn (Shopify meta.json) vinner över en gissning ur raderna —
// handlaren som heter något annat än sina produkters `vendor` ska se SITT namn.
// Texten som BESKRIVER det gamla sortimentet är en del av samma läcka.
//
// Namnet byttes redan, men demo-seedens redaktionella copy stod kvar: efter en
// import av 24 träningsplagg löd omslaget fortfarande "LONG DAYS, SLOW CLOTH"
// och kollektionssidan påstod åtta linneplagg (Cowork, allvarligt). En rubrik
// som ljuger om produkterna under sig är värre än en tom rubrik.
//
// Medvetet SMALARE än `resetForGuest`: bara den copy som talar om sortimentet.
// Färger och logga rörs inte — de ägs av design-benet och av identitetsreglerna,
// och att nolla dem här hade kunnat radera det importen precis hämtat.
// Vi ersätter inte texten med en gissning; tomt är ärligt, påhittat är inte det.
const GUEST_COPY_ABOUT_PRODUCTS = ['seasonTitle', 'seasonSubtitle', 'seasonDescription', 'brandStory', 'tagline'];

function adoptShopIdentityForGuest(table) {
  if (!useWorkspaceStore.getState().isGuest) return '';
  const profile = useProfileStore.getState();
  const name = pickBrandName(table.shopName, brandFromTable(table.headers, table.rows));
  if (name) {
    GUEST_COPY_ABOUT_PRODUCTS.forEach((f) => { if (profile[f]) profile.setField(f, ''); });
    profile.setField('brandName', name);
  }
  return name;
}

// ── GOLVET, EN gång för alla dörrar (kort `ingest-brand-book-floor`) ──────
//
// Calle 2026-11-03: "samma förbättrade import för inloggade i verktyget också
// … viktigt att vi kör samma backend, eller åtminstone har paritet mellan alla
// versioner". Golvet byggdes först inne i gästens onboarding; här bor det en
// gång, och varje importdörr (gästens startsida, inloggad onboarding,
// tabellens "Importera från URL", Kaisa/klistra in) går igenom det.
//
// `door(url)` är vilken av feedImports dörrar som helst. Föll den för att
// butiken inte gick att LÄSA (inte för att den inte finns eller för att
// gästtaket slog i) öppnas butiken i en riktig webbläsare och produktkorten
// läses. Svaret har samma form som dörrens, plus `listing` (kvittot) och
// `floorDesign` (avläsningen, så anroparen kan ta logga och färger ur den i
// stället för att starta en andra webbläsare).
export async function importWithFloor(url, door, { source = 'unknown', onPhase, review = false } = {}) {
  const out = await door(url);
  if (!out?.error || out.needsSignup || !FLOOR_REASONS.has(out.reason)) return out;
  const cap = /^https?:\/\//i.test(String(url).trim()) ? String(url).trim() : `https://${String(url).trim()}`;
  try { onPhase?.('render'); } catch { /* UI-återkoppling får aldrig fälla importen */ }
  const design = await captureSiteDesign(cap, { skipVlm: true, listing: true }).catch(() => null);
  const floor = listingAsTable(design?.listing, cap);
  // Inga produkter, men avläsningen bär ändå logga, färger och butikens NAMN:
  // reserven (exempelkatalogen i hennes stil) använder den i stället för att
  // starta en andra webbläsare och gissa namnet ur adressen (2026-11-26).
  if (!floor) return design?.spec ? { ...out, floorDesign: design } : out;
  trackActivation(FUNNEL.GUEST_IMPORT_FLOOR, {
    source, host: floor.host || hostFromInput(cap), products: floor.rows.length, total: floor.total,
    from: floor.listing.from, chapter: floor.listing.chapter, images: floor.listing.images,
  });
  return {
    ...floor,
    ...(review ? { suggestions: suggestionsFromTypedHeaders(floor.headers) } : {}),
    floorDesign: design,
  };
}

/**
 * Minns att katalogen kom ur golvet, så kalkylarksuppmaningen i katalogen
 * (förmågan `fill-from-spreadsheet`) kan hålla kvittots löfte: "resten kommer
 * med ditt kalkylark". Anropas av varje dörr EFTER att raderna landat, i det
 * arbetsutrymme de landade i. En import som inte kom ur golvet nollar det.
 */
export function noteImportSource(table) {
  const l = table?.listing;
  try {
    useUiPrefsStore.getState().setPref('floorImport', l
      ? { count: l.count || (table.rows || []).length, total: l.total || 0, chapter: l.chapter || '', host: table.host || '' }
      : null);
  } catch { /* ett minne för ett tips får aldrig fälla en import */ }
}

const hostOfUrl = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url || ''); }
};

/** Butiks-/feed-adress → produkter i tabellen. Delad av ingestProducts och ingestBoth. */
async function pullProductsFromUrl(url, source = 'ingest', mode = INGEST_MODES.REPLACE) {
  const table = await importWithFloor(url, (u) => importProductsFromUrl(u, { source }), { source });
  if (table.needsSignup) return { needLogin: true };
  // Serverns fel är redan skrivna för en människa ("det där ser ut som en
  // webbsida, inte en feed") — visa dem ordagrant hellre än en kod.
  if (table.error) return { userError: table.error };

  // VART den landar är användarens val när hen redan har produkter
  // (`ingest-replace-add-new-for-members`). Förvalet uppströms är "Lägg till";
  // 'replace' är kvar som default HÄR, eftersom varje befintlig anropare
  // (onboarding, tom tabell, gäst med eget varumärke) menar just det.
  let appended = null;
  if (mode === INGEST_MODES.APPEND) {
    // Uppdaterar kända produkter (artikelnummer) i stället för att dubblera.
    appended = useTableStore.getState().appendRows(table.headers, table.rows);
  } else {
    // Ny butik ersätter: förra butikens orörda logga och omslag släpps först.
    releasePreviousImport(url);
    const fresh = (useTableStore.getState().rows || []).length === 0;
    useTableStore.getState().importData(table.headers, table.rows);
    if (fresh) applyStartTemplate();
  }
  // Samma spegling som CSV-, onboarding- och dialogvägen gör: bild-URL:erna
  // blir länkade poster i bildbiblioteket (ingen kopia, ingen lagring), taggade
  // med SKU så katalogen hittar dem. Saknades HÄR — den enda importvägen som
  // inte gjorde det, alltså exakt den Kaisa och paste använder.
  try { mirrorCsvImagesToLibrary(table.headers, table.rows); } catch { /* best-effort */ }
  adoptShopIdentityForGuest(table);
  noteImportSource(mode === INGEST_MODES.APPEND ? null : table);
  return {
    ok: true,
    // Golvets kvitto ("Vi läste kapitlet X: 12 av 60") för Kaisa och toasten.
    listing: table.listing || null,
    rows: table.rows.length,
    columns: table.headers.length,
    platform: table.platform,
    mode,
    appended: appended?.added ?? null,
    updated: appended?.updated ?? null,
    // `total` = vad butiken HAR, `rows` = vad vi tog. Utan skillnaden läser en
    // 24-raders katalog som att resten av sortimentet tappats bort.
    total: table.total,
    host: hostOfUrl(table.origin || url),
  };
}

/**
 * Ett lyckat resultat → { key, args } för kvittot. EN formulering, två ytor
 * (Kaisa-chatten och paste-overlayens toast) — de hade var sin kopia, och
 * kopiorna hann bli osanna:
 *
 * 🔑 "Importerade 24 produkter OCH matchade designen" skrevs så fort rader
 * fanns, ÄVEN när stil-benet föll. Mätt 2026-08-25 i /demo/catalog: allt
 * användaren fick var produkterna, men kvittot påstod att katalogen bytt
 * utseende — och undo-knappen saknades, för det fanns inget att ångra. Ett
 * kvitto som överdriver är värre än inget: nästa gång tror hon inte på det.
 * Därför läser formuleringen `designApplied`, inte radantalet.
 */
export function ingestReceipt(result) {
  const { kind, rows, columns, total, host, count, added, matched, designApplied, mode, appended, updated } = result;
  const partial = total > rows;
  // "Lägg till" uppdaterar kända produkter och lägger till nya: kvittot säger
  // båda talen, aldrig "importerade 24" när 21 av dem bara uppdaterades.
  if (mode === 'append' && appended != null && (kind === 'replaceTable' || kind === 'ingestProducts' || (kind === 'ingestBoth' && !designApplied))) {
    return { key: 'ingestDoneMerged', args: [appended || 0, updated || 0] };
  }
  switch (kind) {
    case 'replaceTable': return { key: 'ingestDoneReplace', args: [rows, columns] };
    case 'addColumns': return added ? { key: 'ingestDoneColumns', args: [added, matched] } : { key: 'ingestDoneColumnsNone', args: [] };
    case 'applyDesign': return { key: 'ingestDoneDesign', args: [] };
    case 'captureUrl': return { key: 'ingestDoneBrandFetch', args: [result.host || ''] };
    case 'addToLibrary': return { key: 'ingestDoneLibrary', args: [count] };
    case 'ingestProducts':
      return partial
        ? { key: 'ingestDoneProductsPartial', args: [rows, total, host] }
        : { key: 'ingestDoneProducts', args: [rows, host] };
    case 'ingestBoth': {
      if (!rows) return { key: 'ingestDoneDesign', args: [] };
      // Bara produkterna kom in → säg bara det. En PDF har ingen värd att
      // nämna, så där är rader·kolumner det ärliga kvittot.
      if (!designApplied) {
        if (!host) return { key: 'ingestDoneReplace', args: [rows, columns] };
        return partial
          ? { key: 'ingestDoneProductsPartial', args: [rows, total, host] }
          : { key: 'ingestDoneProducts', args: [rows, host] };
      }
      return partial
        ? { key: 'ingestDoneBothPartial', args: [rows, total] }
        : { key: 'ingestDoneBoth', args: [rows] };
    }
    default: return { key: '', args: [] };
  }
}

/**
 * Allt som ska hända INNAN en butiksinläsning skriver något, för varje dörr
 * (Kaisa/paste via runIngestIntent, och appens CSV-meny via
 * ImportFromUrlDialog). Fram till 2026-11-01 bodde det bara här inne, och
 * appens "Från butik" skrev rakt över Majas demo: inget eget varumärke, ingen
 * ångra, väljaren kvar på Maja (kort `tbl-in-app-store-import-own-brand`).
 * Två dörrar ska ge EN sanning. Returnerar det skapade varumärket eller null.
 */
export async function beginStoreIngest({ kind, url } = {}) {
  // 🔑 GÄSTEN FÅR ETT EGET VARUMÄRKE INNAN NÅGOT SKRIVS.
  //
  // Kortet `ingest-url-into-own-brand-not-over-demo`: den som klistrar in sin
  // butik på Majas demo vill se SIN butik, inte Maja med fel data — och
  // demot ska finnas kvar ett klick bort. Att flippa utrymmet HÄR, före
  // importData och applyDesignSpec, är det som gör demot orört: dess
  // basnycklar skrivs helt enkelt inte mer.
  //
  // Ordningen mot snapshotten spelar roll åt andra hållet än man tror:
  // snapshotten läser stores i MINNET, så den är identisk oavsett utrymme.
  // Men den ska VETA att ett varumärke skapades, för då är "ångra hela
  // inläsningen" inte en återställning av slices — det är att lämna det egna
  // varumärket och låta demot komma tillbaka av sig självt.
  let createdBrand = null;
  try {
    // Bara en inläsning som tar in PRODUKTER blir ett eget varumärke. En
    // hämtning av bara utseendet (`captureUrl`, Varumärke → Hämta från min
    // webbplats) lägger looken på katalogen hon står i: annars flyttades
    // Majas produkter in i "goatlane.com" utan sitt bildbibliotek, och alla
    // bilder blev bokstavsringar (Calle 2026-12-01).
    if (useWorkspaceStore.getState().isGuest && kind !== 'captureUrl') {
      const { startOwnStoreBrand } = await import('./guestBrands');
      createdBrand = startOwnStoreBrand(hostOfUrl(url));
    }
  } catch { /* eget varumärke är en förbättring, aldrig ett villkor för import */ }
  try {
    captureIngestSnapshot({
      kind, host: hostOfUrl(url),
      guestBrandId: createdBrand?.id || null,
      previousGuestBrandId: createdBrand?.previousId || null,
    });
  } catch { /* aldrig blockera en inläsning för en ångra-kopia */ }
  // 🔑 BUTIK → ANNAN BUTIK: börja rent (kort `adopt-one-brand-per-shop`).
  // Stores i minnet bär fortfarande förra butikens identitet, och
  // efter-import-dörrarna skriver medvetet aldrig över ett satt värde
  // (loggan, sidhuvudet, grupperingen). Utan nollställningen fick Galo
  // Goatlanes logga och "goatlane.com" i sidhuvudet. Samma nollställning som
  // demo-onboardingen gör; förra butiken ligger orörd under sitt eget prefix.
  // Ett nytt varumärke får ett EGET bildbibliotek. Det sparas numera (kort
  // `lib-store-images-survive-reload`), så det som ligger i minnet, demots
  // seed eller förra butikens bilder, hade annars följt med in. Pekarna mot
  // bildmappar och kolumnval nollas av samma skäl som i OnboardingWizard:
  // de pekar annars på förra varumärkets mappar och index.
  if (createdBrand) {
    try {
      useImageStore.setState({ folders: [], hydrated: true, guestMode: true });
      useUiPrefsStore.setState({ catalogProductImageType: null, catalogCategoryImageType: null, catalogSelectedColumns: null });
    } catch { /* ett ofullständigt byte får aldrig stoppa inläsningen */ }
  }
  // 🔑 OCKSÅ FRÅN DEMOT (Calle 2026-12-01). Villkoret var `previousId`, så
  // demo → första egna butik behöll demots sidor och profil: stikkan.com fick
  // Nordbrenns "AFTER DARK. Eight fixtures built…" och dess omslagsbild, och
  // Care of Carl stod ovanpå Majas produkter. Ett nytt varumärke börjar rent,
  // varifrån hon än kom; demot ligger kvar orört i sitt eget utrymme.
  if (createdBrand) {
    try {
      useProfileStore.getState().resetForGuest?.();
      useCatalogPageStore.getState().resetPagesForGuest?.();
      useCatalogPageStore.getState().loadCatalogState({ documentStyles: {}, overrides: {} });
    } catch { /* en ofullständig nollställning får aldrig stoppa inläsningen */ }
  }
  return createdBrand;
}

// Katalogen visar varumärket efter en hämtning. Med en mall: mallens form står
// kvar och bara axlarna Färger och Typsnitt slår om till varumärkets (samma
// `lookPatch` som växeln under Mall). Utan mall finns ingen form att tolka
// färgerna i, så den äldre stilvägen används som förut.
function applyBrandLookToCatalog(spec, host) {
  const page = useCatalogPageStore.getState();
  const cur = page.documentStyles || {};
  const template = CATALOG_TEMPLATES.find((x) => x.id === cur.templateId);
  if (!template) return applyDesignSpec(spec, { kind: 'url', ref: host });
  const profile = useProfileStore.getState();
  const brand = brandOf(profile);
  const avail = brandLookAvailable(profile);
  let next = { ...cur };
  let patch = {};
  if (avail.colours) { const p = lookPatch(template, { brand, current: next, axis: 'colours', on: true }); patch = { ...patch, ...p }; next = { ...next, ...p }; }
  if (avail.fonts) { const p = lookPatch(template, { brand, current: next, axis: 'fonts', on: true }); patch = { ...patch, ...p }; }
  if (Object.keys(patch).length) page.setDocumentStyle(patch);
  return { lookAxes: { colours: avail.colours, fonts: avail.fonts } };
}

// ── the intent runner ────────────────────────────────────────────────────
// runIngestIntent(token, cls, payload) → a result object the UI turns into a
// receipt/toast. `cls` is the classifyDrop result; payload = { file, files, url }.
// Result shapes: { ok, kind, ...counts } | { error } | { userError } | { needLogin }.
export async function runIngestIntent(token, cls, payload = {}) {
  const { file, files, url } = payload;
  // Which SURFACE the URL came from — the funnel dimension we could not see.
  // Callers pass it in the payload; 'ingest' is the honest default for a caller
  // that has not been taught yet, never a guess at a specific door.
  const source = payload.source || 'ingest';

  // 🔑 SNAPSHOTTEN TAS HÄR, INTE I VARJE BEN. En URL-inläsning upplevs som EN
  // handling men skriver i två (produkterna via importData, looken via
  // applyDesignSpec) — och för `ingestBoth` körs de parallellt. En snapshot före
  // switchen är därför det enda läget som säkert ligger FÖRE allt som skrivs,
  // och den gör hela inläsningen ångerbar i en gest i stället för att ge
  // användaren två halva ångra-knappar. Design-benets egen `undo` finns kvar
  // orörd: den är finkornig ("bara stilen") och används av samma toast.
  // Filsläpp (replaceTable/applyDesign) ligger utanför det här kortet — de har
  // samma hål och får ett eget kort hellre än ett halvgjort försök här.
  if (token === 'ingestProducts' || token === 'ingestBoth' || token === 'captureUrl') {
    await beginStoreIngest({ kind: token, url });
  }

  try {
    switch (token) {
      case 'replaceTable':
      case 'addColumns': {
        const table = cls.kind === 'pdf' ? await pdfToTable(file) : await fileToTable(file);
        if (table.error === 'LOGIN_REQUIRED') return { needLogin: true };
        if (table.userError) return { userError: table.userError };
        if (table.error) return { error: table.error };
        if (token === 'replaceTable') {
          // "Lägg till" i lägesvalet MÅSTE respekteras även för en släppt fil.
          // Före 2026-11-16 ignorerades `mode` här, så valet "Lägg till bland
          // mina produkter" ersatte tabellen ändå (kort
          // `tbl-reimport-shows-the-difference`). Lägg till = uppdatera kända
          // produkter, lägg till nya, rör aldrig hennes egna kolumner.
          if (payload?.mode === INGEST_MODES.APPEND) {
            const m = useTableStore.getState().mergeImport(table.headers, table.rows, null);
            return { ok: true, kind: 'replaceTable', nav: 'data', rows: table.rows.length, columns: table.headers.length, mode: INGEST_MODES.APPEND, appended: m.added, updated: m.updated };
          }
          const fresh = (useTableStore.getState().rows || []).length === 0;
          useTableStore.getState().importData(table.headers, table.rows);
          if (fresh) applyStartTemplate();
          return { ok: true, kind: 'replaceTable', nav: 'data', rows: table.rows.length, columns: table.headers.length };
        }
        const m = useTableStore.getState().mergeColumns(table.headers, table.rows);
        return { ok: true, kind: 'addColumns', nav: 'data', ...m };
      }
      case 'applyDesign': {
        // Image → analyze the screenshot; PDF → analyze its pages natively.
        let out;
        if (cls.kind === 'pdf') out = await pdfToDesign(file);
        else if (file && (file.type || '').startsWith('image/')) out = await analyzeDesignSource({ imageBase64: await fileToDataUrl(file) });
        else return { error: 'NOT_IMAGE' };
        if (out.error === 'LOGIN_REQUIRED') return { needLogin: true };
        if (out.error) return { error: out.error };
        const applied = applyDesignSpec(out.spec, { kind: cls.kind === 'pdf' ? 'pdf' : 'image', ref: file?.name || '' });
        return { ok: true, kind: 'applyDesign', ...applied };
      }
      case 'ingestProducts': {
        const out = await pullProductsFromUrl(url, source, payload.mode);
        if (!out.ok) return out;
        return { ...out, kind: 'ingestProducts', nav: 'data' };
      }
      case 'ingestBoth': {
        // En butiks-URL är samma "kan vara BÅDA" som en katalog-PDF: sidan bär
        // produkterna OCH looken. Det ÄR säljargumentet — en färdig mockup av
        // DIN butik i en gest.
        if (cls.kind === 'url') {
          // PARALLELLT. Två oberoende hämtningar där den ena (capture-site med
          // skärmdump + VLM) tar sekunder — sekventiellt hade dubblat väntan på
          // exakt det flöde som ska imponera.
          // Båda startar samtidigt, men produktbenet väntas in FÖRST: säger det
          // "logga in" (gästens försök slut) ska hon få veta det direkt, inte
          // efter att skärmdumpen tagit sina 30 s (Cowork-fynd 25 aug).
          const designP = captureSiteDesign(url).catch((e) => ({ error: String(e?.message || 'CAPTURE_FAILED') }));
          const products = await pullProductsFromUrl(url, source, payload.mode);
          if (products.needLogin) return { needLogin: true };
          const design = await designP;
          // 🔑 DE TVÅ BENEN HAR OLIKA GRINDAR. Produkthämtningen har en gästlana;
          // stilmatchningen är inloggningsgrindad (den kostar en modell). Att
          // låta stilens LOGIN_REQUIRED stoppa hela resultatet var en bugg jag
          // byggde in och mätte i prod 2026-08-25: tabellen HADE redan bytts ut
          // (omslaget sa Allbirds, 14 sidor) medan kvittot sa "Logga in" — alltså
          // en tyst dataändring med ett kvitto som påstod att inget hände. Bara
          // produktbenets grind är ett äkta stopp; då är ingenting skrivet.
          const designNeedsLogin = design.error === 'LOGIN_REQUIRED';
          if (products.needLogin) return { needLogin: true };

          // Partiellt OK, som i PDF-fallet: fick vi produkterna men inte looken
          // (eller tvärtom) är det ett resultat, inte ett fel. Att kasta bort
          // 24 hämtade produkter för att en skärmdump föll vore illa.
          let undo;
          let designApplied = false;
          let logoApplied = false;
          let read;
          if (!design.error && design.spec) { const a = applyDesignSpec(design.spec, { kind: 'url', ref: hostOfUrl(url) }); designApplied = true; undo = a.undo; logoApplied = !!a.logoApplied; read = a.read; }
          if (!products.ok && !designApplied) {
            if (designNeedsLogin) return { needLogin: true };
            return products.userError ? products : { error: design.error || 'NO_RESULT' };
          }
          return {
            ok: true, kind: 'ingestBoth', nav: 'data',
            rows: products.rows || 0, columns: products.columns || 0,
            platform: products.platform, total: products.total,
            host: products.host || hostOfUrl(url),
            mode: products.mode, appended: products.appended ?? null, updated: products.updated ?? null,
            // Stilen gick inte att hämta ÄN — kvittot ska erbjuda vägen dit i
            // stället för att tiga om halva det hon bad om.
            designApplied, designNeedsLogin: designNeedsLogin && !designApplied,
            logoApplied, source: design.source, undo, read,
          };
        }
        // Calle's PDF dream: pull in BOTH the product data AND the design feel
        // from one dropped catalog PDF. Both are login-gated (server key).
        const table = await pdfToTable(file);
        if (table.error === 'LOGIN_REQUIRED') return { needLogin: true };
        const design = await pdfToDesign(file);
        if (design.error === 'LOGIN_REQUIRED') return { needLogin: true };
        let rows = 0, columns = 0, designApplied = false, undo;
        if (!table.error && !table.userError) {
          useTableStore.getState().importData(table.headers, table.rows);
          rows = table.rows.length; columns = table.headers.length;
        }
        let logoApplied = false;
        let read;
        if (!design.error && design.spec) { const a = applyDesignSpec(design.spec, { kind: 'pdf', ref: file?.name || '' }); designApplied = true; undo = a.undo; logoApplied = !!a.logoApplied; read = a.read; }
        if (!rows && !designApplied) return { error: table.error || design.error || 'NO_RESULT' };
        return { ok: true, kind: 'ingestBoth', nav: 'data', rows, columns, designApplied, logoApplied, undo, read };
      }
      case 'addToLibrary': {
        const list = files?.length ? files : (file ? [file] : []);
        if (!list.length) return { error: 'NO_FILES' };
        const r = await addFilesToLibrary(list);
        return { ok: true, kind: 'addToLibrary', nav: 'images', ...r };
      }
      case 'captureUrl': {
        // 🔑 EN VÄG, INTE TVÅ (dom 2026-12-01, kort brand-fetch-look-vs-identity).
        // Samma avläsning som importen (`adoptSiteIdentity`): sajten → VARUMÄRKET
        // (logga, färger, typsnitt, berättelse, kontakt, omslagsbild), och
        // katalogen läser varumärket. Ingen AI-avläsning, alltså inget
        // inloggningskrav. `explicit`: hon bad om det, så en tidigare avläsning
        // får bytas, men aldrig det hon själv ändrat, och ett demos logga står kvar.
        const { adoptSiteIdentity } = await import('./afterImport');
        const table = useTableStore.getState();
        const got = await adoptSiteIdentity(url, { headers: table.headers, rows: table.rows, explicit: true });
        if (!got.spec) return { error: got.reason === 'busy' ? 'BUSY' : 'NO_DESIGN' };
        const applied = applyBrandLookToCatalog(got.spec, hostOfUrl(url));
        return {
          ok: true, kind: 'captureUrl', host: hostOfUrl(url), applied: true,
          logoApplied: !!got.logo, colors: !!got.colors, fonts: got.fonts || [],
          story: !!got.story, cover: !!got.cover, ...applied,
        };
      }
      default:
        return { error: 'UNKNOWN_INTENT' };
    }
  } catch (e) {
    return { error: String(e?.message || e) };
  }
}
