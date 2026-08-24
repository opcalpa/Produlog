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
