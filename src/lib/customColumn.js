// Kort custom-edition-column: which rows are custom editions, as DATA in the
// customer's own sheet (survives CSV export, another account, a cleared browser).
// The value is the customer's name, not yes/no: an empty cell = not custom, so a
// yes/no filter comes for free and the row says who it is for.
// Detected by ROLE, never by name (same rule as collectionColumns.js). The name is
// a fixed English string: it is a persisted data key.
export const CUSTOM_ROLE = 'custom-edition';
export const CUSTOM_COLUMN_NAME = 'Custom';

export function isCustomRole(role) {
  return role === CUSTOM_ROLE;
}

export function customColumnIndex(headers) {
  return (headers || []).findIndex((h) => isCustomRole(h?.role));
}
