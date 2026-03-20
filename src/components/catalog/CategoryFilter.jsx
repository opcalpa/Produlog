export default function CategoryFilter({
  headers,
  rows,
  categoryFilters,
  onToggle,
}) {
  // Detect category columns: columns with "category" in the name (case-insensitive)
  const categoryColumns = headers
    .map((h, i) => ({ header: h, index: i }))
    .filter(({ header }) => /category/i.test(header.name));

  if (categoryColumns.length === 0) {
    return (
      <div>
        <p className="text-xs text-gray-400">No category columns detected</p>
      </div>
    );
  }

  return (
    <div>
      {categoryColumns.map(({ header, index }) => {
        const uniqueValues = [...new Set(rows.map((r) => r.cells[index]).filter(Boolean))].sort();
        const selected = categoryFilters[header.id] ?? uniqueValues;
        const allSelected = uniqueValues.every((v) => selected.includes(v));

        return (
          <div key={header.id} className="mb-3">
            <h4 className="text-xs font-medium text-gray-600 mb-1">{header.name}</h4>
            <label className="flex items-center gap-2 text-xs text-gray-500 mb-0.5">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => {
                  onToggle(header.id, allSelected ? [] : uniqueValues);
                }}
                className="rounded"
              />
              Select All
            </label>
            {uniqueValues.map((val) => (
              <label key={val} className="flex items-center gap-2 text-xs text-gray-500 mb-0.5">
                <input
                  type="checkbox"
                  checked={selected.includes(val)}
                  onChange={() => {
                    onToggle(
                      header.id,
                      selected.includes(val)
                        ? selected.filter((v) => v !== val)
                        : [...selected, val]
                    );
                  }}
                  className="rounded"
                />
                {val}
              </label>
            ))}
          </div>
        );
      })}
    </div>
  );
}
