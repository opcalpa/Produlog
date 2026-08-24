// Nycklarna för per-kategori-metadata (`categoryDescriptions` / `categoryImages`).
//
// BAKGRUNDEN (lager 2 av role-based-category-detection): nycklarna var
// `${kolumnNAMN}::${värde}` — "Category Main::Bedroom". Det band metadatan till
// en sträng användaren äger, så varje omdöpning krävde en migrering, och missade
// man den orphanades bilder och beskrivningar TYST. Det var precis den skadan
// namnlåset infördes för att förhindra, och låset i sin tur är skälet till att
// kolumnnamn inte fick vara fria ("Rum", "Serie", "Familj").
//
// Roll-tagg är den stabila identiteten: `category-1` byter inte namn när
// användaren döper om kolumnen. Så en rolltaggad kolumns metadata nycklas på
// rollen och överlever varje omdöpning utan migrering — vilket gör att låset kan
// tas bort helt (lager 3).
//
// Kolumner UTAN roll (legacy-kataloger som aldrig taggats) behåller
// namn-nyckeln. Därför är detta additivt: befintlig data fortsätter matcha.
//
// `@`-prefixet gör de två formerna omöjliga att förväxla. En kolumn kan heta
// "category-1", men ingen kolumn heter "@category-1".

import { isCategoryRole } from './categoryLevels';

export const ROLE_KEY_PREFIX = '@';

/** Nyckeln för en kategori: roll-nycklad när kolumnen är rolltaggad, annars namn. */
export function categoryMetaKey(header, value) {
  if (!header) return `::${value}`;
  return isCategoryRole(header.role)
    ? `${ROLE_KEY_PREFIX}${header.role}::${value}`
    : `${header.name}::${value}`;
}

/** Byter prefix på alla nycklar som börjar med `from::` → `to::`. Rör inget annat. */
export function rekeyPrefix(map, fromPrefix, toPrefix) {
  if (!map || fromPrefix === toPrefix) return { map: map || {}, changed: false };
  const from = `${fromPrefix}::`;
  const out = {};
  let changed = false;
  for (const [k, v] of Object.entries(map)) {
    if (k.startsWith(from)) {
      out[`${toPrefix}::${k.slice(from.length)}`] = v;
      changed = true;
    } else {
      out[k] = v;
    }
  }
  return { map: out, changed };
}

/**
 * Engångsmigrering av lagrad metadata: namn-nycklar → roll-nycklar för varje
 * kolumn som ÄR rolltaggad. Idempotent (redan roll-nycklade poster rörs inte)
 * och icke-destruktiv (okända nycklar bärs över orörda), så den kan köras vid
 * varje hydrering — från IDB, från molnet, från en delad katalog.
 *
 * Returnerar { categoryDescriptions, categoryImages, changed }.
 */
export function migrateStoredMetaKeys(headers = [], { categoryDescriptions = {}, categoryImages = {} } = {}) {
  let descs = categoryDescriptions || {};
  let imgs = categoryImages || {};
  let changed = false;
  for (const h of headers || []) {
    if (!isCategoryRole(h?.role) || !h.name) continue;
    const to = `${ROLE_KEY_PREFIX}${h.role}`;
    const d = rekeyPrefix(descs, h.name, to);
    const i = rekeyPrefix(imgs, h.name, to);
    descs = d.map; imgs = i.map;
    changed = changed || d.changed || i.changed;
  }
  return { categoryDescriptions: descs, categoryImages: imgs, changed };
}
