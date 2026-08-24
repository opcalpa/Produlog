// commandRules.js — deterministisk kommando-router för Assistenten (Fas 0).
//
// Kort: agent-chat-fas-0. SKYDDSRÄCKE 2: allt här är regelstyrt — 0 credits.
// Fri text går ALLTID capture-först hit; ger routern inga förslag faller
// SAMMA text vidare till hjälpläget (FAQ/show_me) i panelen — en enda ingång.
//
// routeCommand(text, context, lang) → proposals[] (kuvert). Ren funktion:
// inga store-imports, bara ren data (CATALOG_TEMPLATES + vibeRules).
//
// Kuvertet per förslag:
//   { id, action: { type, ... }, summary, confidence,
//     matchConfidence?, candidates?: [{ rowId, label }], reason? }
//
// Hårt vunna läxor (Renaida) inbakade:
//  - Artighetsform = instruktion ("kan du byta mall?" routas som imperativ).
//  - Ambiguitet (2+ produkter matchar) → ETT förslag med candidates, aldrig
//    unknown och aldrig ett självsäkert fel-val.
//  - Kurerade namn: det som blir objektnamn är en kort fras, inte transkript.
//  - Tydlig instruktion ger ALDRIG tom lista — hellre lågkonfidens/unknown
//    med reason.

import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { resolveVibe } from './vibeRules';
// Rena lib-moduler (inga store-importer — routern måste förbli ren).
// applyLayoutChoice är SAMMA väg LayoutModeToggle går, så Kaisas lägesbyte
// aldrig kan glida ifrån knappens.
import { normalizeLayout, applyLayoutChoice } from '../lib/layoutNormalize';
import { isCategoryRole, categoryColumnName, levelOfRole } from '../lib/categoryLevels';
import { solveItemsPerRow, MIN_ITEMS_PER_ROW, MAX_ITEMS_PER_ROW } from '../lib/productsPerPage';
import { NAME_PATTERNS, isPriceName, isPriceHeader, isCategoryHeader } from '../utils/cardColumns';

const norm = (v) => String(v ?? '').trim().toLowerCase();

// Pris-igenkänning delas nu med cardColumns (isPriceName/isPriceHeader) —
// samma union som inferens/rendering, så en priskolumn agenten INTE hittar
// (t.ex. "Belopp"/"Amount") aldrig kan tappa priset tyst.
// Delad namnkolumns-definition med katalogkorten (svenska synonymer som
// "Ben."/Benämning ingår) — agentens namnmodell får aldrig glida ifrån det
// användaren faktiskt SER på korten (cowork R3 fynd 1).
const FIELD_NAME_RE = NAME_PATTERNS;

// Artighets-/fyllnadsprefix som skalas bort innan mönstren körs. "kan du byta
// mall?" ska routas exakt som "byt mall".
const POLITE_PREFIX_RE = /^(?:hej[!,.\s]*|snälla\s+|please\s+|(?:kan|kunde|skulle|vill)\s+(?:du|ni)\s+(?:kunna\s+|vara snäll och\s+)?|(?:can|could|would|will)\s+you\s+(?:please\s+)?)/i;
const POLITE_SUFFIX_RE = /(?:\s*(?:tack|please|är du snäll))?\s*[?!.]*\s*$/i;

export function stripPoliteness(text) {
  let t = String(text || '').trim();
  // Prefixet kan vara staplat ("hej, kan du..."), skala tills inget mer går.
  for (let i = 0; i < 3; i += 1) {
    const next = t.replace(POLITE_PREFIX_RE, '');
    if (next === t) break;
    t = next.trim();
  }
  return t.replace(POLITE_SUFFIX_RE, '').trim();
}

// Äkta informationsfråga (hur/var/vad) → hjälpläget, inte en action.
// varför/why ingår: en förklaringsfråga är aldrig ett kommando — den ska nå
// LLM:en (som kan svara ärligt) i stället för regeltabellen (cowork R2 fynd 1).
const QUESTION_RE = /^(?:hur|varför|varfor|why|var\s+(?:hittar|finns|ligger)|vad\s+(?:är|betyder)|how|where|what\s+(?:is|does))\b/i;

// Bulk image-role intent (Kaisa batch-ops Tier B) — recognise "give ALL/MANY
// images a role" so Kaisa recommends the existing bulk tool instead of a weak
// per-product answer. Requires all three: a bulk signal + an image signal + a
// real ROLE signal (role word or assign verb — NOT a generic change verb, so
// "make all images bigger" doesn't false-trigger).
const BULK_RE = /\b(alla|all|flera|samtliga|varenda|varje|bulk|massa|multiple|every|each|dom|de)\b/i;
const IMG_RE = /\b(bild|bilder|bilderna|image|images|foto|photo|photos)\b/i;
// Trailing \w* so Swedish plural/definite forms match (produktbild→produktbilder,
// huvudbild→huvudbilderna, roll→rollen/roller, tagg→tagga/taggar).
const IMG_ROLE_VERB_RE = /\b(roll|role|produktbild|produktfoto|product|huvudbild|huvudprodukt|hero|packshot|lifestyle|miljöbild|gruppbild|group|banner|detalj|detail|tagg|tilldela|assign|main)\w*/i;

// Tier A: resolve a CONCRETE target image-role from the text so Kaisa can
// EXECUTE the bulk change (not just recommend the tool). Order = most specific
// first; the stored values are canonical roles from imageAnalyzer (main/detail/
// packshot/lifestyle/group/banner are IMAGE_ROLES keys; 'product' is a valid
// group-level role — the same value RoleSelect emits for "Produktbild"). If no
// specific role is named ("tilldela roll" alone), returns null → fall back to
// the Tier B recommendation (we must never guess the role).
const IMAGE_ROLE_LEXICON = [
  { role: 'main', re: /\b(huvudbild|huvudprodukt|hero|huvud|main)\w*/i },
  { role: 'packshot', re: /\bpackshot\w*/i },
  { role: 'lifestyle', re: /\b(lifestyle|miljöbild|miljobild|miljö|miljo)\w*/i },
  { role: 'group', re: /\b(gruppbild|group)\w*/i },
  { role: 'banner', re: /\bbanner\w*/i },
  { role: 'detail', re: /\b(detaljbild|detalj|detail|närbild|narbild|closeup)\w*/i },
  // Product last: "huvudprodukt" contains "produkt" — main must win above.
  { role: 'product', re: /\b(produktbild|produktfoto|product)\w*/i },
];
function resolveImageRole(t) {
  for (const { role, re } of IMAGE_ROLE_LEXICON) if (re.test(t)) return role;
  return null;
}
const ROLE_LABELS = {
  sv: { main: 'Huvudbild', packshot: 'Packshot', lifestyle: 'Miljöbild', group: 'Gruppbild', banner: 'Banner', detail: 'Detaljbild', product: 'Produktbild' },
  en: { main: 'Main image', packshot: 'Packshot', lifestyle: 'Lifestyle', group: 'Group photo', banner: 'Banner', detail: 'Detail', product: 'Product image' },
};
const roleLabel = (role, lang) => (ROLE_LABELS[lang] || ROLE_LABELS.sv)[role] || role;

