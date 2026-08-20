// conductorCommand.js — the in-chat entry to the conductor.
//
// Pure matcher: "build / design / generate my catalog [as <vibe>]" → a
// generate_catalog envelope (same shape commandRules emits). Kept out of the
// big deterministic router so the router stays untouched; run BEFORE it in
// AssistantWidget.send(). The envelope applies via applyProposals →
// designExistingCatalog (design half only, reversible).
//
// Deterministic, 0 credits. The extracted vibe just feeds resolveVibe, which
// keyword-scores and defaults gracefully, so a loose match degrades to a
// sensible template rather than an error.

const BUILD_EN = /\b(build|generate|create|design|assemble|produce)\b/i;
const BUILD_SV = /\b(bygg|generera|skapa|designa|montera)\b/i;
const CATALOG = /\b(catalog|catalogue|lookbook|katalog)/i;

// "… as/like/into warm editorial linen" / "… som varmt redaktionellt" — the
// clearest "in the style of" connectors only, to avoid grabbing noise.
const VIBE_AFTER = /\b(?:as|like|into|som)\s+(.+)$/i;

export function conductorCommand(text, _context = {}, lang = 'en') {
  const s = String(text || '').trim();
  if (!s) return null;
  if (!(BUILD_EN.test(s) || BUILD_SV.test(s)) || !CATALOG.test(s)) return null;

  let vibe = '';
  const m = s.match(VIBE_AFTER);
  if (m) vibe = m[1].trim().replace(/[.!?]+$/, '');

  const sv = lang === 'sv';
  const vibeLabel = vibe || (sv ? 'en passande stil' : 'a fitting style');
  return {
    id: 'generate_catalog',
    source: 'rules',
    summary: sv
      ? `Bygg hela katalogen — ${vibeLabel}`
      : `Build the whole catalog — ${vibeLabel}`,
    reason: sv
      ? 'Väljer mall, färgroller och gruppering åt dig i ett svep — utifrån din nuvarande data. Finjustera allt efteråt (och ångra).'
      : 'I pick the template, colour roles and grouping in one pass — from your current data. Fine-tune everything after (and undo).',
    action: { type: 'generate_catalog', vibe },
  };
}
