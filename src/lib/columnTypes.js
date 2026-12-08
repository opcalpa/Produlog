// EN lista över kolumnsorter (kort tbl-column-types-one-list, UX-rond 2026-12-07).
// Plusmenyn, kolumnens ⋯-meny, formulärvyn, rubrikens ikon och radpanelens etikett
// läser härifrån. Förut fanns tre listor som visade olika sorter (Färger saknades i
// plusmenyn, Samling i ⋯-menyn) och panelen skrev typen rått ("colors").
import { isCategoryRole } from './categoryLevels';
import { isCollectionRole } from './collectionColumns';
import { isAccessoryRole } from './accessoryColumns';

// `role`: sorten är en roll på en textkolumn, inte en datatyp.
// Ordningen är plusmenyns, så att båda menyerna visar sorterna i samma ordning
// (kontrollkörningen 2026-12-08 såg två ordningar och två ord för pris).
export const COLUMN_TYPES = [
  { id: 'text', label: 'columnTypeText', glyph: 'T' },
  { id: 'number', label: 'columnTypeNumber', glyph: '#' },
  { id: 'price', label: 'columnTypePrice', glyph: '#' },
  { id: 'category', label: 'columnTypeCategory', glyph: '◇', role: true },
  { id: 'collection', label: 'columnTypeCollection', glyph: '◈', role: true },
  { id: 'accessory', label: 'columnTypeAccessory', glyph: '⊕', role: true },
  { id: 'image-library', label: 'columnTypeImage', glyph: '▦', img: true },
  { id: 'date', label: 'columnTypeDate', glyph: '◔' },
  { id: 'colors', label: 'columnTypeColors', glyph: '●' },
];

const BY_ID = Object.fromEntries(COLUMN_TYPES.map((c) => [c.id, c]));

/** Sorten en kolumn visas som: rollen vinner, äldre `image` räknas som bild. */
export function columnTypeIdOf(header) {
  const role = header?.role;
  if (isCategoryRole(role)) return 'category';
  if (isCollectionRole(role)) return 'collection';
  if (isAccessoryRole(role)) return 'accessory';
  const type = header?.type === 'image' ? 'image-library' : header?.type;
  return BY_ID[type] ? type : 'text';
}

export function columnTypeOf(header) {
  return BY_ID[columnTypeIdOf(header)];
}

/** Sorter en tabellkolumn kan skapas som i formulärvyns "Ny kolumn" (bara datatyper). */
export const FORM_NEW_COLUMN_TYPES = ['text', 'number', 'price', 'date', 'colors'];
