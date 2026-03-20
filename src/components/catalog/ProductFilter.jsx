import { useState, useMemo } from 'react';

export default function ProductFilter({
  rows,
  nameColumnIndex,
  excludedProductIds,
  onExcludedProductsChange,
}) {
  const [search, setSearch] = useState('');

  const products = useMemo(() => {
    return rows.map((row) => ({
      id: row.id,
      name: row.cells[nameColumnIndex] ?? `Row ${row.id}`,
    }));
  }, [rows, nameColumnIndex]);

  const visibleProducts = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.trim().toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const selectedCount = rows.length - excludedProductIds.size;
  const allVisibleSelected = visibleProducts.length > 0 && visibleProducts.every((p) => !excludedProductIds.has(p.id));

  function handleSelectAll() {
    const next = new Set(excludedProductIds);
    if (allVisibleSelected) {
      for (const p of visibleProducts) next.add(p.id);
    } else {
      for (const p of visibleProducts) next.delete(p.id);
    }
    onExcludedProductsChange(next);
  }

  function handleToggle(id) {
    const next = new Set(excludedProductIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onExcludedProductsChange(next);
  }

  return (
    <div>
      <p className="text-xs text-gray-500 mb-1.5">
        {selectedCount} of {rows.length} selected
      </p>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search products..."
        className="w-full border border-gray-300 rounded px-2 py-1 text-xs mb-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />

      <label className="flex items-center gap-2 text-xs text-gray-500 mb-0.5">
        <input
          type="checkbox"
          checked={allVisibleSelected}
          onChange={handleSelectAll}
          className="rounded"
        />
        Select All{search.trim() ? ' (visible)' : ''}
      </label>

      <div className="max-h-60 overflow-y-auto">
        {visibleProducts.map((p) => (
          <label key={p.id} className="flex items-center gap-2 text-xs text-gray-500 mb-0.5">
            <input
              type="checkbox"
              checked={!excludedProductIds.has(p.id)}
              onChange={() => handleToggle(p.id)}
              className="rounded"
            />
            <span className="truncate">{p.name}</span>
          </label>
        ))}
        {visibleProducts.length === 0 && (
          <p className="text-xs text-gray-400 py-1">No products match</p>
        )}
      </div>
    </div>
  );
}
