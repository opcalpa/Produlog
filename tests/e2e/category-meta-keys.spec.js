import { test, expect } from './fixtures';

// Lager 2+3 av role-based-category-detection, som regressionsvakt.
//
// Kategorikolumners namn var LÅSTA. Skälet var att per-kategori-metadata
// (`categoryDescriptions` / `categoryImages`) nycklades på `${namn}::${värde}`:
// en omdöpning orphanade bilder och beskrivningar TYST, och fick dessutom varje
// namn-baserad detektering nedströms att tappa kolumnen, så kategorifiltret
// slutade filtrera. Låset var alltså ett plåster på att identiteten satt i en
// sträng användaren äger.
//
// Nu sitter identiteten i ROLLEN (`@category-1::Bedroom`). Testet vaktar båda
// halvorna: att gammal namn-nycklad data MIGRERAS utan att tappas, och att en
// omdöpning inte längre gör någon skada. Faller något här är låset i praktiken
// tillbaka — och det märks annars först när en användares kategoribilder är
// borta.

test('kategori-metadata överlever omdöpning och migreras från namn-nycklar', async ({ page }) => {
  await page.goto('/demo');
  await expect.poll(() => page.evaluate(() => document.readyState), { timeout: 20_000 }).toBe('complete');

  const result = await page.evaluate(async () => {
    const { migrateStoredMetaKeys, categoryMetaKey } = await import('/src/lib/categoryMetaKeys.js');
    const { deriveCategories } = await import('/src/utils/deriveCategories.js');
    const { categoryColumnsOf } = await import('/src/lib/categoryColumns.js');
    const { default: useTableStore } = await import('/src/store/useTableStore.js');

    const headers = [
      { id: 'h0', name: 'Name', type: 'text' },
      { id: 'h1', name: 'Category Main', role: 'category-1', type: 'text' },
      { id: 'h2', name: 'Material', type: 'text' },
    ];

    // — MIGRERING av data som lagrats med den gamla namn-nyckeln —
    const migrated = migrateStoredMetaKeys(headers, {
      categoryDescriptions: { 'Category Main::Bedroom': 'Sovrum', 'Material::Ek': 'legacy' },
      categoryImages: { 'Category Main::Bedroom': 'sov.jpg' },
    });

    // — OMDÖPNING via storen (vägen namnlåset blockerade) —
    useTableStore.setState({
      headers,
      rows: [
        { id: 'r1', cells: ['Säng', 'Bedroom', 'Ek'] },
        { id: 'r2', cells: ['Pall', 'Bedroom', 'Ek'] },
      ],
      categoryDescriptions: migrated.categoryDescriptions,
      categoryImages: migrated.categoryImages,
    });
    const wrote = useTableStore.getState().updateHeader(1, 'Rum');
    const st = useTableStore.getState();
    const cats = deriveCategories(st.headers, st.rows);
    const bedroom = cats.find((c) => c.name === 'Bedroom');

    return {
      // migrering
      roleKeyed: migrated.categoryDescriptions['@category-1::Bedroom'],
      imageRoleKeyed: migrated.categoryImages['@category-1::Bedroom'],
      legacyUntouched: migrated.categoryDescriptions['Material::Ek'],
      oldKeyGone: !('Category Main::Bedroom' in migrated.categoryDescriptions),
      idempotent: migrateStoredMetaKeys(headers, migrated).changed,
      // omdöpning
      wrote,
      name: st.headers[1].name,
      role: st.headers[1].role,
      stillDetected: categoryColumnsOf(st.headers).length === 1,
      key: bedroom && bedroom.key,
      desc: bedroom && st.categoryDescriptions[bedroom.key],
      img: bedroom && st.categoryImages[bedroom.key],
      count: bedroom && bedroom.count,
      // nyckelformen
      keyRoleTagged: categoryMetaKey({ name: 'Vad som helst', role: 'category-2' }, 'v'),
      keyRoleless: categoryMetaKey({ name: 'Material' }, 'Ek'),
    };
  });

  // Migreringen flyttar rolltaggad data och lämnar rollös data ifred.
  expect(result.roleKeyed).toBe('Sovrum');
  expect(result.imageRoleKeyed).toBe('sov.jpg');
  expect(result.legacyUntouched).toBe('legacy');
  expect(result.oldKeyGone).toBe(true);
  expect(result.idempotent).toBe(false); // andra körningen har inget kvar att göra

  // Omdöpningen går igenom — låset är borta.
  expect(result.wrote).toBe(true);
  expect(result.name).toBe('Rum');
  expect(result.role).toBe('category-1');

  // …och ingenting av det låset skyddade gick sönder.
  expect(result.stillDetected).toBe(true);
  expect(result.key).toBe('@category-1::Bedroom');
  expect(result.desc).toBe('Sovrum');
  expect(result.img).toBe('sov.jpg');
  expect(result.count).toBe(2);

  // Nyckelformen: roll när den finns, annars namn (legacy-kataloger).
  expect(result.keyRoleTagged).toBe('@category-2::v');
  expect(result.keyRoleless).toBe('Material::Ek');
});
