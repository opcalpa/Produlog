// vibeRules.js — deterministisk "smak-hjärna" för grundläget.
//
// Kort: vibe-to-template-rules (strategisk pivot 2026-06-26).
// SKYDDSRÄCKE 2: helt utan LLM → förutsägbart + 0 credits. Detta är
// default-hjärnan dirigenten (generateCatalog) anropar. Den valfria
// LLM-toppingen (vibe-brain-ai-optional) är ett SEPARAT lager ovanpå.
//
// En fri text ("skandinaviskt, dämpat, editorial") mappas till:
//   { templateId, template, adjustments (docStyle-patch), groupHint, reason }
// genom ren nyckelords-poängsättning över de 7 redan färdiga arketyperna.

import { CATALOG_TEMPLATES } from '../data/catalogTemplates';

// Nyckelord per arketyp. Både svenska och engelska — betatestare och
// e-handelsagenter (Fas 5/MCP) skriver i blandade språk. Matchning är
// substring-baserad och skiftlägesokänslig.
const TEMPLATE_KEYWORDS = {
  'nordic-minimal': [
    'skandinav', 'scandi', 'nordic', 'nordisk', 'minimal', 'dämpad', 'dampad',
    'lugn', 'calm', 'ren', 'clean', 'ljus', 'light', 'airy', 'luftig', 'mjuk',
    'soft', 'naturlig', 'natural', 'enkel', 'simple', 'editorial', 'understated',
    'botanisk', 'botanical', 'organisk', 'organic', 'stillsam',
  ],
  'tokyo-precision': [
    'precision', 'teknisk', 'technical', 'kompakt', 'compact', 'tät', 'tat',
    'dense', 'rutnät', 'grid', 'japansk', 'japanese', 'tokyo', 'modern',
    'strukturerad', 'structured', 'spec', 'engineering', 'industri-tech',
    'systematisk', 'systematic',
  ],
  'editorial-red': [
    'djärv', 'djarv', 'bold', 'magasin', 'magazine', 'kraftfull', 'powerful',
    'statement', 'vibrant', 'energisk', 'energetic', 'punchy', 'expressiv',
    'expressive', 'mode', 'fashion', 'färgstark', 'fargstark', 'pop', 'loud',
  ],
  'luxury-noir': [
    'lyx', 'luxury', 'mörk', 'mork', 'dark', 'dramatisk', 'dramatic',
    'premium', 'exklusiv', 'exclusive', 'elegant', 'sofistikerad',
    'sophisticated', 'noir', 'moody', 'opulent', 'glamour', 'glamorous',
    'högklass', 'hogklass', 'high-end', 'lyxig',
  ],
  'warm-sand': [
    'varm', 'warm', 'jordnära', 'jordnara', 'earthy', 'sand', 'beige',
    'mysig', 'cozy', 'terracotta', 'neutral', 'hantverk', 'handmade', 'craft',
    'artisan', 'artisanal', 'rustik', 'rustic', 'lera', 'clay', 'jord',
  ],
  'aesop-clean': [
    'apotek', 'aesop', 'klinisk', 'clinical', 'apothecary', 'pharmacy',
    'hudvård', 'hudvard', 'skincare', 'wellness', 'spa', 'förfinad', 'forfinad',
    'refined', 'apotekarstil', 'kurativ', 'kurerad',
  ],
  'rayon-pro': [
    'professionell', 'professional', 'b2b', 'grossist', 'wholesale',
    'prislista', 'pricelist', 'industriell', 'industrial', 'funktionell',
    'functional', 'trade', 'återförsäljare', 'aterforsaljare', 'sortiment',
    'beställning', 'bestallning', 'order',
  ],
};

// Ortogonala signaler som blir en docStyle-patch ovanpå den valda mallen.
// Helt deterministiska, säkra (skriver bara över ett fåtal layout-/spacing-
// fält). Tomt = ingen justering.
const ADJUSTMENT_RULES = [
  { keys: ['luftig', 'airy', 'spacious', 'rymlig', 'glesare'], patch: { pageMargin: 28 }, label: 'luftigare sidor', labelEn: 'more space on the pages' },
  { keys: ['kompakt', 'compact', 'tät', 'tat', 'dense', 'tight'], patch: { pageMargin: 14 }, label: 'tätare sidor', labelEn: 'tighter pages' },
  { keys: ['tabell', 'table', 'lista', 'list', 'prislista', 'pricelist'], patch: { layout: 'table' }, label: 'produkterna som tabell', labelEn: 'products as a table' },
  { keys: ['kort', 'cards', 'card'], patch: { layout: 'cards' }, label: 'produkterna som kort', labelEn: 'products as cards' },
  { keys: ['rutnät', 'rutnat', 'grid'], patch: { layout: 'grid' }, label: 'produkterna i rutnät', labelEn: 'products in a grid' },
  { keys: ['editorial', 'redaktionell'], patch: { layout: 'editorial' }, label: 'redaktionell layout', labelEn: 'editorial layout' },
];

