import { useState, useRef, useEffect } from 'react';
import { FONT_LIST, FONT_WEIGHTS } from '../../hooks/useGoogleFonts';
import { resizeImage } from './EditorToolbar';
import FontPicker from './FontPicker';

// Auto-seeded front/back page elements carry a _source linking them to a
// profile / Brand Kit field (set when the user ticks the box in the Content
// panel). Friendly labels so the editor can surface "this text is linked to X"
// instead of leaving users to wonder why the title behaves specially.
const SOURCE_LABELS = {
  brandName: 'Brand name',
  companyName: 'Company name',
  companyAddress: 'Address',
  websiteUrl: 'Website',
  instagram: 'Instagram',
  facebook: 'Facebook',
  twitter: 'X (Twitter)',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  pinterest: 'Pinterest',
  brandLogo: 'Logo',
  _cta_headline: 'CTA headline',
  _cta_body: 'CTA text',
};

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
  onEditSource,
  onEditText,
  onAddText,
  onAddShape,
  onAddImage,
  onDelete,
  onUpdateElement,
  onAlignToPage,
  onLayerAction,
  pageType,
  onSetBackground,
  backgroundImage,
  onClearBackground,
  bgEditMode,
  onEnterBgEdit,
  onExitBgEdit,
  bgOpacity,
  onBgOpacityChange,
  bgScale = 1,
  onBgScaleChange,
  bgFit = 'cover',
  onBgFitChange,
  onRecenterBg,
  previewMode,
  onPreviewMode,
  showGrid,
  onToggleGrid,
  onPresentation,
  spacingMode,
  onToggleSpacing,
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
  const isShape = selectedElement?.type === 'shape';
  const isImage = selectedElement?.type === 'image';
  const hasSelection = !!selectedElement || selectedCount > 0;
  const selectionType = isText ? 'text' : isShape ? 'shape' : isImage ? 'image' : (selectedCount > 1 ? 'multi' : null);

  return (
    <div
      className={`shrink-0 backdrop-blur-sm border-b flex items-center px-2 md:px-4 gap-1.5 md:gap-3 text-sm select-none flex-wrap min-h-[40px] md:min-h-[44px] py-1 md:py-1.5 relative z-40 transition-colors duration-150 ${
        hasSelection && editingPageId
          ? 'bg-indigo-50/40 border-indigo-200'
          : 'bg-white/80 border-gray-100'
      }`}
    >
      {/* Zoom controls — compact on mobile */}
      <button onClick={onZoomOut} className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600" title="Zoom out">&minus;</button>
      <button onClick={fitPage} className="min-w-[40px] text-center text-gray-700 text-xs font-medium rounded hover:bg-gray-100 px-1 py-0.5" title="Click to fit page">{pct}%</button>
      <button onClick={onZoomIn} className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600" title="Zoom in">+</button>
      <button onClick={fitWidth} className="hidden md:inline-flex px-2 py-1 rounded text-xs text-gray-600 hover:bg-gray-100">Fit Width</button>
      <button onClick={fitPage} className="hidden md:inline-flex px-2 py-1 rounded text-xs text-gray-600 hover:bg-gray-100">Fit Page</button>

      {/* Undo/Redo */}
      <div className="w-px h-5 bg-gray-200 mx-0.5 md:mx-1" />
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
            className="bg-gray-900 text-white text-xs px-4 py-1.5 rounded-lg hover:bg-gray-800 font-medium tracking-wide transition-colors"
          >
            Done
          </button>
          {hasSelection && selectionType && (
            <SelectionChip type={selectionType} count={selectedCount} />
          )}
          <button onClick={onAddText} className="w-7 h-7 flex items-center justify-center rounded border border-gray-300 hover:bg-gray-50 text-gray-600" title="Add Text">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>
          </button>
          <ShapeMenu onAddShape={onAddShape} />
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

          {/* Reposition/crop the background — an explicit button replacing the
              old hidden double-click gesture, which users triggered by accident
              (two quick clicks while selecting elements) and could only escape
              via ESC. */}
          {pageType === 'front' && backgroundImage && !bgEditMode && (
            <button
              onClick={onEnterBgEdit}
              className="w-7 h-7 flex items-center justify-center rounded border border-indigo-300 text-indigo-600 hover:bg-indigo-50"
              title="Reposition / crop background"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" /></svg>
            </button>
          )}
          {pageType === 'front' && backgroundImage && !bgEditMode && (
            <button
              onClick={onClearBackground}
              className="w-7 h-7 flex items-center justify-center rounded border border-red-300 text-red-500 hover:bg-red-50"
              title="Remove background image"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="3" x2="21" y2="21" /></svg>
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

          {/* Linked-source chip — auto-seeded front/back elements are linked to
              a Brand Kit / profile field. Surface that link (and a path back to
              the source) so editing the title doesn't feel like a dead end.
              Editing the text inline still works and just becomes a per-element
              override; the source toggle keeps controlling show/hide + initial
              content. */}
          {selectedElement?._source && (
            <>
              <button
                onClick={onEditSource}
                className="flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-medium"
                title="This text is linked to your Brand Kit. Click to edit the source."
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                {SOURCE_LABELS[selectedElement._source] || 'Linked'}
                <span className="text-indigo-400">↗</span>
              </button>
              <div className="w-px h-5 bg-gray-200 mx-1" />
            </>
          )}

          {/* Edit text — the explicit way to change WHAT the text says, in the
              same toolbar as the styling (HOW). Double-click still works and is
              hinted on the selected element; this button makes it discoverable
              so the two reinforce each other instead of being a hidden gesture. */}
          {selectedElement?.type === 'text' && (
            <button
              onClick={onEditText}
              className="flex items-center gap-1.5 h-7 px-2.5 rounded border border-gray-300 text-gray-700 hover:bg-gray-50 text-[11px] font-medium"
              title="Edit the text content (or double-click the text)"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" /><path d="M9 20h6" /><path d="M12 4v16" /></svg>
              Edit text
            </button>
          )}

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

          {/* Align to page */}
          {selectedElement && onAlignToPage && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <div className="flex gap-0.5">
                {[
                  { dir: 'left', title: 'Align left', path: 'M4 2v20M8 6h12M8 12h8M8 18h12' },
                  { dir: 'center-h', title: 'Center horizontally', path: 'M12 2v20M6 6h12M8 12h8M6 18h12' },
                  { dir: 'right', title: 'Align right', path: 'M20 2v20M4 6h12M8 12h8M4 18h12' },
                  { dir: 'top', title: 'Align top', path: 'M2 4h20M6 8v12M12 8v8M18 8v12' },
                  { dir: 'center-v', title: 'Center vertically', path: 'M2 12h20M6 6v12M12 8v8M18 6v12' },
                  { dir: 'bottom', title: 'Align bottom', path: 'M2 20h20M6 4v12M12 8v8M18 4v12' },
                ].map(({ dir, title, path }) => (
                  <button
                    key={dir}
                    onClick={() => onAlignToPage(dir)}
                    className="w-6 h-6 flex items-center justify-center rounded hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors"
                    title={title}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={path} />
                    </svg>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Layer ordering */}
          {selectedElement && selectedCount === 1 && onLayerAction && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <div className="flex gap-0.5">
                {[
                  { action: 'sendToBack', title: 'Flytta längst bak', path: 'M3 21h18M3 17h18M3 9h18M3 5h8' },
                  { action: 'moveBack', title: 'Flytta bak', path: 'M3 17h18M3 13h18M3 5h10' },
                  { action: 'moveForward', title: 'Flytta fram', path: 'M3 17h10M3 9h18M3 5h18' },
                  { action: 'bringToFront', title: 'Flytta längst fram', path: 'M3 21h8M3 9h18M3 5h18M3 1h18' },
                ].map(({ action, title, path }) => (
                  <button
                    key={action}
                    onClick={() => onLayerAction(action)}
                    className="w-6 h-6 flex items-center justify-center rounded hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 transition-colors"
                    title={title}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={path} />
                    </svg>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Background edit mode — clear label + obvious exit so users are
              never trapped in a mode they can only leave via ESC. */}
          {bgEditMode && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <span className="text-[11px] font-medium text-indigo-600">Editing background</span>

              {/* Fill (cover) vs Fit (contain) */}
              <div className="flex rounded border border-gray-300 overflow-hidden">
                <button
                  onClick={() => onBgFitChange?.('cover')}
                  className={`text-[10px] px-2 py-1 ${bgFit === 'cover' ? 'bg-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                  title="Fill the page (crop to cover)"
                >
                  Fill
                </button>
                <button
                  onClick={() => onBgFitChange?.('contain')}
                  className={`text-[10px] px-2 py-1 border-l border-gray-300 ${bgFit === 'contain' ? 'bg-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                  title="Fit the whole image on the page"
                >
                  Fit
                </button>
              </div>

              {/* Zoom */}
              <span className="text-[10px] text-gray-500">Zoom</span>
              <input
                type="range" min={50} max={300}
                value={Math.round(bgScale * 100)}
                onChange={(e) => onBgScaleChange?.(Number(e.target.value) / 100)}
                className="w-20 accent-indigo-500"
                title="Zoom the background image"
              />
              <span className="text-[10px] text-gray-500 w-8">{Math.round(bgScale * 100)}%</span>

              {/* Opacity */}
              <span className="text-[10px] text-gray-500">Opacity</span>
              <input
                type="range" min={0} max={100}
                value={Math.round((bgOpacity ?? 1) * 100)}
                onChange={(e) => onBgOpacityChange(Number(e.target.value) / 100)}
                className="w-16 accent-indigo-500"
              />
              <span className="text-[10px] text-gray-500 w-7">{Math.round((bgOpacity ?? 1) * 100)}%</span>

              <button
                onClick={onRecenterBg}
                className="text-[11px] px-2.5 py-1 rounded border border-gray-300 text-gray-600 hover:bg-gray-50"
                title="Reset position & zoom"
              >
                Recenter
              </button>
              <button
                onClick={onExitBgEdit}
                className="text-[11px] px-2.5 py-1 rounded bg-indigo-500 text-white hover:bg-indigo-600"
              >
                Done
              </button>
            </>
          )}

          {/* Text formatting */}
          {isText && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <FontPicker
                value={selectedElement.fontFamily || 'Arial'}
                onChange={(v) => onUpdateElement({ fontFamily: v })}
                previewText={selectedElement.content}
              />
              <input
                type="number" min={8} max={120}
                value={selectedElement.fontSize || 16}
                onChange={(e) => onUpdateElement({ fontSize: Number(e.target.value) })}
                className="text-xs border rounded px-1 py-0.5 w-12"
              />
              <select
                value={selectedElement.fontWeight || 400}
                onChange={(e) => onUpdateElement({ fontWeight: Number(e.target.value) })}
                className="text-xs border rounded px-1 py-0.5"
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
                className={`text-xs px-1.5 py-0.5 rounded border ${selectedElement.fontStyle === 'italic' ? 'bg-gray-200 border-gray-400' : 'border-gray-300'}`}
                style={{ fontStyle: 'italic' }}
              >I</button>
              <input
                type="color"
                value={selectedElement.color || '#000000'}
                onChange={(e) => onUpdateElement({ color: e.target.value })}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />

              <div className="w-px h-5 bg-gray-200 mx-1" />

              {/* Line height */}
              <div className="flex items-center gap-1" title="Line height">
                <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
                </svg>
                <input
                  type="number" min={0.5} max={4} step={0.1}
                  value={selectedElement.lineHeight ?? 1.4}
                  onChange={(e) => onUpdateElement({ lineHeight: Number(e.target.value) })}
                  className="text-xs border rounded px-1 py-0.5 w-12"
                />
              </div>

              {/* Letter spacing */}
              <div className="flex items-center gap-1" title="Letter spacing (px)">
                <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                </svg>
                <input
                  type="number" min={-5} max={20} step={0.5}
                  value={selectedElement.letterSpacing ?? 0}
                  onChange={(e) => onUpdateElement({ letterSpacing: Number(e.target.value) })}
                  className="text-xs border rounded px-1 py-0.5 w-12"
                />
              </div>
            </>
          )}

          {/* Shape properties */}
          {isShape && (
            <>
              <div className="w-px h-5 bg-gray-200 mx-1" />
              <div className="flex items-center gap-1" title="Fill color">
                <span className="text-[10px] text-gray-400">Fill</span>
                <input
                  type="color"
                  value={selectedElement.fill || '#3B82F6'}
                  onChange={(e) => onUpdateElement({ fill: e.target.value })}
                  className="w-6 h-6 p-0 border rounded cursor-pointer"
                />
              </div>
              <div className="flex items-center gap-1" title="Border color">
                <span className="text-[10px] text-gray-400">Border</span>
                <input
                  type="color"
                  value={selectedElement.stroke || '#000000'}
                  onChange={(e) => onUpdateElement({ stroke: e.target.value })}
                  className="w-6 h-6 p-0 border rounded cursor-pointer"
                />
              </div>
              <div className="flex items-center gap-1" title="Border width">
                <input
                  type="number" min={0} max={20} step={1}
                  value={selectedElement.strokeWidth ?? 0}
                  onChange={(e) => onUpdateElement({ strokeWidth: Number(e.target.value) })}
                  className="text-xs border rounded px-1 py-0.5 w-10"
                />
                <span className="text-[10px] text-gray-400">px</span>
              </div>
              {selectedElement.shape === 'rectangle' && (
                <div className="flex items-center gap-1" title="Corner radius">
                  <span className="text-[10px] text-gray-400">Radius</span>
                  <input
                    type="number" min={0} max={100} step={1}
                    value={selectedElement.borderRadius ?? 0}
                    onChange={(e) => onUpdateElement({ borderRadius: Number(e.target.value) })}
                    className="text-xs border rounded px-1 py-0.5 w-10"
                  />
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Spacer + page info */}
      <div className="flex-1" />

      {pageInfo.total > 0 && (
        <span className="text-xs text-gray-500">
          Page {pageInfo.current} of {pageInfo.total}
        </span>
      )}

      {/* Spacing inspector toggle */}
      {!editingPageId && onToggleSpacing && (
        <button
          onClick={onToggleSpacing}
          className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-colors ${
            spacingMode
              ? 'bg-indigo-50 border-indigo-400 text-indigo-600'
              : 'border-gray-200 text-gray-400 hover:text-gray-600 hover:bg-gray-50'
          }`}
          title={spacingMode ? 'Hide spacing guides' : 'Show spacing guides'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 3H3M21 21H3M12 7v10M8 7l4-4 4 4M8 17l4 4 4-4" />
          </svg>
        </button>
      )}

      {/* Presentation mode button */}
      {!editingPageId && onPresentation && pageInfo.total > 0 && (
        <button
          onClick={onPresentation}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-900 hover:bg-gray-800 text-white transition-colors"
          title="Present catalog"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5,3 19,12 5,21" />
          </svg>
        </button>
      )}

      {/* Export button — dispatches event listened by CatalogPage */}
      {!editingPageId && (
        <>
          <div className="w-px h-5 bg-gray-200 mx-0.5" />
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('produlog:open-export'))}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-colors"
            title="Export"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}

function SelectionChip({ type, count }) {
  const TYPE_META = {
    text: { label: 'Text', icon: 'M4 7V4h16v3M9 20h6M12 4v16' },
    shape: { label: 'Shape', icon: 'M3 3h18v18H3z' },
    image: { label: 'Image', icon: 'M3 3h18v18H3zM8.5 8.5v.01M21 15l-5-5L5 21' },
    multi: { label: '', icon: 'M9 3h6v6H9zM15 9h6v6h-6zM3 15h6v6H3z' },
  };
  const meta = TYPE_META[type];
  if (!meta) return null;
  const label = type === 'multi' ? `${count} selected` : `Editing ${meta.label}`;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 bg-indigo-100/70 border border-indigo-200/70 rounded-full px-2.5 py-1">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={meta.icon} />
      </svg>
      {label}
    </span>
  );
}

const SHAPES = [
  { key: 'rectangle', label: 'Rectangle', preview: <rect x="2" y="2" width="20" height="20" rx="2" /> },
  { key: 'circle', label: 'Circle', preview: <circle cx="12" cy="12" r="10" /> },
  { key: 'triangle', label: 'Triangle', preview: <polygon points="12,2 22,22 2,22" /> },
  { key: 'diamond', label: 'Diamond', preview: <polygon points="12,2 22,12 12,22 2,12" /> },
  { key: 'pentagon', label: 'Pentagon', preview: <polygon points="12,2 22,9 19,22 5,22 2,9" /> },
  { key: 'hexagon', label: 'Hexagon', preview: <polygon points="6,2 18,2 23,12 18,22 6,22 1,12" /> },
  { key: 'star', label: 'Star', preview: <polygon points="12,2 14.5,9 22,9 16,14 18,22 12,17.5 6,22 8,14 2,9 9.5,9" /> },
  { key: 'arrow', label: 'Arrow', preview: <polygon points="12,2 20,10 15,10 15,22 9,22 9,10 4,10" /> },
  { key: 'heart', label: 'Heart', preview: <path d="M12,21 C8,17 2,13 2,8 C2,4 5,2 8,2 C9.5,2 11,3 12,5 C13,3 14.5,2 16,2 C19,2 22,4 22,8 C22,13 16,17 12,21 Z" /> },
  { key: 'cross', label: 'Cross', preview: <polygon points="8,2 16,2 16,8 22,8 22,16 16,16 16,22 8,22 8,16 2,16 2,8 8,8" /> },
];

function ShapeMenu({ onAddShape }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="w-7 h-7 flex items-center justify-center rounded border border-gray-300 hover:bg-gray-50 text-gray-600"
        title="Add Shape"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-gray-200 rounded-lg shadow-xl p-2 w-52">
          <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-1 pb-1.5">Shapes</div>
          <div className="grid grid-cols-5 gap-1">
            {SHAPES.map(({ key, label, preview }) => (
              <button
                key={key}
                onClick={() => { onAddShape(key); setOpen(false); }}
                className="w-9 h-9 flex items-center justify-center rounded hover:bg-blue-50 transition-colors"
                title={label}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.5" strokeLinejoin="round">
                  {preview}
                </svg>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

