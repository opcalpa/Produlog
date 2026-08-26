// EN sanning om huruvida färgprickarna faktiskt kan ritas.
//
// Kortet `cowork-swatches-on-but-column-unchecked` (Coworks fynd 4, Nordbrenn):
// Inspektorn visade "Color swatches: ON", form, storlek, allt — och inte en
// enda prick syntes. Orsaken låg i en HELT ANNAN meny: fältet Colors var
// obockat under Innehåll → Produktinfo.
//
// Roten är att det finns TVÅ villkor för att en prick ska ritas, och panelen
// kände bara till det ena:
//   1. `ds.colorDotsEnabled !== false`      ← panelens strömbrytare
//   2. en colors-kolumn är VALD i katalogen ← en annan menys kryssruta
// Renderarna (PreviewCards/PreviewGrid) kräver båda. Panelen skrev bara (1)
// och rapporterade bara (1). Ett reglage som säger PÅ när ingenting händer är
// värre än ett reglage som saknas.
//
// Reglerna bor här i stället för i panelen, så att renderaren, panelen och
// vänstermenyn aldrig kan få tre bilder av samma villkor.

/** Index för katalogens färgkolumn, eller null om butiken saknar en. */
export function colorsColumnIndex(headers) {
  const list = Array.isArray(headers) ? headers : [];
  const i = list.findIndex((h) => h?.type === 'colors');
  return i === -1 ? null : i;
}

/**
 * Är färgkolumnen med i katalogen?
 *
 * 🔑 `catalogSelectedColumns === null` betyder AUTO-VALT, inte "inget valt" —
 * och auto-valet tar alltid med colors-kolumner (CatalogPage: "Colour-swatch
 * columns are display data, so always surface them"). Att läsa null som tomt
 * hade fått panelen att varna för ett problem som inte finns på varje ny
 * katalog.
 */
export function colorsColumnSelected(headers, catalogSelectedColumns) {
  const idx = colorsColumnIndex(headers);
  if (idx === null) return false;
  if (catalogSelectedColumns === null || catalogSelectedColumns === undefined) return true;
  return Array.isArray(catalogSelectedColumns) && catalogSelectedColumns.includes(idx);
}

/**
 * Tre lägen panelen behöver kunna skilja på:
 *   'ready'    — kolumnen finns och är vald: reglaget betyder något
 *   'unpicked' — kolumnen finns men är obockad: reglaget ljuger, erbjud "Slå på"
 *   'missing'  — butiken har ingen färgkolumn alls: befintlig hint gäller
 */
export function colorVariantsColumnState(headers, catalogSelectedColumns) {
  if (colorsColumnIndex(headers) === null) return 'missing';
  return colorsColumnSelected(headers, catalogSelectedColumns) ? 'ready' : 'unpicked';
}
