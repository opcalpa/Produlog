import { FONT_LIST } from '../../hooks/useGoogleFonts';
import { resizeImage } from './EditorToolbar';

export default function PreviewToolbar({
  zoom,
  onZoomIn,
  onZoomOut,
  onSetZoom,
  containerRef,
  pageWidthPx,
  pageHeightPx,
  pageInfo,
  // Undo/Redo
  onSnapshot,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  // Editing props
  editingPageId,
  onDoneEditing,
  selectedElement,
  selectedCount,
  onAddText,
  onAddImage,
  onDelete,
  onUpdateElement,
  pageType,
  onSetBackground,
  bgEditMode,
  bgOpacity,
  onBgOpacityChange,
  previewMode,
  onPreviewMode,
  showGrid,
  onToggleGrid,
}) {
  function fitWidth() {
    if (!containerRef?.current) return;
    const w = containerRef.current.clientWidth - 64;
    onSetZoom(w / pageWidthPx);
  }

  function fitPage() {
    if (!containerRef?.current) return;
    const w = containerRef.current.clientWidth - 64;
    const h = containerRef.current.clientHeight - 64;
    onSetZoom(Math.min(w / pageWidthPx, h / pageHeightPx));
  }

  async function handleAddImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const { dataUrl, width, height } = await resizeImage(file);
      const scale = Math.min(300 / width, 300 / height, 1);
      onAddImage({
        src: dataUrl,
        width: Math.round(width * scale),
        height: Math.round(height * scale),
      });
    };
    input.click();
  }

  const pct = Math.round(zoom * 100);
  const isText = selectedElement?.type === 'text';

  return (
    <div className="shrink-0 bg-white border-b border-gray-200 flex items-center px-3 gap-2 text-sm select-none flex-wrap min-h-[40px] py-1">
      {/* Zoom controls */}
      <button onClick={onZoomOut} className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600" title="Zoom out">&minus;</button>
      <span className="w-12 text-center text-gray-700 text-xs font-medium">{pct}%</span>
      <button onClick={onZoomIn} className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600" title="Zoom in">+</button>
      <div className="w-px h-5 bg-gray-200 mx-1" />
      <button onClick={fitWidth} className="px-2 py-1 rounded text-xs text-gray-600 hover:bg-gray-100">Fit Width</button>
      <button onClick={fitPage} className="px-2 py-1 rounded text-xs text-gray-600 hover:bg-gray-100">Fit Page</button>

      {/* Undo/Redo */}
      <div className="w-px h-5 bg-gray-200 mx-1" />
      <button
        onClick={onUndo}
        disabled={!canUndo}
        className={`w-7 h-7 flex items-center justify-center rounded ${canUndo ? 'hover:bg-gray-100 text-gray-600' : 'text-gray-300 cursor-default'}`}
        title="Undo (Ctrl+Z)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="1 4 1 10 7 10" />
          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
        </svg>
      </button>
      <button
        onClick={onRedo}
        disabled={!canRedo}
        className={`w-7 h-7 flex items-center justify-center rounded ${canRedo ? 'hover:bg-gray-100 text-gray-600' : 'text-gray-300 cursor-default'}`}
        title="Redo (Ctrl+Shift+Z)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" />
        </svg>
      </button>

      {/* Editing controls */}
      {editingPageId && (
        <>
          <div className="w-px h-5 bg-gray-200 mx-1" />
          <button
            onClick={onDoneEditing}
            className="bg-indigo-500 text-white text-xs px-3 py-1 rounded hover:bg-indigo-600"
          >
            Done
          </button>
          <button onClick={onAddText} className="w-7 h-7 flex items-center justify-center rounded border border-gray-300 hover:bg-gray-50 text-gray-600" title="Add Text">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>
          </button>
          <button onClick={handleAddImage} className="w-7 h-7 flex items-center justify-center rounded border border-gray-300 hover:bg-gray-50 text-gray-600" title="Add Image">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
          </button>

          {pageType === 'front' && (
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
              className="w-7 h-7 flex items-center justify-center rounded border border-gray-300 hover:bg-gray-50 text-gray-600"
              title="Set background image"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 15l4-4a2 2 0 0 1 2.8 0L14 15" /><path d="M14 13l1-1a2 2 0 0 1 2.8 0L21 15" /></svg>
            </button>
          )}

          {/* Grid toggle */}
          <button
            onClick={onToggleGrid}
            className={`w-7 h-7 flex items-center justify-center rounded border ${showGrid ? 'border-indigo-400 bg-indigo-50 text-indigo-600' : 'border-gray-300 text-gray-400 hover:bg-gray-50'}`}
            title={showGrid ? 'Hide grid' : 'Show grid'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" />
              <line x1="3" y1="9" x2="21" y2="9" />
              <line x1="3" y1="15" x2="21" y2="15" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <line x1="15" y1="3" x2="15" y2="21" />
            </svg>
          </button>

          {(selectedElement || selectedCount > 0) && (
            <button onClick={onDelete} className="w-7 h-7 flex items-center justify-center rounded border border-red-300 text-red-500 hover:bg-red-50" title={`Delete${selectedCount > 1 ? ` (${selectedCount})` : ''}`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
            </button>
          )}

          {/* Element opacity */}
          {selectedElement && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <span className="text-[10px] text-gray-500">Opacity</span>
              <input
                type="range" min={0} max={100}
                value={Math.round((selectedElement.opacity ?? 1) * 100)}
                onChange={(e) => onUpdateElement({ opacity: Number(e.target.value) / 100 })}
                className="w-16 accent-indigo-500"
              />
              <span className="text-[10px] text-gray-500 w-7">{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
            </>
          )}

          {/* BG opacity */}
          {bgEditMode && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <span className="text-[10px] text-gray-500">BG Opacity</span>
              <input
                type="range" min={0} max={100}
                value={Math.round((bgOpacity ?? 1) * 100)}
                onChange={(e) => onBgOpacityChange(Number(e.target.value) / 100)}
                className="w-16 accent-indigo-500"
              />
              <span className="text-[10px] text-gray-500 w-7">{Math.round((bgOpacity ?? 1) * 100)}%</span>
            </>
          )}

          {/* Text formatting */}
          {isText && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <select
                value={selectedElement.fontFamily || 'Arial'}
                onChange={(e) => onUpdateElement({ fontFamily: e.target.value })}
                className="text-xs border rounded px-1 py-0.5"
              >
                <optgroup label="System Fonts">
                  {FONT_LIST.filter((f) => f.isSystem).map((f) => (
                    <option key={f.value} value={f.value}>{f.name}</option>
                  ))}
                </optgroup>
                <optgroup label="Google Fonts">
                  {FONT_LIST.filter((f) => !f.isSystem).map((f) => (
                    <option key={f.value} value={f.value}>{f.name}</option>
                  ))}
                </optgroup>
              </select>
              <input
                type="number" min={8} max={120}
                value={selectedElement.fontSize || 16}
                onChange={(e) => onUpdateElement({ fontSize: Number(e.target.value) })}
                className="text-xs border rounded px-1 py-0.5 w-12"
              />
              <button
                onClick={() => onUpdateElement({ fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold' })}
                className={`text-xs px-1.5 py-0.5 rounded border ${selectedElement.fontWeight === 'bold' ? 'bg-gray-200 border-gray-400' : 'border-gray-300'}`}
                style={{ fontWeight: 'bold' }}
              >B</button>
              <button
                onClick={() => onUpdateElement({ fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic' })}
                className={`text-xs px-1.5 py-0.5 rounded border ${selectedElement.fontStyle === 'italic' ? 'bg-gray-200 border-gray-400' : 'border-gray-300'}`}
                style={{ fontStyle: 'italic' }}
              >I</button>
              <input
                type="color"
                value={selectedElement.color || '#000000'}
                onChange={(e) => onUpdateElement({ color: e.target.value })}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />
            </>
          )}
        </>
      )}

      {/* Spacer + page info */}
      <div className="flex-1" />

      {/* Preview mode (Desktop/Tablet/Mobile) */}
      {!editingPageId && onPreviewMode && (
        <div className="flex border border-gray-200 rounded overflow-hidden mr-2">
          {[
            { mode: 'desktop', icon: 'M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6zM6 20h12', title: 'Desktop' },
            { mode: 'tablet', icon: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01', title: 'Tablet' },
            { mode: 'mobile', icon: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01', title: 'Mobile' },
          ].map(({ mode, icon, title }) => (
            <button
              key={mode}
              onClick={() => onPreviewMode(mode)}
              className={`px-1.5 py-1 ${previewMode === mode ? 'bg-indigo-50 text-indigo-600' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
              title={title}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={icon} />
              </svg>
            </button>
          ))}
        </div>
      )}

      {pageInfo.total > 0 && (
        <span className="text-xs text-gray-500">
          Page {pageInfo.current} of {pageInfo.total}
        </span>
      )}
    </div>
  );
}
