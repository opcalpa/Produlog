// P1a images-as-roles-pipeline: helpers that resolve catalog image-role
// columns from documentStyles. The canonical (new) fields are:
//   - documentStyles.imageRoleColumns: string[]            (declared roles, in render order)
//   - documentStyles.imageRoleColumnPositions: Record<role, number>  (position among data cols)
//
// Backwards compat for catalogs saved before P1a:
//   - documentStyles.catalogImageRole: string              → maps to [catalogImageRole]
//   - documentStyles.imageColumnPosition: number           → first role inherits, rest default 0
//
// "Active image library" (hasActiveImages) means at least one product- or
// category-image folder is selected. When the new fields are absent AND the
// legacy singular field is absent AND the library is active, we default to
// ['main'] so the catalog still renders the implicit hero column.

export function hasActiveImageLibrary(productImageType, categoryImageType) {
  const p = Array.isArray(productImageType)
    ? productImageType.length
    : (productImageType ? 1 : 0);
  const c = Array.isArray(categoryImageType)
    ? categoryImageType.length
    : (categoryImageType ? 1 : 0);
  return p > 0 || c > 0;
}

export function resolveImageRoleColumns(documentStyles, hasActiveImages) {
  if (Array.isArray(documentStyles?.imageRoleColumns)) {
    return documentStyles.imageRoleColumns;
  }
  if (documentStyles?.catalogImageRole) {
    return [documentStyles.catalogImageRole];
  }
  return hasActiveImages ? ['main'] : [];
}

export function resolveImageRoleColumnPositions(documentStyles, imageRoleColumns) {
  if (documentStyles?.imageRoleColumnPositions) {
    return documentStyles.imageRoleColumnPositions;
  }
  const legacyPos = documentStyles?.imageColumnPosition ?? 0;
  const out = {};
  imageRoleColumns.forEach((r, i) => {
    out[r] = i === 0 ? legacyPos : 0;
  });
  return out;
}

/**
 * Returns the hero role for layouts that render a single image (Cards).
 * = first entry in imageRoleColumns, or null if no roles are declared.
 */
export function heroRoleFor(documentStyles, hasActiveImages) {
  const roles = resolveImageRoleColumns(documentStyles, hasActiveImages);
  return roles[0] || null;
}

/**
 * Bildroller som ska ritas som egna kolumner, utan dem som redan bärs av en
 * VALD bildkolumn i datat med samma roll.
 *
 * 🔑 EN REGEL, TVÅ LÄSARE (mätt 2026-12-11, sandqvist.com i tabellmallen): listan
 * Produktinfo hoppade över rollen "main" när datakolumnen "Bild" (imageRole main)
 * var vald, men tabellen ritade båda. Samma bild två gånger, och listan visade
 * bara en rad. Listan och tabellen läser nu samma funktion.
 *
 * @param {string[]} roles            deklarerade roller (resolveImageRoleColumns)
 * @param {object[]} headers          tabellens kolumner
 * @param {number[]} selectedColumns  valda kolumnindex
 * @returns {string[]}
 */
export function imageRolesNotCoveredByData(roles = [], headers = [], selectedColumns = []) {
  const covered = new Set();
  for (const ci of selectedColumns || []) {
    const h = headers[ci];
    if (h?.type === 'image-library' && h.imageRole) covered.add(h.imageRole);
  }
  return roles.filter((r) => !covered.has(r));
}
