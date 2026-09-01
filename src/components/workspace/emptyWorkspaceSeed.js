// Seed a fresh workspace's localStorage cache with empty (but valid)
// store shapes so the Zustand stores don't fall back to the first-install
// sample data on reload.
//
// We keep the default column scaffolding for the product table (otherwise
// the table renders unusably empty) but zero rows.
//
// 🔑 KATALOGNYCKELN SEEDAS INTE — och det är hela poängen.
//
// Fram till 2026-09-01 skrev vi `{ specialPages: {}, pageOrder: [] }` här.
// `useCatalogPageStore.loadFromStorage()` gör `stored?.pageOrder ?? defaults`,
// och ett TOMT objekt är inte nullish — så defaulterna hoppades över och varje
// nytt varumärke fick en katalog utan `__data_pages__` i sidordningen och utan
// en enda specialsida. Mätt symptom (Calle, nystartat varumärke + URL-import):
// katalogen helt tom, INGA produktsidor hur många produkter tabellen än hade,
// och ingen framsida att tända. Importen var oskyldig — den fyllde tabellen
// korrekt; katalogen hade bara ingen sidordning att rendera in i.
//
// `createCatalog` (useCatalogsStore) har gjort rätt hela tiden och förklarar
// varför i sin egen kommentar: skriv INGET för katalognyckeln, så hydrerar
// storen sina defaults (standardsidorna + den delade data-sidposten) och en ny
// katalog öppnas som en ren standardkatalog som visar varumärkets produkter.
// De två vägarna sa emot varandra; nu gör de likadant.
//
// Sample-data-risken i rubriken gäller TABELLEN, inte katalogen: katalogstorens
// defaults innehåller ingen exempeldata, bara tomma standardsidor.

import { BASE_KEYS } from '../../lib/workspaceKey';
import { defaultHeaders } from '../../data/sampleData';

export function seedEmptyWorkspace(teamId) {
  if (!teamId) return;
  const prefix = `ws-${teamId}-`;

  const writes = {
    [BASE_KEYS.table]: {
      headers: defaultHeaders,
      rows: [],
      categoryImages: {},
      categoryDescriptions: {},
    },
    [BASE_KEYS.images]: { folders: [] },
    // BASE_KEYS.catalog: MEDVETET UTELÄMNAD — se kommentaren överst.
    [BASE_KEYS.profile]: {},
    [BASE_KEYS.categoryExtraColumns]: [],
    [BASE_KEYS.categoryExtraData]: {},
    [BASE_KEYS.brandKits]: [],
  };

  for (const [baseKey, value] of Object.entries(writes)) {
    try {
      localStorage.setItem(prefix + baseKey, JSON.stringify(value));
    } catch {
      // quota or serialization — ignore, worst case is sample fallback
    }
  }
}