// Hjälp-ämnen → tour-ankare (samma registry som FAQ:n). Nyckelorden speglar
// helperContent-frågorna så svaret och ringen alltid pekar på riktiga UI:t.
const HELP_TOPICS = [
  { target: 'csv-menu', keys: ['importera', 'import', 'csv', 'excel', 'kalkylark', 'spreadsheet', 'ladda upp produkter', 'upload products'] },
  { target: 'images', keys: ['bild', 'bilder', 'image', 'photo', 'foto'] },
  { target: 'section-template', keys: ['mall', 'template', 'utseende', 'look', 'stil', 'style'] },
  { target: 'section-brand', keys: ['varumärke', 'brand', 'logga', 'logo', 'färg', 'color', 'colour', 'typsnitt', 'font'] },
  { target: 'export', keys: ['export', 'pdf', 'länk', 'link', 'dela', 'share', 'skriv ut', 'print', 'ladda ner', 'download'] },
  { target: 'add-row', keys: ['lägg till', 'ändra', 'redigera', 'add', 'edit', 'produkt', 'product', 'rad', 'row'] },
];

// Stil-verb som gör att en svag vibe-träff ändå får föreslå mallbyte —
// "gör den mer lyxig" är en instruktion, ordet "lyx" ensamt i en mening om
// något annat är det inte.
const STYLE_VERB_RE = /(?:\bgör\b|\bmake\b|\bmer\b|\bmore\b|känsla|vibe|\bstil\b|\bstyle\b|\blook\b|\bfeel\b|vill ha|想)/i;

const L = {
  sv: {
    setTemplate: (name) => `Byter mall till ${name}`,
    adjustments: (labels) => `Justerar: ${labels.join(', ')}`,
    headingSize: (from, to) => `Rubrikstorlek ${from} → ${to} pt`,
    bodySize: (from, to) => `Textstorlek ${from} → ${to} pt`,
    perRow: (from, to) => `Produkter per rad ${from} → ${to}`,
    // "Cirka" är inte blygsamhet: pagineringen MÄTER den riktiga sidan, den
    // här siffran är räknad på ett jämnt rutnät. Lova aldrig exakt antal.
    perPage: (want, cols, rows) => `Cirka ${want} produkter per sida: ${cols} per rad, ${rows} rader`,
    layoutTable: 'Byter till tabell-layout',
    layoutVisual: 'Byter till bild-layout med kort',
    tighter: 'Drar ihop luften mellan korten',
    looser: 'Ger korten mer luft',
    densityMinimal: 'Skalar av korten till minimal täthet',
    densityNormal: 'Återställer normal korttäthet',
    visualWithPerRow: (n) => `Byter till bild-layout med ${n} produkter per rad`,
    categoryNameLocked: (col) => `"${col}" är en kategorikolumn — namnet följer kategorinivån och går inte att döpa fritt (kategoribilder och beskrivningar hänger på det). Vill du ha ett eget namn: ta bort kategorirollen på kolumnen först.`,
    alreadyTable: 'Katalogen är redan i tabell-layout.',
    alreadyVisual: 'Katalogen är redan i bild-layout med kort.',
    alreadyPerRow: (n) => `Katalogen visar redan ${n} produkter per rad.`,
    alreadyPerPage: (n, cols) => `Sidan rymmer redan ungefär ${n} produkter — ${cols} per rad.`,
    exportPdf: 'Öppnar exporten med PDF-nedladdning',
    exportShare: 'Öppnar exporten med delbar länk',
    group: (col) => `Grupperar katalogen per ${col}`,
    alreadyGrouped: (col) => `Katalogen är redan grupperad per ${col}`,
    renameColumn: (from, to) => `Byter namn på kolumnen ${from} → ${to}`,
    updateProduct: (field, product, value) => `Sätter ${field} på ${product} till ${value}`,
    addProduct: (name) => `Lägger till produkten "${name}"`,
    hideProduct: (name) => `Döljer ${name} från katalogen (datat finns kvar)`,
    whichProduct: 'Flera produkter matchar — välj vilken:',
    noProductMatch: (q) => `Hittade ingen produkt som matchar "${q}"`,
    noColumnMatch: (q) => `Hittade ingen kolumn som matchar "${q}"`,
    bulkImageRole: 'Ja! Snabbaste vägen att sätta samma roll på många bilder: gå till Bilder, öppna mappen, klicka Markera alla, välj rollen (t.ex. Produktbild) i listan och klicka Tilldela roll — så ändras alla markerade bilder på en gång.',
    bulkImageRoleExec: (n, role) => `Sätter alla ${n} bilder till "${role}" (kan ångras)`,
    rewriteIntent: (col) => `Skriver om "${col}" åt dig …`,
    fillIntent: (col) => `Fyller i tomma "${col}" åt dig …`,
    translateIntent: (col, langLabel) => `Översätter "${col}" till ${langLabel} …`,
    extractIntent: (col) => `Extraherar attribut ur "${col}" …`,
  },
  en: {
    setTemplate: (name) => `Switch template to ${name}`,
    adjustments: (labels) => `Adjust: ${labels.join(', ')}`,
    headingSize: (from, to) => `Heading size ${from} → ${to} pt`,
    bodySize: (from, to) => `Body text size ${from} → ${to} pt`,
    perRow: (from, to) => `Products per row ${from} → ${to}`,
    perPage: (want, cols, rows) => `About ${want} products per page: ${cols} per row, ${rows} rows`,
    layoutTable: 'Switch to table layout',
    layoutVisual: 'Switch to image layout with cards',
    tighter: 'Tighten the space between cards',
    looser: 'Give the cards more room',
    densityMinimal: 'Strip the cards back to minimal density',
    densityNormal: 'Back to normal card density',
    visualWithPerRow: (n) => `Switch to image layout with ${n} products per row`,
    categoryNameLocked: (col) => `"${col}" is a category column — its name follows the category level and can't be renamed freely (category images and descriptions are keyed on it). If you want a custom name, remove the category role from the column first.`,
    alreadyTable: 'The catalog is already in table layout.',
    alreadyVisual: 'The catalog is already in image layout with cards.',
    alreadyPerRow: (n) => `The catalog already shows ${n} products per row.`,
    alreadyPerPage: (n, cols) => `The page already fits about ${n} products — ${cols} per row.`,
    exportPdf: 'Open export with PDF download',
    exportShare: 'Open export with shareable link',
    group: (col) => `Group the catalog by ${col}`,
    alreadyGrouped: (col) => `The catalog is already grouped by ${col}`,
    renameColumn: (from, to) => `Rename column ${from} → ${to}`,
    updateProduct: (field, product, value) => `Set ${field} of ${product} to ${value}`,
    addProduct: (name) => `Add the product "${name}"`,
    hideProduct: (name) => `Hide ${name} from the catalog (data stays)`,
    whichProduct: 'Several products match — pick one:',
    noProductMatch: (q) => `No product matches "${q}"`,
    noColumnMatch: (q) => `No column matches "${q}"`,
    bulkImageRole: 'Yes! Fastest way to give many images the same role: go to Images, open the folder, click Select all, pick the role (e.g. Product image) from the list and click Assign role — that changes every selected image at once.',
    bulkImageRoleExec: (n, role) => `Set all ${n} images to "${role}" (undoable)`,
    rewriteIntent: (col) => `Rewriting "${col}" for you …`,
    fillIntent: (col) => `Filling in empty "${col}" for you …`,
    translateIntent: (col, langLabel) => `Translating "${col}" into ${langLabel} …`,
    extractIntent: (col) => `Extracting attributes from "${col}" …`,
  },
};