const DEFAULT_TEMPLATE_ID = 'nordic-minimal';

const norm = (s) => String(s || '').toLowerCase();

// Nyckelordsmatchning per ORD med tillåtna böjningssvansar — ren substring
// träffade inuti sammansättningar och egennamn ("Ljusverket" → 'ljus' →
// mallbyte, cowork R3 fynd 2). Stammen måste börja på ordgräns och det som
// följer måste vara en känd grammatisk ändelse ("ljust", "skandinaviskt",
// "mörkare" ✓ — "ljusverket" ✗). Nycklar med bindestreck/mellanslag
// ("high-end") matchas som tidigare via substring — de är specifika nog.
const INFLECTIONS = new Set([
  '', 't', 'a', 'e', 'n', 'en', 'et', 'er', 'es', 's', 'na', 'are', 'ast',
  'aste', 'isk', 'iskt', 'iska', 'ig', 'igt', 'iga', 'ande', 'ed', 'ing',
  'y', 'orna', 'erna', 'arna',
]);

function matchesKeyword(vibeText, tokens, kw) {
  if (/[^a-zåäöé]/.test(kw)) return vibeText.includes(kw);
  return tokens.some((w) => w === kw || (w.startsWith(kw) && INFLECTIONS.has(w.slice(kw.length))));
}

function tokenize(vibeText) {
  return vibeText.split(/[^a-zåäöé]+/).filter(Boolean);
}

// Poängsätt en mall mot en normaliserad vibe-sträng. Längre nyckelord
// väger tyngre (mer specifika) — "skandinav" > "ren".
function scoreTemplate(templateId, vibeText, tokens) {
  let score = 0;
  const matched = [];
  for (const kw of TEMPLATE_KEYWORDS[templateId] || []) {
    if (matchesKeyword(vibeText, tokens, kw)) {
      score += Math.max(1, Math.round(kw.length / 4));
      matched.push(kw);
    }
  }
  return { score, matched };
}

/**
 * resolveVibe(vibe) — ren, deterministisk, 0 credits.
 * @param {string} vibe  Fri text, t.ex. "skandinaviskt, dämpat, editorial".
 * @returns {{
 *   templateId: string,
 *   template: object,           // hela arketyp-objektet ur CATALOG_TEMPLATES
 *   score: number,
 *   matched: string[],          // matchade nyckelord (för beslutsraden)
 *   adjustments: object,        // docStyle-patch att lägga ovanpå mallen
 *   adjustmentLabels: string[],
 *   reason: string,             // människoläsbar förklaring (beslutsrad)
 * }}
 */
export function resolveVibe(vibe) {
  const vibeText = norm(vibe);
  const tokens = tokenize(vibeText);

  // Välj högst poäng; fallback till default vid 0 matchningar.
  let best = { templateId: DEFAULT_TEMPLATE_ID, score: 0, matched: [] };
  for (const t of CATALOG_TEMPLATES) {
    const r = scoreTemplate(t.id, vibeText, tokens);
    if (r.score > best.score) best = { templateId: t.id, score: r.score, matched: r.matched };
  }

  const template = CATALOG_TEMPLATES.find((t) => t.id === best.templateId)
    || CATALOG_TEMPLATES.find((t) => t.id === DEFAULT_TEMPLATE_ID);

  // Samla deterministiska justeringar.
  const adjustments = {};
  const adjustmentLabels = [];
  const adjustmentLabelsEn = [];
  for (const rule of ADJUSTMENT_RULES) {
    if (rule.keys.some((k) => matchesKeyword(vibeText, tokens, k))) {
      Object.assign(adjustments, rule.patch);
      adjustmentLabels.push(rule.label);
      adjustmentLabelsEn.push(rule.labelEn);
    }
  }

  const reason = best.score > 0
    ? `Valde ${template.name} för "${vibe}" (matchade: ${best.matched.join(', ')})`
    : `Valde ${template.name} som standard — ingen tydlig vibe-träff i "${vibe || '(tom)'}"`;

  return {
    templateId: template.id,
    template,
    score: best.score,
    matched: best.matched,
    adjustments,
    adjustmentLabels,
    adjustmentLabelsEn,
    reason,
  };
}

export { TEMPLATE_KEYWORDS, ADJUSTMENT_RULES, DEFAULT_TEMPLATE_ID };
