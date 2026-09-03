// Single source of truth for the category list shown in CategoryTable and
// the Category RightInspector (B1). Categories are auto-derived from the
// products table.
//
// P1c category-columns-as-roles: a column tagged with `header.role` of
// 'category-1' / 'category-2' is the new canonical signal. Detection order:
//   1. role-tagged columns first (in role order: cat-1 then cat-2)
//   2. type === 'category' columns (legacy)
//   3. name-matched columns (oldest legacy, kept for back-compat)
//
// The role-aware path gives each derived category a `role` field so the UI
// can group/filter by level and the Group by-UI can auto-detect tagged
// columns. The legacy paths leave `role` null so existing catalogs render
// identically.

import { CATEGORY_ROLES } from '../lib/categoryLevels';
import { categoryMetaKey } from '../lib/categoryMetaKeys';

const ROLE_ORDER = CATEGORY_ROLES;

export function deriveCategories(headers, rows) {
  // Role-tagged columns win when present. Sort by ROLE_ORDER so the table
  // always shows category-1 entries before category-2 regardless of how
  // the user dragged columns around in the table view.
  const roleTagged = headers
    .map((h, i) => ({ header: h, index: i }))
    .filter(({ header }) => ROLE_ORDER.includes(header.role))
    .sort((a, b) => ROLE_ORDER.indexOf(a.header.role) - ROLE_ORDER.indexOf(b.header.role));

  let catColumns;
  if (roleTagged.length > 0) {
    catColumns = roleTagged;
  } else {
    // Legacy fallback path — unchanged from pre-P1c behaviour.
    const hasTypedCategory = headers.some((h) => h.type === 'category');
    catColumns = headers
      .map((h, i) => ({ header: h, index: i }))
      .filter(({ header }) =>
        hasTypedCategory
          ? header.type === 'category'
          : /category|kategori/i.test(header.name)
      );
  }

  const result = [];
  for (const { header, index } of catColumns) {
    const counts = {};
    for (const row of rows) {
      const val = (row.cells[index] ?? '').trim();
      if (!val) continue;
      counts[val] = (counts[val] || 0) + 1;
    }
    for (const [name, count] of Object.entries(counts)) {
      result.push({
        // Lager 2: nyckeln följer ROLLEN när kolumnen är rolltaggad, annars
        // kolumnnamnet (legacy). Roll-nyckeln överlever en omdöpning, vilket
        // är hela skälet till att namnlåset kunde tas bort. Se categoryMetaKeys.
        key: categoryMetaKey(header, name),
        name,
        type: header.name,
        role: header.role || null,
        count,
        colIndex: index,
      });
    }
  }
  return result;
}

// Rows whose value in the category's source column matches the category
// name. Used by the inspector's "Products" section.
export function productsInCategory(rows, cat) {
  if (!cat) return [];
  return rows.filter((r) => (r.cells[cat.colIndex] ?? '').trim() === cat.name);
}

/**
 * Bucketen för rader som saknar kategori — den som renderas "(Uncategorized)".
 *
 * 🔑 VARFÖR DEN BEHÖVS (kortet `cat-rename-uncategorized-noop`, mätt 2026-09-03).
 *
 * `deriveCategories` hoppar över tomma värden med flit (`if (!val) continue`):
 * ett tomt fält är inte en kategori, och att lista det bland de riktiga hade
 * gjort tomrummet till ett värde. Men KATALOGEN ritar ändå ett kapitelband för
 * dem — `CatalogPage.jsx:1295` skriver `categoryName: label || '(Uncategorized)'`
 * — och när användaren markerade det bandet och skrev ett namn hände ingenting.
 *
 * Två tysta rötter, båda av samma sort: bandet bar en PÅHITTAD ETIKETT i
 * stället för sin sanning. Inspektorn föll tillbaka på ett objekt utan
 * `colIndex`, kolumnuppslaget landade på strängen "(Uncategorized)" (som inte är
 * något kolumnnamn), och omdöpningen gjorde `if (colIdx < 0) return` — tyst.
 * Även om kolumnen hittats hade jämförelsen `'' === '(Uncategorized)'` gett noll
 * rader; hjälptexten sa också ärligt "Renames 0 product rows on save", men den
 * meningen går inte att förstå för den som bara ser sitt namn studsa tillbaka.
 *
 * Den här bucketen bär därför BÅDA delarna: `name: ''` är värdet som faktiskt
 * står i cellerna (så `productsInCategory` och `renameCategoryValue` träffar
 * rätt rader), och `display` är etiketten läsaren ser. Nyckeln är samma
 * `categoryMetaKey(header, '')` som kapitelraden redan använder, så en bild
 * eller beskrivning som satts på tomrummet följer med när det får ett namn.
 *
 * @param {object[]} headers
 * @param {object[]} rows
 * @param {number}   colIndex  kolumnen som driver kapitlen på den här nivån
 * @param {string}   display   etiketten katalogen ritar, t.ex. "(Uncategorized)"
 * @returns {object|null} en kategori i samma form som deriveCategories ger
 */
export function uncategorizedBucket(headers = [], rows = [], colIndex, display = '') {
  const header = headers?.[colIndex];
  if (!header) return null;
  let count = 0;
  for (const row of rows || []) {
    if (row?._groupHeader) continue;
    if (!((row.cells?.[colIndex] ?? '').trim())) count += 1;
  }
  return {
    key: categoryMetaKey(header, ''),
    name: '',
    display,
    type: header.name,
    role: header.role || null,
    count,
    colIndex,
    isUncategorized: true,
  };
}