let _pid = 0;
const proposal = (action, summary, confidence, extra = {}) => ({
  id: `prop_${++_pid}`,
  action,
  summary,
  confidence,
  ...extra,
});

// — Objektupplösning —————————————————————————————————————————————

// Fuzzy produktmatch mot namnkolumnen. Exakt cellträff > cell innehåller
// frågan > frågan innehåller cellen. Returnerar [{ rowId, label, score }].
export function matchProducts(query, products) {
  const q = norm(query);
  if (!q) return [];
  const hits = [];
  for (const p of products) {
    const name = norm(p.name);
    if (!name) continue;
    let score = 0;
    if (name === q) score = 3;
    else if (name.includes(q)) score = 2;
    else if (q.includes(name)) score = 1.5;
    else {
      // Ordvis: alla frågeord ≥4 tecken måste finnas i namnet.
      const words = q.split(/\s+/).filter((w) => w.length >= 4);
      if (words.length && words.every((w) => name.includes(w))) score = 1;
    }
    if (score > 0) hits.push({ rowId: p.rowId, label: p.name, score });
  }
  hits.sort((a, b) => b.score - a.score);
  // Bara toppskiktet: släpp svagare träffar när en stark finns.
  const top = hits[0]?.score || 0;
  return hits.filter((h) => h.score >= Math.min(top, 2) || h.score === top);
}

// Kolumnmatch: exakta namn > alias (pris/price) > namn-innehåller.
// Svenska böjningar ("priset", "kategorierna") stammas och översätts via
// alias-tabellen så de träffar engelska kolumnnamn i datat — och tvärtom.
const COLUMN_ALIASES = {
  kategori: 'category', underkategori: 'subcategory', pris: 'price',
  namn: 'name', beskrivning: 'description', storlek: 'size',
  färg: 'color', farg: 'color', bild: 'image', doft: 'scent',
  ursprung: 'origin', ingredienser: 'ingredients',
};
function columnQueryVariants(q) {
  const v = new Set([q]);
  for (const suf of ['erna', 'orna', 'arna', 'en', 'et', 'er', 'or', 'ar', 'n', 't']) {
    if (q.length > suf.length + 2 && q.endsWith(suf)) v.add(q.slice(0, -suf.length));
  }
  for (const q2 of [...v]) if (COLUMN_ALIASES[q2]) v.add(COLUMN_ALIASES[q2]);
  return [...v];
}
export function matchColumn(query, headers) {
  const q = norm(query);
  if (!q) return null;
  const variants = columnQueryVariants(q);
  let hit = headers.find((h) => variants.includes(norm(h.name)));
  if (!hit && variants.some((x) => isPriceName(x))) {
    hit = headers.find((h) => isPriceHeader(h));
  }
  if (!hit && variants.some((x) => FIELD_NAME_RE.test(x))) {
    hit = headers.find((h) => FIELD_NAME_RE.test((h.name || '').trim()));
  }
  if (!hit) {
    hit = headers.find((h) => variants.some((x) => norm(h.name).includes(x) || x.includes(norm(h.name))));
  }
  return hit || null;
}

// — Regler ————————————————————————————————————————————————————————

function ruleTemplateByName(t, ctx, lang) {
  for (const tpl of CATALOG_TEMPLATES) {
    if (t.includes(norm(tpl.name)) || t.includes(tpl.id)) {
      if (tpl.id === ctx.documentStyles?.templateId) {
        return [proposal({ type: 'answer', key: 'assistantAlreadyTemplate', values: [tpl.name] }, '', 1)];
      }
      return [proposal({ type: 'set_template', templateId: tpl.id }, L[lang].setTemplate(tpl.name), 0.95)];
    }
  }
  return null;
}

// Informationsfrågor ("Varför står det LMP-005 …?") är inte stilinstruktioner
// — de ska falla igenom till LLM:en som kan svara ärligt. Utan denna gate
// träffade "…på korten" kort-layout-justeringen och föreslog en patch på en
// fråga (cowork R2 fynd 1 — den deterministiska vägen gick förbi prompt v6).
const QUESTION_LEAD_RE = /^\s*(varför|varfor|why|hur|how|vad|what|var|where|när|nar|when|vilken|vilket|vilka|which)\b/;

function ruleVibe(t, ctx, lang) {
  if (QUESTION_LEAD_RE.test(t) && t.includes('?')) return null;
  const r = resolveVibe(t);
  const out = [];
  const strongEnough = r.score >= 3 || (r.score > 0 && STYLE_VERB_RE.test(t));
  if (strongEnough && r.templateId !== ctx.documentStyles?.templateId) {
    out.push(proposal(
      { type: 'set_template', templateId: r.templateId, adjustments: r.adjustments },
      L[lang].setTemplate(r.template.name)
        + (r.adjustmentLabels.length ? ` · ${L[lang].adjustments(r.adjustmentLabels)}` : ''),
      Math.min(0.9, 0.5 + r.score * 0.1),
      { reason: r.reason },
    ));
  } else if (Object.keys(r.adjustments).length) {
    // Ingen (ny) mall men ortogonala justeringar ("gör den luftigare",
    // "visa som kort") — ren stil-patch. No-op-vakt: nycklar som bara
    // upprepar nuvarande stil släpps; blir patchen tom faller texten
    // igenom till LLM:en i stället för att bli ett verkningslöst förslag.
    const ds = ctx.documentStyles || {};
    const effective = {};
    for (const [k, v] of Object.entries(r.adjustments)) {
      if (ds[k] !== v) effective[k] = v;
    }
    if (Object.keys(effective).length) {
      out.push(proposal(
        { type: 'set_document_style', patch: effective },
        L[lang].adjustments(r.adjustmentLabels),
        0.85,
      ));
    }
  }
  return out.length ? out : null;
}

// --- Layout-vokabulär -------------------------------------------------------
// Motorn fanns redan: set_document_style skriver vilken documentStyles-nyckel
// som helst via de publika store-actions. Det som saknades var ORDEN — en
// fråga om "produkter per sida" hade ingenstans att ta vägen och föll till
// hjälpläget. Reglerna nedan mappar användarens språk (per rad, tätare,
// produkter per sida) på verktygets nycklar (cardsPerRow, rowGap, …).

const WORD_NUMBERS = {
  en: 1, ett: 1, one: 1, två: 2, tva: 2, two: 2, tre: 3, three: 3,
  fyra: 4, four: 4, fem: 5, five: 5, sex: 6, six: 6,
  sju: 7, seven: 7, åtta: 8, atta: 8, eight: 8, nio: 9, nine: 9, tio: 10, ten: 10,
  tolv: 12, twelve: 12, femton: 15, fifteen: 15, tjugo: 20, twenty: 20,
};

// "3" / "tre" → 3. Returnerar null när ingen siffra är utskriven, vilket är
// skillnaden mellan "3 per rad" (sätt) och "fler per rad" (stega).
function parseCount(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (/^\d+$/.test(s)) return Number(s);
  return WORD_NUMBERS[s] ?? null;
}

