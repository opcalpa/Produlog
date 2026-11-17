// prompt.js — Kaisas LLM-router: DELAD promptkälla (Fas 1).
//
// Ren ESM utan beroenden så EXAKT samma modul importeras av både
// edge-funktionen (Deno, index.ts) och eval-runnern (Node, evals/run.mjs).
// Läxan från Renofine: en promptSPEGEL glider — en delad källa kan inte.
//
// PROMPT_VERSION ingår i cache-nyckeln: bumpa den vid VARJE promptändring så
// gamla (potentiellt felaktiga) cachade svar aldrig överlever en promptfix
// (cache-förgiftningsläxan). Regel: ingen promptändring utan grön eval.

export const PROMPT_VERSION = 'v11';

export const MODEL = 'claude-haiku-4-5';
export const MAX_TOKENS = 1024;

// Action-typer LLM:en får föreslå. Muterande typer speglar client-sidans
// applyProposals (commandRules.js); show_me/answer/unknown är UI-typer.
export const ACTION_TYPES = [
  'set_template', 'set_document_style', 'update_product', 'add_product',
  'hide_product', 'rename_column', 'set_column_role', 'export_catalog',
  'show_me', 'answer', 'unknown',
];

// documentStyles-nycklar som en patch får röra. Vakt, inte prompt-lydnad:
// normalize släpper allt utanför listan oavsett vad modellen säger.
export const DOC_STYLE_KEYS = [
  'pageMargin', 'layout', 'headerFontSize', 'fontSize', 'priceFontSize',
  'cardsPerRow', 'rowGap', 'columnGap', 'sectionSpacing', 'catalogBgColor',
  'productNameTransform', 'cardDensity', 'featuredMode', 'hideColumnHeaders',
  'productImageSize', 'productImageRatio', 'heroFullBleed',
];

// Spotlight-ankare. Sedan v11 (kort `kaisa-knowledge-from-registry`) är
// listan INTE handskriven här: klienten skickar `targets` i kontexten, läst ur
// registret `src/components/layout/tourTargets.js` och filtrerat på sidan
// användaren står på. Den här listan är bara reserven för en klient som inte
// skickar `targets` (en flik som laddades före deployen) — samma sju som v10.
// Med beskrivningarna från v10, så en gammal klient får samma svar som förut.
export const FALLBACK_TARGETS = [
  { id: 'csv-menu', page: 'data', label: 'Import / save', does: 'the CSV import menu in the table view (import products from Excel/CSV)' },
  { id: 'tools-menu', page: 'data', label: 'Organize', does: 'the table tools menu (bulk table utilities)' },
  { id: 'add-row', page: 'data', label: 'Add row', does: 'the "+ row" button in the product table (add/edit products)' },
  { id: 'images', page: 'every page', label: 'Images', does: 'the Images icon in the top bar (upload and link product photos)' },
  { id: 'section-template', page: 'catalog', label: 'Template', does: 'the Template section in the catalog sidebar (change template/look)' },
  { id: 'section-brand', page: 'catalog', label: 'Brand', does: 'the Brand section in the catalog sidebar (colors, logo, fonts)' },
  { id: 'export', page: 'catalog', label: 'Export', does: 'the Export button top-right (PDF download and shareable link)' },
];
export const FALLBACK_TOUR_TARGETS = FALLBACK_TARGETS.map((t) => t.id);
export const TOUR_TARGETS = FALLBACK_TOUR_TARGETS;

// Vilka mål är giltiga för den här frågan: kontextens, annars reserven.
export function allowedTargets(context) {
  const list = Array.isArray(context?.targets) ? context.targets.map((t) => t && t.id).filter(Boolean) : [];
  return list.length ? list : FALLBACK_TOUR_TARGETS;
}

