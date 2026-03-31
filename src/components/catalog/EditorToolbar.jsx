import { useState } from 'react';
import { FONT_LIST, FONT_WEIGHTS } from '../../hooks/useGoogleFonts';
import FontPicker from './FontPicker';
import StockImagePicker from './StockImagePicker';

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
  const [stockMode, setStockMode] = useState(null); // null, 'image', 'background'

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
      <button
        onClick={() => setStockMode('image')}
        className="text-sm px-3 py-1.5 rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50"
      >
        Stock Photo
      </button>

      {(pageType === 'front' || pageType === 'back' || pageType === 'free') && (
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
          <button
            onClick={() => setStockMode('background')}
            className="text-sm px-3 py-1.5 rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            title="Stock photo as background"
          >
            Stock BG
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

      <StockImagePicker
        open={stockMode !== null}
        onClose={() => setStockMode(null)}
        onSelect={({ url }) => {
          if (stockMode === 'background') {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => onSetBackground(url, img.naturalWidth, img.naturalHeight);
            img.src = url;
          } else {
            onAddImage({ src: url, width: 300, height: 200 });
          }
          setStockMode(null);
        }}
        defaultQuery={pageType === 'front' ? 'product catalog cover' : pageType === 'back' ? 'contact business' : ''}
        preferOrientation="landscape"
      />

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

          <select
            value={selectedElement.fontWeight || 400}
            onChange={(e) => onUpdateElement({ fontWeight: Number(e.target.value) })}
            className="text-xs border rounded px-1 py-1"
            style={{ fontFamily: selectedElement.fontFamily, fontWeight: selectedElement.fontWeight || 400 }}
          >
            {FONT_WEIGHTS.map((w) => (
              <option key={w.value} value={w.value} style={{ fontWeight: w.value }}>
                {w.label}
              </option>
            ))}
          </select>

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