const COUNT_RE = '(\\d+|[a-zåäö]+)';
const MORE_RE = /(fler|flera|mer|more|öka|oka|increase|tätare|tatare|kompakt)/;
const FEWER_RE = /(färre|farre|fewer|less|mindre|minska|reduce|decrease|luftigare|glesare)/;

function clampPerRow(n) {
  return Math.max(MIN_ITEMS_PER_ROW, Math.min(MAX_ITEMS_PER_ROW, n));
}

function ruleLayout(t, ctx, lang) {
  const ds = ctx.documentStyles || {};
  const current = normalizeLayout(ds);
  // Varje träff här är ett PRECIST svar på en layout-fråga. `exclusive` stoppar
  // de generella reglerna längre ner (vibe-/mall-matchningen), som annars
  // svarar på "gör layouten tätare" med ett helt mallbyte — två förslag där
  // det ena är uppenbart fel läser som att appen inte förstod.
  const patch = (p, summary, confidence) => [proposal(
    { type: 'set_document_style', patch: p }, summary, confidence, { exclusive: true },
  )];
  // Redan så? Svara det. Tystnad här lät den generella vibe-regeln ta över och
  // besvara "visa som kort" med ett mallbyte — samma fälla som kvitto-lögnen
  // applyProposals vaktar mot, fast ett steg tidigare.
  const already = (summary) => [proposal({ type: 'answer' }, summary, 1, { exclusive: true })];

  // 1. Layout-läge: "visa som tabell" / "byt till kort".
  //    Kräver konstruktionen "som/till <läge>" eller ordet "<läge>layout" —
  //    inte bara att ordet "kort" råkar finnas i meningen, annars kapar den
  //    här grenen fraser som "gör korten minimala".
  //    Går via applyLayoutChoice — SAMMA väg som LayoutModeToggle. Skriver vi
  //    layout-nyckeln direkt tappas cardsPerRow/labelStyle och lägena glider isär.
  const modeAs = t.match(/\b(?:som|till|to|as)\s+(?:en\s+|ett\s+|a\s+)?(tabell\w*|table|kort|cards?|rutnät|rutnat|grid|bilder)\b/);
  const modeWord = t.match(/\b(tabell|kort|bild|grid|rutnät|rutnat|table|card)[-\s]?layout\b/);
  const mode = modeAs?.[1] || modeWord?.[1];
  if (mode && !/(tabellfärg|tabellfarg|table colour|table color)/.test(t)) {
    const wantsTable = /^(tabell|table)/.test(mode);
    const target = wantsTable ? 'table' : 'visual';
    if (current.layout === target) {
      return already(wantsTable ? L[lang].alreadyTable : L[lang].alreadyVisual);
    }
    return patch(
      applyLayoutChoice(ds, target),
      wantsTable ? L[lang].layoutTable : L[lang].layoutVisual,
      0.85,
    );
  }

  // 2. Produkter per SIDA — användarens språk. cardsPerRow är verktygets, så
  //    talet löses ut mot sidhöjden (delad räknare med Inspectorn).
  const perPage = t.match(new RegExp(`${COUNT_RE}\\s*(?:produkter?|artiklar|items?|products?|kort|cards?|st)?\\s*(?:per|på|pa|i)\\s*(?:sida|sidan|page)`));
  const perPageVague = /(?:produkter?|items?|products?|kort|cards?)\s*(?:per|på|pa|i)\s*(?:sida|sidan|page)/.test(t);
  if (perPage || perPageVague) {
    const want = perPage ? parseCount(perPage[1]) : null;
    if (want) {
      const solved = solveItemsPerRow(ctx.pageGeometry, want);
      // Ingen renderad produktsida att mäta (tabellvyn, tom katalog) eller
      // tabell-layout, som inte har något kolumnantal att lösa ut — då är
      // tystnad ärligare än en gissning, och texten faller vidare till
      // hjälpläget.
      if (!solved) return null;
      if (solved.itemsPerRow === current.itemsPerRow) {
        return already(L[lang].alreadyPerPage(solved.perPage, solved.itemsPerRow));
      }
      return patch(
        { ...applyLayoutChoice(ds, 'visual'), cardsPerRow: solved.itemsPerRow },
        L[lang].perPage(want, solved.itemsPerRow, solved.rowsPerPage),
        0.75,
      );
    }
    // "fler produkter per sida" utan tal → ett steg tätare rutnät.
    const step = MORE_RE.test(t) ? 1 : FEWER_RE.test(t) ? -1 : 0;
    if (step) {
      const to = clampPerRow(current.itemsPerRow + step);
      if (to === current.itemsPerRow) return null;
      return patch(
        { ...applyLayoutChoice(ds, 'visual'), cardsPerRow: to },
        L[lang].perRow(current.itemsPerRow, to),
        0.7,
      );
    }
  }

  // 3. Produkter per RAD — "3 per rad", "två i bredd", "4 kolumner".
  const perRow = t.match(new RegExp(`${COUNT_RE}\\s*(?:produkter?|kort|cards?|items?|st|stycken)?\\s*(?:per|i|på|pa)\\s*(?:rad|raden|row)`))
    || t.match(new RegExp(`${COUNT_RE}\\s*(?:i\\s*bredd|kolumner|columns?|across)`));
  const perRowVague = /(?:per|i|på|pa)\s*(?:rad|raden|row)\b/.test(t) || /\bi\s*bredd\b/.test(t);
  if (perRow || perRowVague) {
    const raw = perRow ? parseCount(perRow[1]) : null;
    const to = raw
      ? clampPerRow(raw)
      : clampPerRow(current.itemsPerRow + (MORE_RE.test(t) ? 1 : FEWER_RE.test(t) ? -1 : 0));
    if (to === current.itemsPerRow && current.layout === 'visual') {
      return already(L[lang].alreadyPerRow(to));
    }
    return patch(
      { ...applyLayoutChoice(ds, 'visual'), cardsPerRow: to },
      // Kommer vi från tabell-läget är kolumnbytet inte hela sanningen — hela
      // layouten byts. Kvittot måste säga det som faktiskt händer.
      current.layout === 'visual' ? L[lang].perRow(current.itemsPerRow, to) : L[lang].visualWithPerRow(to),
      raw ? 0.9 : 0.7,
    );
  }

  // 4. Täthet i luft: "tätare" / "luftigare". Ordparet är laddat åt olika håll
  //    i steg 2 (fler per sida = tätare), så det här greppet kräver att texten
  //    faktiskt handlar om luft/avstånd och inte om antal.
  const airWords = /(luft|luftig|tätare|tatare|tight|kompakt|compact|glesare|avstånd|avstand|spacing|marginal|mellanrum)/.test(t);
  if (airWords) {
    const tighter = /(tätare|tatare|tight|kompakt|compact|mindre luft|minska)/.test(t);
    const looser = /(luftigare|glesare|mer luft|mer plats|öka|oka|looser|more (?:air|room|space))/.test(t);
    if (tighter || looser) {
      const delta = tighter ? -4 : 4;
      const rowGap = Math.max(0, Math.min(60, (Number(ds.rowGap) || 12) + delta));
      const columnGap = Math.max(0, Math.min(60, (Number(ds.columnGap) || 12) + delta));
      const sectionSpacing = Math.max(0, Math.min(40, (Number(ds.sectionSpacing ?? 16)) + delta));
      return patch(
        // Låset gör att Inspectorns reglage VISAR sidmarginalen i stället för
        // det värde som gäller. Släpper vi det inte skulle panelen och sidan
        // säga olika saker efter Kaisas ändring.
        { rowGap, columnGap, sectionSpacing, ...(ds.gridGapLockToMargin ? { gridGapLockToMargin: false } : {}) },
        tighter ? L[lang].tighter : L[lang].looser,
        0.8,
      );
    }
  }

  // 5. Korttäthet: "minimal" / "avskalad" vs "normal".
  if (/(minimal|avskalad|avskalat|stripped|bare)/.test(t) && /(kort|card|layout|design|täthet|tathet|density)/.test(t)) {
    if (ds.cardDensity === 'minimal') return null;
    return patch({ cardDensity: 'minimal' }, L[lang].densityMinimal, 0.8);
  }
  if (/\bnormal\w*\b/.test(t) && /(kort|card|täthet|tathet|density)/.test(t)) {
    if ((ds.cardDensity ?? 'normal') === 'normal') return null;
    return patch({ cardDensity: 'normal' }, L[lang].densityNormal, 0.8);
  }

  return null;
}