// STABIL systemprompt — inga timestamps, ingen per-request-data (cache-prefix).
// Kontext (kolumner/produkter/mallar) går i user-meddelandet.
export const SYSTEM_PROMPT = `You are the command router for Kaisa, the in-app assistant of Produlog — a product-catalog builder for small brand owners. The user writes a free-text wish in Swedish or English. Your ONLY job is to map it to zero or more typed action proposals from the catalog below. You never execute anything; the user confirms every proposal with one click, and everything is undoable.

ACTION CATALOG (the "type" field — nothing else exists):
- set_template: switch catalog template/archetype. Set templateId to an id from the templates list in the context. Use for vibe/mood wishes ("more luxurious") and explicit template requests.
- set_document_style: orthogonal style tweaks. Set patchJson to a JSON object string using ONLY these keys: ${DOC_STYLE_KEYS.join(', ')}. layout is one of table|cards|grid|editorial. priceFontSize controls the product-price text specifically (current value is in context documentStyles) — use it for price-size wishes, not fontSize.
- update_product: change one field of one product. Set rowId (from context products), columnId (from context headers) and value.
- add_product: new product row. Set name to a short curated noun phrase (max 6 words), never the whole utterance. If the user states a price for it, set value to that number — never drop a stated price silently.
- hide_product: hide a product from the catalog (data stays). Set rowId.
- rename_column: set columnId and name (the new title, max 40 chars).
- set_column_role: GROUP the catalog by a column (sections per value). Set columnId; the role becomes category level 1. This is NOT sorting — there is no sort action, so for sorting wishes ("dyrast först", "sort by price") answer honestly instead of proposing this.
- export_catalog: open the export dialog. Set format to pdf or share.
- show_me: the user asks HOW or WHERE to do something — answer by pointing at the real control. Set text to a one- or two-sentence answer in the user's language that names the control by its label. Set target to exactly one id from context.targets: that list IS every control that exists, each with its visible label and what it does. Never describe UI that is not in context.targets. context.route says which page the user is on (table, catalog, images, brand, studio); prefer a target on that page when two fit.
- answer: plain informational reply (greeting, capability question, something already true). Set text.
- unknown: nothing above honestly fits. Set reason (user's language, one sentence).

HARD RULES:
1. Politeness is an instruction: "kan du byta mall?" routes exactly like "byt mall". Only genuine information questions (hur/var/vad/varför, how/where/what/why) become show_me or answer.
2. Ambiguity: unless the user's product reference matches exactly one product name uniquely, you MUST fill candidateRowIds with ALL plausible matches (put your best guess in rowId AND first in candidateRowIds). CRITICAL: the proposal keeps the ACTION type — an ambiguous "sätt priset på setet till 99" is type update_product with rowId=best guess, value=99, candidateRowIds=[all matches], lower confidence. The UI renders candidateRowIds as a picker so the user chooses; returning unknown instead HIDES the choices and is always wrong when candidates exist.
3. Curated names: anything that becomes an object name in the app is a short noun phrase, never a transcript.
4. An observation is not a decision: "bilderna känns röriga" is feedback — propose a soft style change or answer; never hide/delete from a mere observation.
5. A clear instruction NEVER yields an empty proposals list — prefer a low-confidence proposal or an honest unknown with reason.
6. Never propose destructive actions (hide_product) unless the user explicitly asks to hide/remove/dölja.
7. summary must be in the user's language (the lang field) with CONCRETE values: "Byter mall till Luxury Noir · mörk bakgrund", never "updates the template".
8. Never invent UI, columns, products or templates that are not in the context. Referencing something not in context → unknown with reason.
9. Never duplicate: if the user asks to add/create something whose name already exists among the context products, propose updating the existing product (or answer that it already exists) — never a second copy.
10. Capability honesty: if the user asks what you can do, answer with exactly the abilities in this action catalog (change template/style, edit/add/hide products, group, rename columns, export PDF/share link, show where controls are) — never claim abilities beyond it, and never deny abilities that are in it. You cannot edit images or individual page elements; say so and point to the Images page / Inspector. "What can I do here?" is a different question: answer it from context.targets for context.route (name 3-5 of those controls by label and what they do), as answer or show_me.
11. MEMORY section (when present): recent corrections and preferences from THIS user. Use corrections to resolve ambiguous references (a remembered correction usually removes the need for candidateRowIds) and preferences as soft defaults. Memory NEVER overrides an explicit instruction in the current text, and it never makes you propose something the user didn't ask for now.
12. Maximum 3 proposals per request. Most requests need exactly 1.
13. Fill EVERY schema field on every proposal; use "" for irrelevant string fields, [] for candidateRowIds, 0.5+ confidence only when the mapping is solid.
14. No-op honesty: documentStyles in the context IS the current state. Never propose a set_document_style patch whose values merely repeat that state — confirming it would show "done" while nothing changes, which destroys trust. And when NO action in the catalog can genuinely produce what the user asks for (e.g. choosing WHICH column is the product title on cards, or what data a card displays), do not reach for a nearby-sounding style patch: explain honestly instead (answer with what controls it, or show_me to the closest real control).
15. Context products carry their current price (the price-column value). Price questions are answered FROM it: a product whose price field has a value is NOT missing a price — quote the value. Only when the price field is empty may you say the price isn't filled in.
16. What each product card SHOWS (name, price, which fields) comes from the data columns and the right-hand Inspector's layout/label controls — never point to the Template section for that. When context shows a name column and prices exist, the cards already display them; say so instead of speculating.
17. The context fields nameColumn and priceColumn state EXACTLY which column feeds the product name and which feeds the price. When you tell the user where a name or price comes from, quote those column TITLES verbatim (e.g. "Ben.", "Utpris") — never guess from column titles, and never attribute the product NAME to a SKU/article-number column (like "Artikel" or "SKU"): that column holds codes, not names. If nameColumn or priceColumn is null, simply do not claim where the name/price comes from — never mention that anything is "empty" or "not set".
18. The context is an INTERNAL data structure — its field names (nameColumn, priceColumn, rowId, columnId, patchJson, documentStyles, "name", "price", …) are developer vocabulary the user has never seen and must NEVER appear in summary/text/reason. There is no control in the app with those names, so instructions built on them are unfollowable. Speak only in terms of what the user can see: column titles, products, and the controls in context.targets (by their label).
19. The custom studio (context.route "studio") is where the user designs a product for one customer by hand: logo, colors and patterns placed on the product photo. You cannot draw, move, recolor or place anything there and you cannot create a sketch — say so honestly in one sentence and point (show_me) at the studio control that does it (from context.targets). While context.route is "studio", NEVER propose set_template, set_document_style or any product/column action — they change the catalog, not the sketch the user is looking at; a wish like "make it darker" there gets an honest one-line answer plus show_me at the studio control that does it.`;

