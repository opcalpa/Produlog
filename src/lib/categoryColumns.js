// EN definition av "vilka kolumner är kategorikolumner".
//
// Bakgrunden: samma `/category|kategori/i`-regex på kolumnNAMNET låg utspridd
// på ett dussin ställen. Fyra av dem hade ingen roll- eller typ-vakt alls, så
// en kategorikolumn vars namn inte råkade innehålla ordet — "Rum", "Serie",
// "Familj" — var osynlig för produktväljaren, gruppera-efter,
// kategorifiltreringen och TOC:ens sidkarta. Etiketterna lästes samtidigt ur
// ROLLEN, så koden var oense med sig själv om vad en kategorikolumn är.
//
// Prioritetsordningen här är inte påhittad: den är lyft ur deriveCategories.js,
// som redan gjorde rätt. Roll först (den moderna, explicita taggen), sedan
// kolumntyp, sist namnet som legacy-fallback för kataloger som aldrig taggats.
//
// 🔑 Ordningen är också skyddet mot regressioner: för en kanoniskt namngiven
// kolumn ("Category Main") ger roll-vägen och namn-vägen samma svar, så
// befintliga kataloger renderar identiskt. Det som ÄNDRAS är bara att
// rolltaggade kolumner med fria namn slutar försvinna.

import { CATEGORY_ROLES } from './categoryLevels';

/** Är kolumnen en kategorikolumn? Roll → typ → namn, i den ordningen. */
export function isCategoryColumn(header, { hasRoleTagged = false, hasTyped = false } = {}) {
  if (!header) return false;
  if (CATEGORY_ROLES.includes(header.role)) return true;
  // Så fort NÅGON kolumn är rolltaggad är rollerna sanningen — då får ett
  // namn som råkar innehålla "kategori" inte smyga in en extra kolumn.
  if (hasRoleTagged) return false;
  if (hasTyped) return header.type === 'category';
  return /category|kategori/i.test(header.name || '');
}

/**
 * Kategorikolumnerna i tabellordning, som [{ header, index }].
 * Rolltaggade sorteras efter nivå (category-1 före category-2) oavsett hur
 * användaren dragit runt kolumnerna i tabellvyn.
 */
export function categoryColumnsOf(headers = []) {
  const all = headers.map((header, index) => ({ header, index }));
  const roleTagged = all.filter(({ header }) => CATEGORY_ROLES.includes(header.role));
  if (roleTagged.length > 0) {
    return roleTagged.sort(
      (a, b) => CATEGORY_ROLES.indexOf(a.header.role) - CATEGORY_ROLES.indexOf(b.header.role)
    );
  }
  const hasTyped = headers.some((h) => h.type === 'category');
  return all.filter(({ header }) => isCategoryColumn(header, { hasTyped }));
}

/** Index för den FÖRSTA kategorikolumnen, eller -1. */
export function categoryColumnIndex(headers = []) {
  const cols = categoryColumnsOf(headers);
  return cols.length ? cols[0].index : -1;
}
