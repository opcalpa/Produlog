import { useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import DataTable from './DataTable';
import CategoryTable from './CategoryTable';
import { parseCSV, generateCSV } from '../../utils/csv';

export default function TablePage() {
  const { headers, rows, addRow, importData } = useTableStore();
  const [editingTitle, setEditingTitle] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef(null);
  const [searchParams] = useSearchParams();

  // View mode: 'all' | 'products' | 'categories'
  const view = searchParams.get('view') || 'all';
  const showProducts = view === 'all' || view === 'products';
  const showCategories = view === 'all' || view === 'categories';

  function handleExport() {
    const csv = generateCSV(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'produlog-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { headers: h, rows: r } = parseCSV(reader.result);
      if (h.length > 0) importData(h, r);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 57px)' }}>
      {/* Sticky toolbar area */}
      {showProducts && (
        <div className="sticky top-0 z-30 bg-gray-50 px-6 pt-6 pb-3 border-b border-gray-200">
          <div className="flex items-center gap-3 mb-3 flex-wrap">
            <h1 className="text-xl font-bold text-gray-800">Product Table</h1>
            <button
              onClick={() => setEditingTitle(!editingTitle)}
              className={`text-sm px-3 py-1 rounded ${
                editingTitle
                  ? 'bg-green-500 text-white hover:bg-green-600'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {editingTitle ? 'Done Editing Headers' : 'Edit Headers'}
            </button>
            <button
              onClick={addRow}
              className="text-sm px-3 py-1 rounded bg-indigo-500 text-white hover:bg-indigo-600"
            >
              Add Row
            </button>
            <button
              onClick={handleExport}
              className="text-sm px-3 py-1 rounded bg-gray-200 text-gray-700 hover:bg-gray-300"
            >
              Export CSV
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-sm px-3 py-1 rounded bg-gray-200 text-gray-700 hover:bg-gray-300"
            >
              Import CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImport}
              className="hidden"
            />
          </div>

          {/* Global search */}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search all columns..."
            className="border border-gray-300 rounded px-3 py-1.5 text-sm w-full max-w-md focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400"
          />
        </div>
      )}

      {/* Categories-only header */}
      {!showProducts && showCategories && (
        <div className="sticky top-0 z-30 bg-gray-50 px-6 pt-6 pb-3 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-800">Category Table</h1>
        </div>
      )}

      {/* Scrollable content area */}
      <div className="flex-1 overflow-auto px-6 py-4">
        {showProducts && <DataTable editingTitle={editingTitle} searchQuery={searchQuery} />}
        {showCategories && <CategoryTable hideTitle={view === 'categories'} />}
      </div>
    </div>
  );
}
