// Katalogen äger sitt kolumnval (Calle 2026-11-16: "tanken är ju att man kan
// spara en viss katalog med vissa kolumn- och produktval, och snabbt öppna i
// dessa"). Kort `catalog-owns-its-columns`.
//
// Före: vilka kolumner korten visar (`catalogSelectedColumns`) låg i
// useUiPrefsStore, alltså per arbetsyta och inte per katalog. Lade man till
// Storlek i Pine Hollow-katalogen fick alla kataloger storlek; valde man
// "Pris EUR" i stället för "Pris SEK" blev alla kataloger EUR. Och valet följde
// aldrig med i delningslänken (snapshoten bar det inte), så en mottagare såg
// automatiskt valda fält.
//
// Nu: valet sparas i katalogens dokument som kolumnernas ID:n
// (`documentStyles.selectedColumnIds`). ID:n, inte platser: en kolumn som
// flyttas i tabellen flyttar inte i en katalog som inte är öppen. Den levande
// läsningen är oförändrad (uiPrefs, i platser) så att alla befintliga läsare
// fungerar; den här modulen håller de två lika:
//   - hydrate: dokumentet → uiPrefs (vid start, i delningsvyn, efter ångra)
//   - mirror:  uiPrefs → dokumentet (varje gång valet ändras)
// Priset följer valet av sig själv: korten tar den första priskolumnen bland
// de valda, så "Pris EUR" ikryssad och "Pris SEK" urkryssad = en EUR-katalog.

import useUiPrefsStore from '../store/useUiPrefsStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useTableStore from '../store/useTableStore';

/** Platser → ID:n. null (automatiskt val) förblir null. */
export function idsFromIndices(headers, indices) {
  if (!Array.isArray(indices)) return null;
  return indices.map((i) => headers?.[i]?.id).filter(Boolean);
}

/** ID:n → platser i tabellen som den ser ut nu. Borttagna kolumner faller bort. */
export function indicesFromIds(headers, ids) {
  if (!Array.isArray(ids)) return null;
  const pos = new Map((headers || []).map((h, i) => [h?.id, i]));
  return ids.map((id) => pos.get(id)).filter((i) => i != null);
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
let hydrating = false;

/**
 * Läs katalogens eget val in i den levande läsningen. Saknar katalogen ett
 * eget val (skapad före 2026-11-16) adopteras det som visas nu, så inget
 * ändras på skärmen och katalogen äger valet från och med nu.
 */
export function hydrateSelectedColumns({ readOnly = false } = {}) {
  const { headers } = useTableStore.getState();
  const ds = useCatalogPageStore.getState().documentStyles || {};
  if (!('selectedColumnIds' in ds)) {
    if (readOnly) return; // en mottagare skriver aldrig i ägarens katalog
    const current = useUiPrefsStore.getState().catalogSelectedColumns;
    useCatalogPageStore.getState().setDocumentStyle({ selectedColumnIds: idsFromIndices(headers, current) });
    return;
  }
  const next = indicesFromIds(headers, ds.selectedColumnIds);
  if (same(next, useUiPrefsStore.getState().catalogSelectedColumns)) return;
  hydrating = true;
  try {
    // Delningsvyn: bara minnet. Mottagarens egna inställningar på disk rörs inte.
    if (readOnly) useUiPrefsStore.setState({ catalogSelectedColumns: next });
    else useUiPrefsStore.getState().setPref('catalogSelectedColumns', next);
  } finally { hydrating = false; }
}

let installed = false;
/** Spegla varje ändring av valet in i katalogens dokument. Installeras en gång. */
export function installSelectedColumnsMirror() {
  if (installed) return;
  installed = true;
  useUiPrefsStore.subscribe((s, prev) => {
    if (hydrating || s.catalogSelectedColumns === prev.catalogSelectedColumns) return;
    const { headers } = useTableStore.getState();
    const ids = idsFromIndices(headers, s.catalogSelectedColumns);
    const ds = useCatalogPageStore.getState().documentStyles || {};
    if (same(ids, ds.selectedColumnIds)) return;
    useCatalogPageStore.getState().setDocumentStyle({ selectedColumnIds: ids });
  });
}
