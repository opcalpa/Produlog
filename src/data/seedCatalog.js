// Shared engine that turns a demo seed into the catalog-page store patch
// (documentStyles + specialPages + pageOrder). ONE engine, two callers:
//   1. useWorkspaceStore.enterGuestMode()      → guest /demo (ephemeral)
//   2. useWorkspaceStore.loadSampleIntoWorkspace() → a member's own account
// Pure: no store access, no imports of the stores/templates — the caller
// injects the current base state + the resolved template + mapper. This keeps
// the guest path byte-identical to its old inline logic while letting a
// logged-in member instantiate the SAME finished catalog into their workspace.

export function buildSeedDocAndPages(
  seed,
  { baseDocumentStyles, baseSpecialPages, basePageOrder, template, mapTemplateToDocumentStyles }
) {
  // Build a COMPLETE documentStyles: start from the store's current defaults,
  // layer the seed's templateId (via the proven mapTemplateToDocumentStyles so
  // no keys go missing), then any explicit per-seed doc overrides.
  let documentStyles = { ...baseDocumentStyles };
  if (template && mapTemplateToDocumentStyles) {
    documentStyles = { ...documentStyles, ...mapTemplateToDocumentStyles(template), templateId: template.id };
  }
  if (seed.catalog?.documentStyles) {
    documentStyles = { ...documentStyles, ...seed.catalog.documentStyles };
  }

  // Merge per page (not replace) so a seed can set e.g. just the front cover's
  // heroImage without wiping the other special pages the base already set up.
  const specialPages = { ...(baseSpecialPages || {}) };
  if (seed.catalog?.specialPages) {
    for (const [pid, patch] of Object.entries(seed.catalog.specialPages)) {
      specialPages[pid] = { ...(specialPages[pid] || {}), ...patch };
    }
  }

  return {
    documentStyles,
    specialPages,
    pageOrder: seed.catalog?.pageOrder || basePageOrder,
  };
}
