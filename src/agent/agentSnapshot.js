// agentSnapshot.js — composite ångra-punkt för Assistenten (Fas 0).
//
// getCatalogSnapshot() täcker BARA designen (documentStyles/specialPages/
// pageOrder/overrides) — produktdata bor i useTableStore och varumärket i
// useProfileStore. Assistenten kan röra alla tre, så hennes ångra-punkt är
// en komposit över exakt de skivor hennes actions kan skriva till.
//
// SKYDDSRÄCKE 1: läser via getState() och återställer ENBART via befintliga
// publika actions (loadCatalogState, setHeaders/setRows, setField,
// setBrandColors, setBrandLogo). Inga nya skrivvägar.

import useCatalogPageStore from '../store/useCatalogPageStore';
import useTableStore from '../store/useTableStore';
import useProfileStore from '../store/useProfileStore';

// Profilfält som Fas 0-actions kan ändra (set_brand / generate_catalog).
const PROFILE_FIELDS = ['brandName', 'companyName', 'brandStory'];

export function captureAgentSnapshot() {
  const catalog = useCatalogPageStore.getState().getCatalogSnapshot();
  const table = useTableStore.getState();
  const profile = useProfileStore.getState();
  return {
    catalog,
    table: JSON.parse(JSON.stringify({ headers: table.headers, rows: table.rows })),
    profile: {
      fields: Object.fromEntries(PROFILE_FIELDS.map((f) => [f, profile[f]])),
      brandColors: JSON.parse(JSON.stringify(profile.brandColors || [])),
      brandLogo: profile.brandLogo || '',
    },
  };
}

export function restoreAgentSnapshot(snap) {
  if (!snap) return;
  const catalog = useCatalogPageStore.getState();
  const table = useTableStore.getState();
  const profile = useProfileStore.getState();
  if (snap.catalog) catalog.loadCatalogState(snap.catalog);
  if (snap.table) {
    table.setHeaders(JSON.parse(JSON.stringify(snap.table.headers)));
    table.setRows(JSON.parse(JSON.stringify(snap.table.rows)));
  }
  if (snap.profile) {
    for (const [f, v] of Object.entries(snap.profile.fields || {})) profile.setField(f, v);
    profile.setBrandColors(JSON.parse(JSON.stringify(snap.profile.brandColors || [])));
    if ((profile.brandLogo || '') !== (snap.profile.brandLogo || '')) {
      if (snap.profile.brandLogo) profile.setBrandLogo(snap.profile.brandLogo);
      else profile.clearBrandLogo();
    }
  }
}
