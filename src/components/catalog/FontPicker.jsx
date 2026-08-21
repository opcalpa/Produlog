import { useState, useRef, useEffect } from 'react';
import { FONT_LIST, preloadAllFonts } from '../../hooks/useGoogleFonts';
import useProfileStore from '../../store/useProfileStore';

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'sans-serif', label: 'Sans' },
  { key: 'serif', label: 'Serif' },
  { key: 'display', label: 'Display' },
  { key: 'handwriting', label: 'Script' },
  { key: 'monospace', label: 'Mono' },
];

export default function FontPicker({ value, onChange, previewText, triggerClassName, triggerStyle }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 280 });
  const ref = useRef(null);
  const dropRef = useRef(null);
  const customFonts = useProfileStore((s) => s.customFonts || []);
  const addCustomFont = useProfileStore((s) => s.addCustomFont);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target) && dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    }
    function handleKey(e) { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }
    if (open) {
      document.addEventListener('mousedown', handleClick);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  function handleOpen() {
    preloadAllFonts();
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const w = Math.min(320, Math.max(240, rect.width + 60));
      const left = Math.max(8, rect.right - w);
      // The list caps at max-h-96 (384px). If it won't fit below and there's more
      // room above, flip it up — anchored to the trigger's TOP via `bottom` so it
      // grows upward and stays glued to the trigger regardless of its height
      // (Cowork fynd 6: the dropdown opened downward off the bottom of the view).
      const DROP_H = 384;
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < DROP_H && rect.top > spaceBelow) {
        setDropPos({ bottom: Math.max(8, window.innerHeight - rect.top + 4), left, width: w });
      } else {
        setDropPos({ top: rect.bottom + 4, left, width: w });
      }
    }
    setOpen(!open);
  }

  function handleUploadFont() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ttf,.otf,.woff,.woff2';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const name = file.name.replace(/\.(ttf|otf|woff2?)/i, '');
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        // Register font face
        const fontFace = new FontFace(name, `url(${dataUrl})`);
        fontFace.load().then((loaded) => {
          document.fonts.add(loaded);
          addCustomFont({ name, value: name, dataUrl });
          onChange(name);
          setOpen(false);
        });
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  const preview = previewText?.slice(0, 24) || 'AaBbCc 123';
  const systemFonts = FONT_LIST.filter((f) => f.isSystem);
  const googleFonts = FONT_LIST.filter((f) => !f.isSystem);

  const filterList = (list) => {
    let result = list;
    if (search) result = result.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()));
    if (category !== 'all') result = result.filter((f) => f.category === category);
    return result;
  };

  const filteredSystem = category === 'all' ? (search ? systemFonts.filter((f) => f.name.toLowerCase().includes(search.toLowerCase())) : systemFonts) : [];
  const filteredGoogle = filterList(googleFonts);
  const filteredCustom = customFonts.filter((f) => !search || f.name.toLowerCase().includes(search.toLowerCase()));

  // Load custom fonts on mount
  useEffect(() => {
    customFonts.forEach((f) => {
      if (f.dataUrl && !document.fonts.check(`16px "${f.name}"`)) {
        const fontFace = new FontFace(f.name, `url(${f.dataUrl})`);
        fontFace.load().then((loaded) => document.fonts.add(loaded));
      }
    });
  }, [customFonts]);

  const currentName = FONT_LIST.find((f) => f.value === value)?.name
    || customFonts.find((f) => f.value === value)?.name
    || value;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={handleOpen}
        className={triggerClassName ?? 'text-xs border rounded px-2 py-0.5 w-full min-w-0 text-left flex items-center justify-between gap-1 hover:bg-gray-50'}
        style={{ fontFamily: value, ...triggerStyle }}
      >
        <span className="truncate">{currentName}</span>
        <svg className="w-3 h-3 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {open && (
        <div ref={dropRef} className="fixed z-[9999] bg-white border border-gray-200 rounded-lg shadow-xl max-h-96 overflow-hidden flex flex-col" style={{ top: dropPos.top, bottom: dropPos.bottom, left: dropPos.left, width: dropPos.width }}>
          {/* Search */}
          <div className="p-2 border-b border-gray-100">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search fonts..."
              className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:ring-1 focus:ring-blue-300"
              autoFocus
            />
          </div>

          {/* Category filter */}
          <div className="flex gap-1 px-2 py-1.5 border-b border-gray-100 overflow-x-auto">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className={`text-[10px] px-2 py-0.5 rounded-full whitespace-nowrap transition-colors ${
                  category === c.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Font list */}
          <div className="overflow-auto flex-1">
            {/* Custom fonts */}
            {filteredCustom.length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50 sticky top-0">Your Fonts</div>
                {filteredCustom.map((f) => (
                  <FontOption key={f.value} font={f} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}

            {/* System fonts */}
            {filteredSystem.length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50 sticky top-0">System</div>
                {filteredSystem.map((f) => (
                  <FontOption key={f.value} font={f} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}

            {/* Google fonts */}
            {filteredGoogle.length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50 sticky top-0">Google Fonts</div>
                {filteredGoogle.map((f) => (
                  <FontOption key={f.value} font={f} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}

            {filteredSystem.length === 0 && filteredGoogle.length === 0 && filteredCustom.length === 0 && (
              <div className="px-3 py-4 text-xs text-gray-400 text-center">No fonts found</div>
            )}
          </div>

          {/* Upload custom font */}
          <div className="border-t border-gray-100 p-2">
            <button
              onClick={handleUploadFont}
              className="w-full text-xs text-gray-500 hover:text-blue-600 hover:bg-blue-50 py-2 rounded transition-colors flex items-center justify-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
              Upload custom font (.ttf, .otf, .woff2)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FontOption({ font, selected, preview, onSelect }) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors ${selected ? 'bg-blue-50' : ''}`}
    >
      <div className="flex items-center gap-1.5">
        {selected && <span className="text-blue-600 text-xs">✓</span>}
        <span
          className="text-sm text-gray-800 truncate"
          style={{ fontFamily: font.value }}
        >
          {font.name}
        </span>
        {font.category && <span className="text-[10px] text-gray-300 ml-auto shrink-0">{font.category}</span>}
      </div>
      <div className="text-[11px] text-gray-400 truncate mt-0.5" style={{ fontFamily: font.value }}>
        {preview}
      </div>
    </button>
  );
}
