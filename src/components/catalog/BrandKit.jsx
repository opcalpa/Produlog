import { useState, useEffect } from 'react';

const STORAGE_KEY = 'produlog-brand-kits';

function loadKits() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveKits(kits) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(kits));
}

export default function BrandKit({ documentStyles, onDocumentStyleChange }) {
  const [kits, setKits] = useState(loadKits);
  const [showSave, setShowSave] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => { saveKits(kits); }, [kits]);

  function handleSave() {
    if (!name.trim()) return;
    const kit = {
      id: `kit_${Date.now()}`,
      name: name.trim(),
      createdAt: Date.now(),
      styles: { ...documentStyles },
    };
    setKits((prev) => [...prev, kit]);
    setName('');
    setShowSave(false);
  }

  function handleLoad(kit) {
    onDocumentStyleChange(kit.styles);
  }

  function handleDelete(kitId) {
    setKits((prev) => prev.filter((k) => k.id !== kitId));
  }

  return (
    <div className="space-y-2">
      {kits.length > 0 && (
        <div className="space-y-1">
          {kits.map((kit) => (
            <div key={kit.id} className="flex items-center gap-2 group">
              <button
                onClick={() => handleLoad(kit)}
                className="flex-1 text-left text-xs px-2 py-1.5 rounded border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50 transition-colors truncate"
                title={`Apply "${kit.name}"`}
              >
                <span className="font-medium text-gray-700">{kit.name}</span>
                <span className="text-gray-400 ml-1" style={{ fontFamily: kit.styles.fontFamily, fontSize: 10 }}>
                  Aa
                </span>
              </button>
              <button
                onClick={() => handleDelete(kit.id)}
                className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all p-1"
                title="Delete"
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {showSave ? (
        <div className="flex gap-1">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            placeholder="Template name..."
            className="flex-1 border border-gray-300 rounded px-2 py-1 text-xs"
            autoFocus
          />
          <button
            onClick={handleSave}
            className="px-2 py-1 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700"
          >
            Save
          </button>
          <button
            onClick={() => setShowSave(false)}
            className="px-2 py-1 border border-gray-300 text-xs rounded hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowSave(true)}
          className="w-full text-xs text-indigo-600 hover:text-indigo-700 py-1 flex items-center justify-center gap-1"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
          Save current as Brand Kit
        </button>
      )}

      {kits.length === 0 && !showSave && (
        <p className="text-[10px] text-gray-400 text-center">
          Save your fonts, colors & styling for quick reuse
        </p>
      )}
    </div>
  );
}