function ruleSizes(t, ctx, lang) {
  const bigger = /(större|storre|bigger|larger|öka|oka|increase)/.test(t);
  const smaller = /(mindre|smaller|minska|decrease|reduce)/.test(t);
  if (!bigger && !smaller) return null;
  const delta = bigger ? 2 : -2;
  const ds = ctx.documentStyles || {};
  if (/(rubrik|heading|header|titel|title)/.test(t)) {
    const from = Number(ds.headerFontSize) || 13;
    const to = Math.max(8, from + delta);
    return [proposal({ type: 'set_document_style', patch: { headerFontSize: to } }, L[lang].headingSize(from, to), 0.9)];
  }
  if (/(brödtext|brodtext|texten|body|text)/.test(t)) {
    const from = Number(ds.fontSize) || 12;
    const to = Math.max(7, from + Math.sign(delta));
    return [proposal({ type: 'set_document_style', patch: { fontSize: to } }, L[lang].bodySize(from, to), 0.85)];
  }
  return null;
}

function ruleExport(t, _ctx, lang) {
  const wantsShare = /(dela|share|länk|lank|link)/.test(t);
  const wantsPdf = /(pdf|exportera|export|ladda ner|download|skriv ut|print)/.test(t);
  if (!wantsShare && !wantsPdf) return null;
  // Kräver export-avsikt, inte bara ordet "länk" i annan mening.
  if (!/(exportera|export|skapa|generera|ladda ner|download|dela|share|gör|make|create|pdf|print|skriv ut)/.test(t)) return null;
  const format = wantsShare && !/pdf/.test(t) ? 'share' : 'pdf';
  return [proposal(
    { type: 'export_catalog', format },
    format === 'share' ? L[lang].exportShare : L[lang].exportPdf,
    0.9,
  )];
}

function ruleGroup(t, ctx, lang) {
  const m = t.match(/(?:gruppera|group)\s+(?:produkterna\s+|products\s+)?(?:per|efter|på|by)?\s*(.+)$/);
  if (!m) return null;
  const q = m[1].trim();
  const col = matchColumn(q, ctx.headers);
  if (!col) {
    return [proposal({ type: 'unknown', rawText: t, reason: L[lang].noColumnMatch(q) }, L[lang].noColumnMatch(q), 0.3)];
  }
  if (/^category-\d$/.test(col.role || '')) {
    return [proposal({ type: 'answer', key: 'assistantAlreadyGrouped', values: [col.name] }, L[lang].alreadyGrouped(col.name), 1)];
  }
  return [proposal(
    { type: 'set_column_role', colIndex: col.index, role: 'category-1', columnName: col.name },
    L[lang].group(col.name),
    0.85,
  )];
}

