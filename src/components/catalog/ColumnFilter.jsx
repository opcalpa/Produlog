export default function ColumnFilter({ headers, allHeaders, selectedColumns, onToggle, hideColumnHeaders, onHideColumnHeadersChange }) {
  // headers = filtered display headers (no image-library), allHeaders = full list
  // We need to map display headers to their real indices in allHeaders
  const realHeaders = allHeaders || headers;
  const displayItems = headers.map((h) => {
    const realIndex = realHeaders.findIndex((rh) => rh.id === h.id);
    return { header: h, index: realIndex };
  }).filter((item) => item.index >= 0);

  const allSelected = displayItems.every(({ index }) => selectedColumns.includes(index));

  function toggleAll() {
    if (allSelected) {
      // Keep only non-display columns selected
      const displayIndices = new Set(displayItems.map((d) => d.index));
      onToggle(selectedColumns.filter((c) => !displayIndices.has(c)));
    } else {
      const allIndices = new Set([...selectedColumns, ...displayItems.map((d) => d.index)]);
      onToggle([...allIndices].sort((a, b) => a - b));
    }
  }

  return (
    <div>
      <label className="flex items-center gap-2 text-sm text-gray-600 mb-1">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={toggleAll}
          className="rounded"
        />
        Select All
      </label>
      {displayItems.map(({ header, index }) => (
        <label key={header.id} className="flex items-center gap-2 text-sm text-gray-600 mb-1">
          <input
            type="checkbox"
            checked={selectedColumns.includes(index)}
            onChange={() => {
              onToggle(
                selectedColumns.includes(index)
                  ? selectedColumns.filter((c) => c !== index)
                  : [...selectedColumns, index].sort((a, b) => a - b)
              );
            }}
            className="rounded"
          />
          {header.name}
        </label>
      ))}
      <hr className="my-2 border-gray-200" />
      <label className="flex items-center gap-2 text-xs text-gray-500">
        <input
          type="checkbox"
          checked={hideColumnHeaders}
          onChange={(e) => onHideColumnHeadersChange(e.target.checked)}
          className="rounded"
        />
        Hide column titles
      </label>
    </div>
  );
}
