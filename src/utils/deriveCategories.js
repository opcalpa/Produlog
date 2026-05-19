// Single source of truth for the category list shown in CategoryTable and
// the Category RightInspector (B1). Categories are auto-derived from the
// products table: any column typed `category` (or, for legacy headers
// pre-dating the type system, matched by name) produces one entry per
// distinct value, with its product count and source column index.

export function deriveCategories(headers, rows) {
  const hasTypedCategory = headers.some((h) => h.type === 'category');
  const catColumns = headers
    .map((h, i) => ({ header: h, index: i }))
    .filter(({ header }) =>
      hasTypedCategory
        ? header.type === 'category'
        : /category|kategori/i.test(header.name)
    );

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
        key: `${header.name}::${name}`,
        name,
        type: header.name,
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