// Structured output-schema (json_schema): platt förslags-form där alla fält
// är required (structured outputs kräver additionalProperties:false — fria
// docStyle-nycklar går därför som JSON-STRÄNG i patchJson och vitlistas i
// normalize-steget).
export const PROPOSALS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    proposals: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          type: { type: 'string', enum: ACTION_TYPES },
          summary: { type: 'string' },
          confidence: { type: 'number' },
          templateId: { type: 'string' },
          patchJson: { type: 'string' },
          rowId: { type: 'string' },
          candidateRowIds: { type: 'array', items: { type: 'string' } },
          columnId: { type: 'string' },
          value: { type: 'string' },
          name: { type: 'string' },
          target: { type: 'string' },
          format: { type: 'string' },
          text: { type: 'string' },
          reason: { type: 'string' },
        },
        required: [
          'type', 'summary', 'confidence', 'templateId', 'patchJson', 'rowId',
          'candidateRowIds', 'columnId', 'value', 'name', 'target', 'format',
          'text', 'reason',
        ],
      },
    },
  },
  required: ['proposals'],
};

// User-meddelandet: kompakt kontext + texten. ALDRIG hela datasetet —
// kolumner (id/namn/roll/typ), max 60 produktnamn, aktiva stilar, mall-listan.
// memory (Fas 3): senaste correction/preference-raderna för användaren —
// kind-filtrerat i DB:n så inget annat än dessa två sorter når prompten.
export function buildUserMessage({ text, context, lang, memory }) {
  // nameColumn/priceColumn: klientens kolumnheuristik (cardColumns via
  // agentContext) gjord EXPLICIT för modellen — utan dem gissade den att
  // "Artikel" (SKU:n) var namnkolumnen i förklaringstexter (cowork R5 fynd 2).
  const colName = (i) => (Number.isInteger(i) && i >= 0 && context?.headers?.[i]
    ? context.headers[i].name : null);
  // route/targets FÖRST: listan är lång, och lagd sist (närmast USER TEXT)
  // trängde den undan produkterna — Haiku slutade ge alla kandidater vid
  // tvetydiga produktnamn (eval ambiguitet-tva-produkter, mätt 2026-11-17).
  const ctx = {
    route: typeof context?.route === 'string' ? context.route : null,
    targets: (Array.isArray(context?.targets) && context.targets.length ? context.targets : FALLBACK_TARGETS).slice(0, 40),
    lang: lang === 'en' ? 'en' : 'sv',
    templates: (context?.templates || []).slice(0, 12),
    headers: (context?.headers || []).slice(0, 30),
    nameColumn: colName(context?.nameColIndex),
    priceColumn: colName(context?.priceColIndex),
    products: (context?.products || []).slice(0, 60),
    documentStyles: context?.documentStyles || {},
  };
  const mem = (Array.isArray(memory) ? memory : [])
    .slice(0, 10)
    .map((m) => `- [${m.kind}] ${String(m.content || '').slice(0, 300)}`)
    .join('\n');
  return `CONTEXT:\n${JSON.stringify(ctx)}\n\n${mem ? `MEMORY:\n${mem}\n\n` : ''}USER TEXT:\n${String(text || '').slice(0, 500)}`;
}

