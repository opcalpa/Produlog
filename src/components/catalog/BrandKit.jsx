import { useState, useEffect } from 'react';
import useProfileStore from '../../store/useProfileStore';
import { wsKey, BASE_KEYS } from '../../lib/workspaceKey';

function loadKits() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.brandKits));
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveKits(kits) {
  localStorage.setItem(wsKey(BASE_KEYS.brandKits), JSON.stringify(kits));
}

function isDark(hex) {
  const c = hex.replace('#', '');
  if (c.length < 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

export default function BrandKit({ documentStyles, onDocumentStyleChange }) {
  const brandColors = useProfileStore((s) => s.brandColors);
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

  const primary = brandColors?.[0]?.hex;
  const secondary = brandColors?.[1]?.hex;
  const accent = brandColors?.[2]?.hex;
  const hasBrandColors = Boolean(primary);

  function applyBrandColors() {
    if (!primary) return;
    const styles = {};
    // Primary → main text colors
    styles.cellColor = primary;
    styles.headerColor = primary;
    // Secondary → header backgrounds, category header bg
    if (secondary) {
      styles.headerBg = secondary;
      styles.groupHeaderBg = secondary;
      styles.groupHeaderColor = isDark(secondary) ? '#ffffff' : primary;
    }
    // Accent → border accent, used sparingly
    if (accent) {
      styles.borderColor = accent + '40'; // 25% opacity
    }
    onDocumentStyleChange(styles);
  }

  return (
    <div className="space-y-2">
      {/* Apply brand colors → documentStyles (kept in BrandKit because the
          mapping logic lives here; the redundant swatch preview row was
          removed since BrandColorsPanel renders the same swatches directly
          above in the merged "Brand" section). */}
      {hasBrandColors && (
        <button
          onClick={applyBrandColors}
          className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 font-medium transition-colors"
          title="Push the brand colors above into the catalog's text, header, and border style fields"
        >
          Apply brand colors to catalog
        </button>
      )}
      {!hasBrandColors && (
        <p className="text-[10px] text-gray-400">
          Set brand colors in Profile → Brand Assets to apply them here.
        </p>
      )}

      {/* Style presets — separate concept from brand colors, gets a small
          divider + sub-header so the two functions read distinct even in
          one collapsible. */}
      <div className="pt-2 mt-2 border-t border-gray-100">
        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-1.5">
          Style presets
        </div>
      </div>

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
