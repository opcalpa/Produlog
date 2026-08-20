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

export function conductorCommand(text, context = {}, lang = 'en') {
  const s = String(text || '').trim();
  if (!s) return null;
  if (!(BUILD_EN.test(s) || BUILD_SV.test(s)) || !CATALOG.test(s)) return null;

  const sv = lang === 'sv';

  // Build-from-scratch guard (skiva 2): the conductor designs the CURRENT table.
  // With no products yet there's nothing to build — designExistingCatalog would
  // just style an empty catalog. Instead, honestly point to the two real ways to
  // get data in (import a file, or start from an example); the command then works
  // on the next try. context.products is the row list from buildAgentContext;
  // null (context absent, e.g. tests) skips the guard and keeps back-compat.
  const rowCount = Array.isArray(context.products) ? context.products.length : null;
  if (rowCount === 0) {
    return {
      id: 'conductor_needs_data',
      source: 'rules',
      action: { type: 'answer' },
      summary: sv
        ? 'Gärna — men det finns inga produkter än. Importera en CSV/Excel eller börja från ett exempel, säg sedan "bygg katalogen" igen så designar jag hela.'
        : 'Happy to — but there are no products yet. Import a CSV/Excel or start from an example, then say "build the catalog" again and I\'ll design the whole thing.',
    };
  }

  let vibe = '';
  const m = s.match(VIBE_AFTER);
  if (m) vibe = m[1].trim().replace(/[.!?]+$/, '');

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