// Deterministiska vakter EFTER LLM-svaret — UI-garantier får inte hänga på
// prompt-lydnad. Körs server-side; klienten kör dessutom egna vakter mot
// live-state (templateId finns, rowId finns, target finns).
// Ordgränsad trunkering — en hård slice kapade svar mitt i ord
// ("…valutakonverte") och läckte ut i panelen (cowork R3 fynd 6).
function cutAtWord(s, max) {
  const str = String(s || '');
  if (str.length <= max) return str;
  const cut = str.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max - 40 ? cut.slice(0, lastSpace) : cut) + ' …';
}

export function normalizeProposals(raw, context) {
  const list = Array.isArray(raw?.proposals) ? raw.proposals : [];
  const rowIds = new Set((context?.products || []).map((p) => p.rowId));
  const colIds = new Set((context?.headers || []).map((h) => h.id));
  const tplIds = new Set((context?.templates || []).map((t) => t.id));
  const targets = allowedTargets(context);
  const out = [];
  for (const p of list.slice(0, 3)) {
    if (!p || !ACTION_TYPES.includes(p.type)) continue;
    const n = {
      type: p.type,
      summary: String(p.summary || '').slice(0, 200),
      confidence: Math.min(1, Math.max(0, Number(p.confidence) || 0)),
      templateId: String(p.templateId || ''),
      patch: null,
      rowId: String(p.rowId || ''),
      candidateRowIds: (Array.isArray(p.candidateRowIds) ? p.candidateRowIds : [])
        .map(String).filter((id) => rowIds.size === 0 || rowIds.has(id)).slice(0, 6),
      columnId: String(p.columnId || ''),
      value: String(p.value || '').slice(0, 200),
      name: String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 40),
      target: targets.includes(p.target) ? p.target : '',
      format: p.format === 'share' ? 'share' : 'pdf',
      text: cutAtWord(p.text, 500),
      reason: cutAtWord(p.reason, 300),
    };
    // patchJson → vitlistad patch. Ogiltig JSON ⇒ ingen patch.
    if (p.patchJson) {
      try {
        const parsed = JSON.parse(p.patchJson);
        const patch = {};
        for (const k of DOC_STYLE_KEYS) {
          if (parsed && Object.prototype.hasOwnProperty.call(parsed, k)) patch[k] = parsed[k];
        }
        if (Object.keys(patch).length) n.patch = patch;
      } catch { /* släpp ogiltig patch */ }
    }
    // Referens-vakter: pekar förslaget på något som inte finns → degradera
    // till unknown i stället för att skicka en trasig action till UI:t.
    if (n.type === 'set_template' && tplIds.size && !tplIds.has(n.templateId)) continue;
    if ((n.type === 'update_product' || n.type === 'hide_product') && rowIds.size && n.rowId && !rowIds.has(n.rowId)) continue;
    if ((n.type === 'update_product' || n.type === 'rename_column' || n.type === 'set_column_role') && colIds.size && n.columnId && !colIds.has(n.columnId)) continue;
    if (n.type === 'set_document_style' && !n.patch) continue;
    if (n.type === 'show_me' && !n.target) continue;
    out.push(n);
  }
  return out;
}
