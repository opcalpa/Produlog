// Molnet möter det lokala vid start (App.jsx). Rena funktioner, testade i
// tests/unit/cloudMerge.test.js.
//
// Två hål som UX-ronden 2026-12-07 mätte (korten `cloud-profile-merge-keeps-brand`
// och `cloud-table-load-drops-collection-meta`):
//   1. Profilen fylldes bara där det lokala var TOMT (`!state[k]`). Men färgerna
//      föds som platshållarpaletten och listorna som [] / {}, och de räknas som
//      ifyllda: på en ny dator kom varumärkets färger, typsnitt och kontakter
//      aldrig tillbaka, och första sparningen skrev platshållarna till molnet.
//   2. Tabellen lade bara in fyra fält ur molnet medan sparningen skriver sex, så
//      kollektionernas bilder och texter sparades tomma vid första ändringen.
import { isPlaceholderPalette, brandFieldOfProfileKey, USER } from './brandSources';

/** Är det lokala värdet bara det profilen föds med (ingen har valt det)? */
export function isProfileDefault(key, value) {
  if (value === undefined || value === null || value === '') return true;
  if (key === 'brandColors') return isPlaceholderPalette(value);
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
}

const COLOUR_WORDS = ['paper', 'text', 'accent', 'heading'];

function claimedByUser(key, fieldSources = {}) {
  if (key === 'brandColors') return COLOUR_WORDS.some((w) => fieldSources[w] === USER);
  const word = brandFieldOfProfileKey(key);
  return !!word && fieldSources[word] === USER;
}

/**
 * Det som ska skrivas in i profilen: molnets värde för varje fält där det lokala
 * fortfarande är förvalet och användaren inte själv satt det. Ett tomt objekt
 * betyder att inget ska skrivas (och inget ska sparas).
 */
export function mergeCloudProfile(local = {}, cloud = {}) {
  const patch = {};
  if (!cloud || typeof cloud !== 'object') return patch;
  const fieldSources = local.brandFieldSources || {};
  for (const [k, v] of Object.entries(cloud)) {
    if (typeof local[k] === 'function') continue;
    if (isProfileDefault(k, v)) continue; // molnet har inget att ge
    if (!isProfileDefault(k, local[k])) continue; // det lokala är någons val
    if (claimedByUser(k, fieldSources)) continue;
    patch[k] = v;
  }
  return patch;
}

/** Fälten tabellen sparar (useTableStore persist). Molnvägen läser samma lista. */
export const TABLE_PERSIST_KEYS = Object.freeze([
  'headers', 'rows', 'categoryImages', 'categoryDescriptions', 'collectionImages', 'collectionDescriptions',
]);

/** Tabellens läge ur en molnrad, med vart och ett av fälten som sparas. */
export function tableStateFromCloud(data = {}) {
  return {
    headers: data.headers,
    rows: data.rows || [],
    categoryImages: data.categoryImages || {},
    categoryDescriptions: data.categoryDescriptions || {},
    collectionImages: data.collectionImages || {},
    collectionDescriptions: data.collectionDescriptions || {},
  };
}
