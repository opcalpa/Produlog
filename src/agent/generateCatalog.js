// generateCatalog.js — dirigentens store-adapter + bekvämlighets-entry.
//
// Kort: agent-conductor-core (strategisk pivot 2026-06-26).
// buildCatalogPlan() (separat fil) gör allt RENT arbete. Här lever den
// ENDA biten som skriver till appens tillstånd — och den gör det BARA via
// befintliga publika store-actions.
//
// SKYDDSRÄCKE 1 (ADDITIVT, ALDRIG DESTRUKTIVT): ingen ny datamodell, ingen
// parallell renderare. Vi anropar samma importData / setDocumentStyle /
// setBrandColors som det manuella läget redan använder. Efter generering
// står användaren i dagens vanliga editor — manuellt läge är orört.
// SKYDDSRÄCKE 2: deterministisk, 0 credits. Ingen LLM här.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import { buildCatalogPlan } from './buildCatalogPlan';
import { mirrorCsvImagesToLibrary } from '../utils/mirrorCsvImages';

export { buildCatalogPlan };

/**
 * applyCatalogPlan(plan) — skriver en katalogplan till appens stores via
 * publika actions. Returnerar en katalog-snapshot (samma form som
 * getCatalogSnapshot/loadCatalogState använder).
 *
 * Varje skrivning är vaktad: saknas data hoppas den över (additivt).
 */
export function applyCatalogPlan(plan) {
  if (!plan) return null;
  const table = useTableStore.getState();
  const catalog = useCatalogPageStore.getState();
  const profile = useProfileStore.getState();

  // 1. Produktdata → tabellen (samma action som manuell import).
  if (Array.isArray(plan.headers) && Array.isArray(plan.rows)) {
    table.importData(plan.headers, plan.rows);
    // Spegla bild-URL-celler (Shopify/Woo-CSV) till bildbiblioteket — samma steg
    // båda MANUELLA vägarna redan kör (OnboardingWizard/TablePage). Utan det
    // renderar den snabbaste, mest promotade generate-dörren en BILDLÖS katalog,
    // eftersom renderaren löser produktbilder enbart ur biblioteket. Additivt,
    // best-effort (try/catch precis som manuella vägen).
    try { mirrorCsvImagesToLibrary(plan.headers, plan.rows); } catch { /* ignore */ }
  }

  // 2. Mall-stilar → katalogens documentStyles (shallow-merge i storen).
  if (plan.documentStyles) {
    catalog.setDocumentStyle(plan.documentStyles);
  }

  // 3. Varumärke → profil-storen (bara satta fält).
  const brand = plan.brand || {};
  if (brand.brandName) profile.setField('brandName', brand.brandName);
  if (brand.companyName) profile.setField('companyName', brand.companyName);
  if (brand.story) profile.setField('brandStory', brand.story);
  if (Array.isArray(brand.colors) && brand.colors.length) profile.setBrandColors(brand.colors);
  if (brand.logo) profile.setBrandLogo(brand.logo);

  return useCatalogPageStore.getState().getCatalogSnapshot();
}

/**
 * generateCatalog({ csv, vibe, brandProfile }) — hela dirigenten.
 * Bygger en plan (rent) och applicerar den (via publika actions).
 *
 * @returns {{ plan: object, snapshot: object, decisions: object[] }}
 */
export function generateCatalog(input) {
  const plan = buildCatalogPlan(input);
  const snapshot = applyCatalogPlan(plan);
  return { plan, snapshot, decisions: plan.decisions };
}

export default generateCatalog;
