import { useState, useRef, useEffect } from 'react';
import { FONT_LIST } from '../../hooks/useGoogleFonts';

export function resizeImage(file, maxSize = 1200) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width > height) {
          height = Math.round((height / width) * maxSize);
          width = maxSize;
        } else {
          width = Math.round((width / height) * maxSize);
          height = maxSize;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const isJpeg = file.type === 'image/jpeg';
      const dataUrl = isJpeg
        ? canvas.toDataURL('image/jpeg', 0.8)
        : canvas.toDataURL('image/png');
      resolve({ dataUrl, width, height });
    };
    img.src = url;
  });
}

export default function EditorToolbar({
  selectedElement,
  selectedCount = 0,
  onDone,
  onAddText,
  onAddImage,
  onDelete,
  onUpdateElement,
  pageType,
  backgroundImage,
  onSetBackground,
  onClearBackground,
  bgEditMode,
  bgOpacity,
  onBgOpacityChange,
}) {
  async function handleAddImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const { dataUrl, width, height } = await resizeImage(file);
      // Scale to fit within 300px
      const scale = Math.min(300 / width, 300 / height, 1);
      onAddImage({
        src: dataUrl,
        width: Math.round(width * scale),
        height: Math.round(height * scale),
      });
    };
    input.click();
  }

  const isText = selectedElement?.type === 'text';

  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-gray-200 flex-wrap">
      <button
        onClick={onDone}
        className="bg-indigo-500 text-white text-sm px-4 py-1.5 rounded hover:bg-indigo-600"
      >
        Done
      </button>

      <div className="w-px h-6 bg-gray-300 mx-1" />

      <button
        onClick={onAddText}
        className="text-sm px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
      >
        Add Text
      </button>
      <button
        onClick={handleAddImage}
        className="text-sm px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
      >
        Add Image
      </button>

      {pageType === 'front' && (
        <>
          <button
            onClick={async () => {
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = 'image/*';
              input.onchange = async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const { dataUrl, width, height } = await resizeImage(file, 1600);
                onSetBackground(dataUrl, width, height);
              };
              input.click();
            }}
            className="text-sm px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
          >
            Set Background
          </button>
          {backgroundImage && (
            <button
              onClick={onClearBackground}
              className="text-sm px-3 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50"
            >
              Clear BG
            </button>
          )}
        </>
      )}

      {/* Background opacity (when bg edit mode active) */}
      {bgEditMode && (
        <>
          <div className="w-px h-6 bg-gray-300 mx-1" />
          <span className="text-xs text-gray-500">BG Opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round((bgOpacity ?? 1) * 100)}
            onChange={(e) => onBgOpacityChange(Number(e.target.value) / 100)}
            className="w-20 accent-indigo-500"
          />
          <span className="text-xs text-gray-500 w-8">{Math.round((bgOpacity ?? 1) * 100)}%</span>
        </>
      )}

      {(selectedElement || selectedCount > 0) && (
        <button
          onClick={onDelete}
          className="text-sm px-3 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50"
        >
          Delete{selectedCount > 1 ? ` (${selectedCount})` : ''}
        </button>
      )}

      {/* Element opacity */}
      {selectedElement && (
        <>
          <div className="w-px h-6 bg-gray-300 mx-1" />
          <span className="text-xs text-gray-500">Opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round((selectedElement.opacity ?? 1) * 100)}
            onChange={(e) => onUpdateElement({ opacity: Number(e.target.value) / 100 })}
            className="w-20 accent-indigo-500"
          />
          <span className="text-xs text-gray-500 w-8">{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
        </>
      )}

      {isText && (
        <>
          <div className="w-px h-6 bg-gray-300 mx-1" />

          <FontPicker
            value={selectedElement.fontFamily || 'Arial'}
            onChange={(v) => onUpdateElement({ fontFamily: v })}
            previewText={selectedElement.content}
          />

          <input
            type="number"
            min={8}
            max={120}
            value={selectedElement.fontSize || 16}
            onChange={(e) => onUpdateElement({ fontSize: Number(e.target.value) })}
            className="text-xs border rounded px-1 py-1 w-14"
          />

          <button
            onClick={() => onUpdateElement({ fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold' })}
            className={`text-sm px-2 py-1 rounded border ${selectedElement.fontWeight === 'bold' ? 'bg-gray-200 border-gray-400' : 'border-gray-300'}`}
            style={{ fontWeight: 'bold' }}
          >
            B
          </button>

          <button
            onClick={() => onUpdateElement({ fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic' })}
            className={`text-sm px-2 py-1 rounded border ${selectedElement.fontStyle === 'italic' ? 'bg-gray-200 border-gray-400' : 'border-gray-300'}`}
            style={{ fontStyle: 'italic' }}
          >
            I
          </button>

          {['left', 'center', 'right'].map((align) => (
            <button
              key={align}
              onClick={() => onUpdateElement({ textAlign: align })}
              className={`text-xs px-2 py-1 rounded border ${selectedElement.textAlign === align ? 'bg-gray-200 border-gray-400' : 'border-gray-300'}`}
            >
              {align === 'left' ? '⫷' : align === 'center' ? '⫸' : '⫸'}
              {align[0].toUpperCase()}
            </button>
          ))}

          <input
            type="color"
            value={selectedElement.color || '#000000'}
            onChange={(e) => onUpdateElement({ color: e.target.value })}
            className="w-8 h-8 p-0 border rounded cursor-pointer"
          />

          <div className="w-px h-6 bg-gray-300 mx-1" />

          {/* Line height */}
          <div className="flex items-center gap-1" title="Line height">
            <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
            </svg>
            <input
              type="number"
              min={0.5}
              max={4}
              step={0.1}
              value={selectedElement.lineHeight ?? 1.4}
              onChange={(e) => onUpdateElement({ lineHeight: Number(e.target.value) })}
              className="text-xs border rounded px-1 py-1 w-14"
            />
          </div>

          {/* Letter spacing */}
          <div className="flex items-center gap-1" title="Letter spacing (px)">
            <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
            </svg>
            <input
              type="number"
              min={-5}
              max={20}
              step={0.5}
              value={selectedElement.letterSpacing ?? 0}
              onChange={(e) => onUpdateElement({ letterSpacing: Number(e.target.value) })}
              className="text-xs border rounded px-1 py-1 w-14"
            />
          </div>
        </>
      )}
    </div>
  );
}

function FontPicker({ value, onChange, previewText }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const preview = previewText?.slice(0, 20) || 'AaBbCc';
  const systemFonts = FONT_LIST.filter((f) => f.isSystem);
  const googleFonts = FONT_LIST.filter((f) => !f.isSystem);
  const filter = (list) =>
    search ? list.filter((f) => f.name.toLowerCase().includes(search.toLowerCase())) : list;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="text-xs border rounded px-2 py-1 min-w-[120px] text-left flex items-center justify-between gap-1 hover:bg-gray-50"
        style={{ fontFamily: value }}
      >
        <span className="truncate">{FONT_LIST.find((f) => f.value === value)?.name || value}</span>
        <svg className="w-3 h-3 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-gray-200 rounded-lg shadow-xl w-72 max-h-80 overflow-hidden flex flex-col">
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
          <div className="overflow-auto flex-1">
            {filter(systemFonts).length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50">System Fonts</div>
                {filter(systemFonts).map((f) => (
                  <FontOption key={f.value} font={f} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}
            {filter(googleFonts).length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50">Google Fonts</div>
                {filter(googleFonts).map((f) => (
                  <FontOption key={f.value} font={f} selected={value === f.value} preview={preview} onSelect={() => { onChange(f.value); setOpen(false); setSearch(''); }} />
                ))}
              </>
            )}
            {filter(systemFonts).length === 0 && filter(googleFonts).length === 0 && (
              <div className="px-3 py-4 text-xs text-gray-400 text-center">No fonts found</div>
            )}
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
      className={`w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 transition-colors ${selected ? 'bg-blue-50' : ''}`}
    >
      <div className="min-w-0">
        <div className="text-xs font-medium text-gray-700 flex items-center gap-1.5">
          {selected && <span className="text-blue-600">✓</span>}
          {font.name}
        </div>
        <div
          className="text-sm text-gray-500 truncate mt-0.5"
          style={{ fontFamily: font.value }}
        >
          {preview}
        </div>
      </div>
    </button>
  );
}