// `raw` = texten med användarens SKIFTLÄGE kvar (bara artighet bortskalad).
// Routern kör allt annat mot en lowercasead kopia, men det VÄRDE som skrivs in
// i datat måste komma härifrån — annars blir "Rum" till "rum". /i-flaggan gör
// matchningen precis lika skiftlägesokänslig som förut.
function ruleRenameColumn(t, ctx, lang, raw = t) {
  const m = raw.match(/(?:byt namn på|döp om|dop om|rename)\s+(?:kolumnen?\s+|column\s+)?["']?(.+?)["']?\s+(?:till|to)\s+["']?(.+?)["']?$/i);
  if (!m) return null;
  const col = matchColumn(m[1], ctx.headers);
  if (!col) {
    return [proposal({ type: 'unknown', rawText: t, reason: L[lang].noColumnMatch(m[1]) }, L[lang].noColumnMatch(m[1]), 0.3)];
  }
  // Kategorikolumners namn ägs av rollen (nivånamnet) och bär dessutom
  // kategoribildernas/-beskrivningarnas nycklar. Storen vägrar skrivningen, så
  // ett förslag här hade blivit en knapp som inte gör något. Förklara i
  // stället — och säg vad man GÖR i stället.
  if (isCategoryRole(col.role)) {
    // Citera det användaren SER i tabellhuvudet (det kanoniska nivånamnet),
    // inte det lagrade namnet — de skiljer sig för kategorikolumner, och ett
    // svar om en kolumn man inte känner igen hjälper ingen.
    const shown = categoryColumnName(levelOfRole(col.role)) || col.name;
    return [proposal({ type: 'answer' }, L[lang].categoryNameLocked(shown), 1, { exclusive: true })];
  }
  // Kurerat namn: kort, som skrivet av användaren men trimmat.
  const newName = m[2].trim().replace(/\s+/g, ' ').slice(0, 40);
  return [proposal(
    { type: 'rename_column', colIndex: col.index, name: newName, oldName: col.name },
    L[lang].renameColumn(col.name, newName),
    0.9,
  )];
}

// Cellvärdet är användarens text — extraheras ur `raw` (se ruleRenameColumn).
// Kolumn- och produktfrågorna normaliseras ändå av matchColumn/matchProducts.
function ruleUpdateProduct(t, ctx, lang, raw = t) {
  // "byt namn PÅ kolumnen X TILL Y" matchar den generella verb-på-till-formen
  // nedan och gav ett falskt "hittade ingen produkt som matchar 'kolumnen X'"
  // BREDVID det riktiga svaret. Ett kolumnbyte är aldrig en produktändring —
  // lämna den meningen till ruleRenameColumn.
  if (/(?:byt namn|döp om|dop om|rename)/.test(t)) return null;
  const m = raw.match(/(?:ändra|andra|sätt|satt|uppdatera|byt|change|set|update)\s+(?:the\s+)?(.+?)\s+(?:på|för|for|of|on)\s+(.+?)\s+(?:till|to)\s+(.+)$/i);
  if (!m) return null;
  const [, fieldQ, productQ, rawValue] = m;
  const col = matchColumn(fieldQ, ctx.headers);
  if (!col) {
    return [proposal({ type: 'unknown', rawText: t, reason: L[lang].noColumnMatch(fieldQ) }, L[lang].noColumnMatch(fieldQ), 0.3)];
  }
  const value = rawValue.trim().replace(/^["']|["']$/g, '');
  const hits = matchProducts(productQ, ctx.products);
  if (!hits.length) {
    return [proposal({ type: 'unknown', rawText: t, reason: L[lang].noProductMatch(productQ) }, L[lang].noProductMatch(productQ), 0.3)];
  }
  const best = hits[0];
  const ambiguous = hits.length > 1;
  return [proposal(
    { type: 'update_product', rowId: best.rowId, colIndex: col.index, value, columnName: col.name },
    L[lang].updateProduct(col.name, best.label, value),
    ambiguous ? 0.6 : 0.9,
    ambiguous
      ? { matchConfidence: 0.55, candidates: hits.slice(0, 6).map((h) => ({ rowId: h.rowId, label: h.label })) }
      : { matchConfidence: 0.9 },
  )];
}

// Produktnamnet är användarens text — extraheras ur `raw` (se ruleRenameColumn).
function ruleAddProduct(t, _ctx, lang, raw = t) {
  const m = raw.match(/(?:lägg till|lagg till|skapa|add|create)\s+(?:en\s+|ny\s+|nya\s+|a\s+|new\s+)*(?:produkt(?:en)?|product|rad|row)\s*(?:som heter|med namnet|called|named)?\s*["']?(.*?)["']?$/i);
  if (!m) return null;
  let rest = m[1].trim();
  // Pris i kommandot ("…, 2 995 kr") plockas ut till value — det får aldrig
  // tappas tyst (cowork R3 fynd 5). Namnet kureras EFTER prisstrippningen.
  let value = '';
  const priceM = rest.match(/[,·–-]?\s*(?:för\s+|for\s+)?(\d[\d\s.]*(?:,\d+)?)\s*(?:kr|sek|:-|€|eur|\$|usd)\s*$/i);
  if (priceM) {
    value = priceM[1].replace(/\s/g, '');
    rest = rest.slice(0, priceM.index).trim();
  }
  const name = rest.replace(/\s+/g, ' ').split(/\s+/).slice(0, 6).join(' ');
  return [proposal(
    { type: 'add_product', name, value },
    L[lang].addProduct(name || '—') + (value ? ` · ${value} kr` : ''),
    name ? 0.85 : 0.6,
  )];
}

function ruleHideProduct(t, ctx, lang) {
  const m = t.match(/(?:dölj|dolj|göm|gom|hide)\s+(?:produkten\s+|product\s+)?(.+)$/);
  if (!m) return null;
  const hits = matchProducts(m[1], ctx.products);
  if (!hits.length) {
    return [proposal({ type: 'unknown', rawText: t, reason: L[lang].noProductMatch(m[1]) }, L[lang].noProductMatch(m[1]), 0.3)];
  }
  const best = hits[0];
  const ambiguous = hits.length > 1;
  return [proposal(
    { type: 'hide_product', rowId: best.rowId, productName: best.label },
    L[lang].hideProduct(best.label),
    ambiguous ? 0.6 : 0.85,
    ambiguous
      ? { matchConfidence: 0.55, candidates: hits.slice(0, 6).map((h) => ({ rowId: h.rowId, label: h.label })) }
      : {},
  )];
}

// — Batch text-transform (Kaisa batch-ops, ton-omskrivning) ————————————
// "skriv om alla beskrivningar mer lyxigt" / "korta ner texterna" → en
// batch-omskrivning av en textkolumn. Detektera AVSIKT + MÅLKOLUMN deterministiskt
// (0 credits); själva omskrivningen är en async edge-fn (metered, login) som
// panelen kör och sedan visar en per-rad-diff. Instruktionen skickas ordagrant
// till modellen, så vi behöver inte tolka stilen — bara veta vilken kolumn.
// "jämna ut"/"städa"/"snygga till" (längd-/städ-presets, Fas 2-rest) är också
// omskrivningar — samma motor, instruktionen skickas ordagrant. Inledande \b
// utelämnas före ord som börjar på å/ä/ö (ASCII-\b matchar aldrig där).
const REWRITE_VERB_RE = /\b(skriv\s?om|skriver\s?om|omformulera|formulera\s?om|förbättra|forbattra|piffa|putsa|korta(\s?ner)?|förkorta|forkorta|förläng|forlang|städa|stada|snygga\s?till|rewrite|rephrase|reword|improve|polish|shorten|lengthen|proofread|tidy)\b|jämna\s?ut|jamna\s?ut|clean\s?up|even\s?out|fixa\s+(stavning|grammatik|texten)/i;
const TEXT_TARGET_RE = /\b(beskrivning(ar|arna|en)?|beskriv|description|descriptions|texten|texterna|texter|copy)\b/i;
const STYLE_MOD_RE = /\b(mer|more|mindre|kortare|längre|langre|lyxig\w*|proffs\w*|professionell\w*|lekfull\w*|formell\w*|casual|säljande|saljande|elegant\w*|minimalis\w*|konsekvent\w*|enhetlig\w*|consistent)\b/i;
const DESC_NAME_RE = /beskriv|description|\bdesc\b|about|detalj|\bcopy\b|ingress/i;

// Fyll luckor (Fas 2): skriv beskrivningar för produkter som SAKNAR text. Skiljs
// från omskrivning genom ett "saknas/tom/utan/luckor"-signalord (eller ett
// "fyll i / fyll luckor / fill gaps"-uttryck) — så "skriv om beskrivningarna"
// (rewrite) aldrig fångas här. Frågor ("varför saknas …?") gate:as bort innan.
const FILL_PHRASE_RE = /\bfyll\w*\s+(i|ut|in|luck\w*|tomma|de\b|dom\b)|\bfill\w*\s+(in|out|gaps?|blanks?|missing|the\b)/i;
// "utan" bara som "utan beskrivning/text" (inte "utan krångel"). Svenska å/ä/ö
// kräver ingen \b-vakt — orden är distinkta nog och ASCII-\b matchar ändå inte
// före icke-ASCII-tecken.
const MISSING_RE = /(saknas|saknar|tomma|tomt|\btom\b|missing|without|empty|blank|luck(a|an|or|orna))|utan\s+(beskriv|text|desc)/i;
const FILL_VERB_RE = /(fyll\w*|generera|generate|skapa|create|skriv\w*|write|lägg\s+till|lagg\s+till|\badd\b)/i;

// Översättning (Fas 3): "översätt alla beskrivningar till spanska". Kräver ett
// översätt-verb + ett målspråk. INGEN inledande \b — ASCII-word-boundary
// matchar aldrig före "ö" (så "\böversätt" fångar ingenting). Målspråket löses
// mot LANG_LEXICON (samma koder som katalogens språkväljare + edge-fn:en).
// Skapar en grupperad språkvariant-kolumn ("Beskrivning (ES)") — bas orörd.
const TRANSLATE_VERB_RE = /översätt\w*|oversätt\w*|oversatt\w*|\btranslate[srd]?\b|\btranslation\b/i;

// Fas 4 EXTRAHERA: "extrahera material och färg ur beskrivningarna" — dra ut
// attribut ur fritext till egna kolumner. Kräver ett extraherings-verb + en
// text- ELLER attribut-referens (så "dra ut" ensamt aldrig triggar).
// Instruktionen skickas ordagrant — edge-fn:en avgör vilka attribut.
const EXTRACT_VERB_RE = /extrahera\w*|\bextract\w*|(?:dra|plocka|bryt|lyft)\s+ut|pull\s+out/i;
const EXTRACT_HINT_RE = /attribut|attributes|egenskap\w*|propert(y|ies)|kolumn\w*|columns?|\bfält\b|\bfalt\b|fields?|material|färg\w*|farg\w*|colou?r|storlek\w*|\bsizes?\b|mått|\bmatt\b|dimension|skötsel|skotsel|\bcare\b/i;
const LANG_LEXICON = [
  { code: 'es', re: /spanska|spansk|espa[nñ]ol|spanish/i, label: 'Español' },
  { code: 'en', re: /engelska|engelsk|english/i, label: 'English' },
  { code: 'sv', re: /svenska|svensk|swedish/i, label: 'Svenska' },
  { code: 'de', re: /tyska|tysk|deutsch|german/i, label: 'Deutsch' },
  { code: 'fr', re: /franska|fransk|fran[cç]ais|french/i, label: 'Français' },
  { code: 'it', re: /italienska|italiensk|italiano|italian/i, label: 'Italiano' },
  { code: 'nl', re: /nederländska|holländska|hollandska|dutch|nederlands/i, label: 'Nederlands' },
  { code: 'da', re: /danska|dansk|danish/i, label: 'Dansk' },
  { code: 'no', re: /norska|norsk|norwegian/i, label: 'Norsk' },
  { code: 'fi', re: /finska|finsk|suomi|finnish/i, label: 'Suomi' },
  { code: 'pt', re: /portugisiska|portugisisk|portugu[eê]s|portuguese/i, label: 'Português' },
  { code: 'pl', re: /polska|polsk|polski|polish/i, label: 'Polski' },
  { code: 'zh', re: /kinesiska|kinesisk|chinese|mandarin|中文/i, label: '中文' },
  { code: 'ja', re: /japanska|japansk|japanese|日本語/i, label: '日本語' },
  { code: 'ko', re: /koreanska|koreansk|korean|한국어/i, label: '한국어' },
  { code: 'ru', re: /ryska|rysk|russian|русский/i, label: 'Русский' },
  { code: 'ar', re: /arabiska|arabisk|arabic|العربية/i, label: 'العربية' },
];
function resolveTargetLang(t) {
  for (const l of LANG_LEXICON) if (l.re.test(t)) return l;
  return null;
}

// "översätt KATEGORIERNA till X" should target the category column, not the
// description (cowork 2026-08-18 F6 follow-up: a half-translated catalog with
// Spanish descriptions but Swedish category headers). Category reference in the
// text → find the category column (role category-1 = primary grouping first,
// then any category role, then the type/name heuristic).
const CATEGORY_REF_RE = /kategori\w*|categor(y|ies)/i;
function categoryColumnIndex(headers) {
  let i = (headers || []).findIndex((h) => /^category-1$/.test(h.role || ''));
  if (i < 0) i = (headers || []).findIndex((h) => /^category-\d$/.test(h.role || ''));
  if (i < 0) i = (headers || []).findIndex((h) => isCategoryHeader(h));
  return i;
}

// Hitta den bästa "beskrivnings"-kolumnen: namn-match först, annars den
// text-kolumn (ej namn/SKU/pris/kategori) med LÄNGST snitttext (beskrivningar
// är långa). Returnerar index eller -1.
function descriptionColumnIndex(headers) {
  let idx = headers.findIndex((h) => DESC_NAME_RE.test((h.name || '').trim()));
  if (idx >= 0) return idx;
  // products saknar cell-längder; falla tillbaka på headers-heuristik: första
  // otypade textkolumn som inte är namn/SKU/pris (namnkolumnen hoppas via FIELD_NAME_RE).
  idx = headers.findIndex((h) =>
    (!h.type || h.type === 'text') &&
    !FIELD_NAME_RE.test((h.name || '').trim()) &&
    !isPriceHeader(h) &&
    !/sku|art\.?\s*(nr|no)|artikel|ean|gtin|kategori|category/i.test((h.name || '').trim()));
  return idx;
}

// Kapabilitetsfråga → ärligt svar om vad Kaisa faktiskt kan (Fas 2).
// Hjälpen får aldrig förneka förmågor eller hitta på sådana som inte finns —
// listan bor i i18n (assistantCapabilities) och speglar action-katalogen.
const CAPABILITY_RE = /^(?:vad kan du|vad gör du|vad hjälper du|what can you|what do you do|hjälp|help)\b|^(?:kan du hjälpa mig|can you help me)\s*[?!.]*$/i;

function ruleCapabilities(t) {
  if (!CAPABILITY_RE.test(t)) return null;
  return [proposal({ type: 'answer', key: 'assistantCapabilities', values: [] }, '', 1)];
}

// — Hjälpläget ————————————————————————————————————————————————————

// Matcha fri text mot hjälp-ämnena → show_me-mål. Exporteras separat så
// panelen kan köra den som fallback när routern inte gav några förslag.
export function matchHelpTopic(text) {
  const t = norm(text);
  let best = null;
  for (const topic of HELP_TOPICS) {
    const score = topic.keys.reduce((s, k) => (t.includes(k) ? s + k.length : s), 0);
    if (score > 0 && (!best || score > best.score)) best = { target: topic.target, score };
  }
  return best ? best.target : null;
}

// — Huvudingången —————————————————————————————————————————————————

/**
 * routeCommand(text, context, lang) — deterministisk fil 1.
 * @param {string} text  Användarens rå-text.
 * @param {object} context  { headers: [{id,name,role,type,index}],
 *                            products: [{rowId,name}], documentStyles }
 * @param {'sv'|'en'} lang
 * @returns {Array} proposals — tom array = inget att föreslå (panelen
 *   faller vidare till hjälpläget; se matchHelpTopic).
 */
export function routeCommand(text, context, lang = 'sv') {
  const ctx = {
    headers: context?.headers || [],
    products: context?.products || [],
    documentStyles: context?.documentStyles || {},
    images: context?.images || { total: 0 },
    // Mätt sidgeometri, eller null när ingen produktsida är renderad.
    pageGeometry: context?.pageGeometry || null,
  };
  const lg = L[lang] ? lang : 'sv';
  const stripped = stripPoliteness(text);
  const t = norm(stripped);
  if (!t) return [];

  // Kapabilitetsfråga före allt annat — "vad kan du?" är varken kommando
  // eller hur-fråga.
  const caps = ruleCapabilities(t);
  if (caps) return caps;

  // Äkta informationsfråga → show_me (visa, inte föreläs).
  if (QUESTION_RE.test(stripped)) {
    const target = matchHelpTopic(t);
    if (target) return [proposal({ type: 'show_me', target }, '', 0.9)];
    return []; // panelen visar FAQ-fallback
  }

  // Kaisa batch-ops (bulk image-role): "ändra/sätt rollen på ALLA/FLERA bilder"
  // är en bulk-avsikt som annars föll till LLM:en och fick ett svagt
  // per-produkt-svar. Fånga den deterministiskt FÖRE action-reglerna (så den
  // inte misstolkas som en per-produkt-redigering).
  //   TIER A: finns bilder OCH en konkret roll namnges ("gör alla till
  //   produktbilder") → EXEKVERA via bulk_image_role (bekräfta + ångra, 0
  //   credits, deterministiskt).
  //   TIER B (fallback): inga bilder ännu, eller ingen specifik roll ("tilldela
  //   roll" ensamt) → rekommendera det manuella bulk-verktyget. Vi gissar
  //   ALDRIG rollen.
  if (BULK_RE.test(t) && IMG_RE.test(t) && IMG_ROLE_VERB_RE.test(t)) {
    const total = ctx.images?.total || 0;
    const role = resolveImageRole(t);
    if (total > 0 && role) {
      return [proposal(
        { type: 'bulk_image_role', role, count: total },
        L[lg].bulkImageRoleExec(total, roleLabel(role, lg)),
        0.9,
      )];
    }
    return [proposal({ type: 'show_me', target: 'images-bulk', text: L[lg].bulkImageRole }, '', 0.9)];
  }

  // Fas 3 ÖVERSÄTTNING: "översätt alla beskrivningar till spanska". Kräver ett
  // översätt-verb + ett igenkänt målspråk. Panelen skapar en grupperad
  // språkvariant-kolumn ("Beskrivning (ES)") och fyller den — bas-cellerna
  // rörs aldrig. Måste ligga FÖRE fill/rewrite (delar text-referens).
  if (TRANSLATE_VERB_RE.test(t)) {
    const target = resolveTargetLang(t);
    if (target) {
      // "översätt kategorierna" → category column; otherwise the description
      // column. Category ask with no category column falls back to description.
      const wantsCategory = CATEGORY_REF_RE.test(t);
      let colIndex = wantsCategory ? categoryColumnIndex(ctx.headers) : descriptionColumnIndex(ctx.headers);
      if (colIndex < 0 && wantsCategory) colIndex = descriptionColumnIndex(ctx.headers);
      if (colIndex >= 0) {
        return [proposal(
          { type: 'batch_text_rewrite_intent', mode: 'translate', targetLang: target.code, langLabel: target.label,
            colIndex, colName: ctx.headers[colIndex].name, instruction: stripped },
          L[lg].translateIntent(ctx.headers[colIndex].name, target.label),
          0.85,
        )];
      }
    }
  }

  // Fas 4 EXTRAHERA: "extrahera material och färg ur beskrivningarna" — dra ut
  // attribut ur fritext till egna kolumner (bara TOMMA celler skrivs; befintlig
  // data rörs aldrig). Ligger FÖRE fill/rewrite (delar text-referens) — och
  // "extrahera" är inget rewrite-verb, så ordningen är säkerhetsbälte, inte krav.
  if (EXTRACT_VERB_RE.test(t) && (TEXT_TARGET_RE.test(t) || EXTRACT_HINT_RE.test(t))) {
    const colIndex = descriptionColumnIndex(ctx.headers);
    if (colIndex >= 0) {
      return [proposal(
        { type: 'batch_text_rewrite_intent', mode: 'extract', colIndex, colName: ctx.headers[colIndex].name, instruction: stripped },
        L[lg].extractIntent(ctx.headers[colIndex].name),
        0.85,
      )];
    }
  }

  // Fas 2 FYLL LUCKOR: "fyll i beskrivningar som saknas" / "skriv beskrivningar
  // för de som saknar". Skiljs från omskrivning via ett saknas/tom/luckor-
  // signalord (eller ett "fyll i / fill gaps"-uttryck) mot en text-referens, så
  // "skriv om beskrivningarna" (rewrite) aldrig fångas här. Panelen väljer de
  // TOMMA cellerna och skriver dem ur produktens attribut (per-rad-diff).
  {
    const fillByMissing = MISSING_RE.test(t) && TEXT_TARGET_RE.test(t) && FILL_VERB_RE.test(t);
    const fillByPhrase = FILL_PHRASE_RE.test(t) && (TEXT_TARGET_RE.test(t) || /luck\w*|gaps?|blanks?|missing/i.test(t));
    if (fillByMissing || fillByPhrase) {
      const colIndex = descriptionColumnIndex(ctx.headers);
      if (colIndex >= 0) {
        return [proposal(
          { type: 'batch_text_rewrite_intent', mode: 'fill', colIndex, colName: ctx.headers[colIndex].name, instruction: stripped },
          L[lg].fillIntent(ctx.headers[colIndex].name),
          0.85,
        )];
      }
    }
  }

  // Batch text-omskrivning: "skriv om alla beskrivningar mer lyxigt" / "korta
  // ner texterna". Kräver en omskrivnings-avsikt (verb ELLER stil-modifierare)
  // MOT en text/beskrivnings-referens — så "gör den mer lyxig" (design) INTE
  // fångas här. Löser målkolumnen (namngiven ELLER beskrivnings-kolumnen) och
  // returnerar en intent (panelen kör edge-fn:en + visar per-rad-diff).
  {
    const hasVerb = REWRITE_VERB_RE.test(t);
    const hasStyleOnText = STYLE_MOD_RE.test(t) && TEXT_TARGET_RE.test(t);
    if ((hasVerb && TEXT_TARGET_RE.test(t)) || hasStyleOnText) {
      // v1 riktar alltid beskrivnings-kolumnen (namngivna kolumner = senare skiva).
      const colIndex = descriptionColumnIndex(ctx.headers);
      if (colIndex >= 0) {
        return [proposal(
          { type: 'batch_text_rewrite_intent', colIndex, colName: ctx.headers[colIndex].name, instruction: stripped },
          L[lg].rewriteIntent(ctx.headers[colIndex].name),
          0.85,
        )];
      }
    }
  }

  // Specifika regler före generella; första träffen på samma "ämne" vinner.
  const rules = [
    ruleUpdateProduct, // före ruleAddProduct ("ändra ... produkt ...")
    ruleRenameColumn,
    ruleGroup,
    ruleHideProduct,
    ruleAddProduct,
    ruleExport,
    // Före ruleSizes: "fler produkter per sida" och "mindre luft" innehåller
    // storleksord, och storleksregeln skriver samma action-typ (en typ per tur
    // — först till kvarn). Layout-tolkningen är den rätta för de fraserna.
    ruleLayout,
    ruleSizes,
    ruleTemplateByName,
    ruleVibe,
  ];
  const out = [];
  const seenTypes = new Set();
  for (const rule of rules) {
    const res = rule(t, ctx, lg, stripped);
    if (!res) continue;
    // `exclusive` = regeln svarade precist på HELA meningen; generella regler
    // efter den skulle bara lägga till ett sämre andraförslag. Flaggan är
    // router-intern och följer inte med i kuvertet.
    const stop = res.some((p) => p.exclusive);
    for (const p of res) {
      delete p.exclusive;
      // En action-typ per tur — "byt till luxury noir" ska inte ge både
      // namn-träffens och vibe-träffens mallbyte.
      if (seenTypes.has(p.action.type)) continue;
      seenTypes.add(p.action.type);
      out.push(p);
    }
    if (stop) break;
  }
  return out;
}

// descriptionColumnIndex exporteras för panelens preset-chips (visas bara när
// en beskrivnings-kolumn faktiskt finns — samma heuristik som routingen).
export { FIELD_NAME_RE, HELP_TOPICS, descriptionColumnIndex };
