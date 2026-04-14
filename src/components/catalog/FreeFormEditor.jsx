import { useState, useCallback, useRef, useEffect } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import EditorToolbar, { resizeImage } from './EditorToolbar';
import EditorCanvas from './EditorCanvas';

const MM_TO_PX = 3.78;

export default function FreeFormEditor({ pageId, size, onDone }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [contextMenu, setContextMenu] = useState(null);
  const [bgEditMode, setBgEditMode] = useState(false);
  const dragState = useRef({ startPositions: null, draggedId: null, ids: null });
  const lastSelectTime = useRef(0);

  const page = useCatalogPageStore((s) => s.specialPages[pageId]);
  const addElement = useCatalogPageStore((s) => s.addElement);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const removeElement = useCatalogPageStore((s) => s.removeElement);
  const setPageBackground = useCatalogPageStore((s) => s.setPageBackground);
  const clearPageBackground = useCatalogPageStore((s) => s.clearPageBackground);
  const snapshot = useCatalogPageStore((s) => s.snapshot);
  const setPageBgPosition = useCatalogPageStore((s) => s.setPageBgPosition);
  const setPageBgOpacity = useCatalogPageStore((s) => s.setPageBgOpacity);
  const bringToFront = useCatalogPageStore((s) => s.bringToFront);
  const sendToBack = useCatalogPageStore((s) => s.sendToBack);
  const moveForward = useCatalogPageStore((s) => s.moveForward);
  const moveBack = useCatalogPageStore((s) => s.moveBack);

  const pageWidthPx = size.width * MM_TO_PX;
  const pageHeightPx = size.height * MM_TO_PX;

  const selectedElements = page?.elements.filter((el) => selectedIds.includes(el.id)) || [];
  const primarySelected = selectedElements[0] || null;

  // Close context menu on Escape
  useEffect(() => {
    if (!contextMenu) return;
    function handleKey(e) {
      if (e.key === 'Escape') setContextMenu(null);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [contextMenu]);

  // --- Selection ---
  const handleSelectElement = useCallback(
    (id, action) => {
      if (action === 'delete') {
        for (const sid of selectedIds) {
          removeElement(pageId, sid);
        }
        setSelectedIds([]);
        return;
      }
      if (action === 'toggle') {
        setSelectedIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
        return;
      }
      // Guard against accidental deselect caused by toolbar layout shift
      if (!id && Date.now() - lastSelectTime.current < 300) {
        return;
      }
      if (id) {
        lastSelectTime.current = Date.now();
      }
      setSelectedIds(id ? [id] : []);
    },
    [pageId, selectedIds, removeElement]
  );

  // --- Multi-drag ---
  const handleMoveStart = useCallback(
    (elId) => {
      // Snapshot before move for undo support
      useCatalogPageStore.getState().snapshot();
      // Capture initial positions of all elements that will move
      const ids = selectedIds.includes(elId) ? selectedIds : [elId];
      const positions = {};
      for (const id of ids) {
        const el = page?.elements.find((e) => e.id === id);
        if (el) positions[id] = { x: el.x, y: el.y };
      }
      dragState.current = { startPositions: positions, draggedId: elId, ids };
    },
    [selectedIds, page]
  );

  const handleMoveEnd = useCallback(() => {
    dragState.current = { startPositions: null, draggedId: null, ids: null };
  }, []);

  const handleUpdateElement = useCallback(
    (elId, partial) => {
      const ds = dragState.current;
      // Multi-drag: apply delta to all selected elements
      if (ds.startPositions && ds.draggedId === elId && ds.ids && ds.ids.length > 1 && partial.x !== undefined) {
        const startPos = ds.startPositions[elId];
        if (startPos) {
          const dx = partial.x - startPos.x;
          const dy = (partial.y ?? 0) - (startPos.y ?? 0);
          for (const id of ds.ids) {
            const sp = ds.startPositions[id];
            if (!sp) continue;
            if (id === elId) {
              updateElement(pageId, id, partial);
            } else {
              updateElement(pageId, id, { x: sp.x + dx, y: sp.y + dy });
            }
          }
          return;
        }
      }
      updateElement(pageId, elId, partial);
    },
    [pageId, updateElement]
  );

  // --- Add elements ---
  function handleAddText() {
    const id = addElement(pageId, {
      type: 'text',
      x: 40,
      y: 40,
      width: 200,
      height: 60,
      content: '',
      fontFamily: 'Arial',
      fontSize: 16,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      color: '#000000',
    });
    setSelectedIds(id ? [id] : []);
  }

  function handleAddTextAt(x, y) {
    const id = addElement(pageId, {
      type: 'text',
      x,
      y,
      width: 200,
      height: 60,
      content: '',
      fontFamily: 'Arial',
      fontSize: 16,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      color: '#000000',
    });
    setSelectedIds(id ? [id] : []);
  }

  function handleAddImage({ src, width, height }) {
    const id = addElement(pageId, {
      type: 'image',
      x: 40,
      y: 40,
      width,
      height,
      src,
    });
    setSelectedIds(id ? [id] : []);
  }

  function handleAddImageAt(x, y) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const { dataUrl, width, height } = await resizeImage(file);
      const scale = Math.min(300 / width, 300 / height, 1);
      const id = addElement(pageId, {
        type: 'image',
        x,
        y,
        width: Math.round(width * scale),
        height: Math.round(height * scale),
        src: dataUrl,
      });
      setSelectedIds(id ? [id] : []);
    };
    input.click();
  }

  function handleDelete() {
    for (const sid of selectedIds) {
      removeElement(pageId, sid);
    }
    setSelectedIds([]);
  }

  function handleToolbarUpdate(partial) {
    if (!primarySelected) return;
    updateElement(pageId, primarySelected.id, partial);
  }

  // --- Context menu ---
  function handleContextMenu({ clientX, clientY, canvasX, canvasY }) {
    // Hit-test: find element under cursor (last rendered = highest)
    let clickedId = null;
    for (const el of [...(page?.elements || [])].reverse()) {
      if (canvasX >= el.x && canvasX <= el.x + el.width && canvasY >= el.y && canvasY <= el.y + el.height) {
        clickedId = el.id;
        break;
      }
    }

    let effectiveIds = [...selectedIds];
    if (clickedId) {
      if (!selectedIds.includes(clickedId)) {
        effectiveIds = [clickedId];
        setSelectedIds(effectiveIds);
      }
    }

    setContextMenu({ clientX, clientY, canvasX, canvasY, effectiveIds });
  }

  // --- Alignment ---
  function alignToPage(direction) {
    const ids = contextMenu?.effectiveIds ?? selectedIds;
    const elements = page?.elements.filter((el) => ids.includes(el.id)) || [];
    for (const el of elements) {
      let update = {};
      switch (direction) {
        case 'left':    update = { x: 0 }; break;
        case 'centerH': update = { x: (pageWidthPx - el.width) / 2 }; break;
        case 'right':   update = { x: pageWidthPx - el.width }; break;
        case 'top':     update = { y: 0 }; break;
        case 'centerV': update = { y: (pageHeightPx - el.height) / 2 }; break;
        case 'bottom':  update = { y: pageHeightPx - el.height }; break;
      }
      updateElement(pageId, el.id, update);
    }
    setContextMenu(null);
  }

  function alignToSelection(direction) {
    const ids = contextMenu?.effectiveIds ?? selectedIds;
    const elements = page?.elements.filter((el) => ids.includes(el.id)) || [];
    if (elements.length < 2) return;

    const minX = Math.min(...elements.map((e) => e.x));
    const maxX = Math.max(...elements.map((e) => e.x + e.width));
    const minY = Math.min(...elements.map((e) => e.y));
    const maxY = Math.max(...elements.map((e) => e.y + e.height));

    for (const el of elements) {
      let update = {};
      switch (direction) {
        case 'left':    update = { x: minX }; break;
        case 'centerH': update = { x: (minX + maxX) / 2 - el.width / 2 }; break;
        case 'right':   update = { x: maxX - el.width }; break;
        case 'top':     update = { y: minY }; break;
        case 'centerV': update = { y: (minY + maxY) / 2 - el.height / 2 }; break;
        case 'bottom':  update = { y: maxY - el.height }; break;
      }
      updateElement(pageId, el.id, update);
    }
    setContextMenu(null);
  }

  if (!page) return null;

  const ctxIds = contextMenu?.effectiveIds ?? [];
  const ctxHasSelection = ctxIds.length > 0;
  const ctxMultiSelect = ctxIds.length >= 2;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <EditorToolbar
        selectedElement={primarySelected}
        selectedCount={selectedIds.length}
        onDone={onDone}
        onAddText={handleAddText}
        onAddImage={handleAddImage}
        onDelete={handleDelete}
        onUpdateElement={handleToolbarUpdate}
        pageType={page?.type}
        backgroundImage={page?.backgroundImage}
        onSetBackground={(dataUrl, w, h) => setPageBackground(pageId, dataUrl, w, h)}
        onClearBackground={() => { clearPageBackground(pageId); setBgEditMode(false); }}
        bgEditMode={bgEditMode}
        bgOpacity={page?.bgOpacity}
        onBgOpacityChange={(v) => setPageBgOpacity(pageId, v)}
      />
      <EditorCanvas
        page={page}
        pageWidthPx={pageWidthPx}
        pageHeightPx={pageHeightPx}
        selectedElementIds={selectedIds}
        onSelectElement={handleSelectElement}
        onUpdateElement={handleUpdateElement}
        onMoveStart={handleMoveStart}
        onMoveEnd={handleMoveEnd}
        onContextMenu={handleContextMenu}
        bgEditMode={bgEditMode}
        onBgEditModeChange={setBgEditMode}
        onBgPositionChange={(x, y) => setPageBgPosition(pageId, x, y)}
        onDropAsset={({ src, name, x, y, imageId, role, folderId }) => {
          const id = addElement(pageId, {
            type: 'image',
            src,
            name,
            x,
            y,
            width: 200,
            height: 200,
            ...(imageId ? { libraryRef: { imageId, role: role || null, folderId: folderId || null } } : {}),
          });
          setSelectedIds(id ? [id] : []);
        }}
      />

      {/* Context menu */}
      {contextMenu && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-50"
            onClick={() => setContextMenu(null)}
            onContextMenu={(e) => { e.preventDefault(); setContextMenu(null); }}
          />
          {/* Menu */}
          <div
            className="fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[180px]"
            style={{
              left: Math.min(contextMenu.clientX, window.innerWidth - 220),
              top: Math.min(contextMenu.clientY, window.innerHeight - 400),
            }}
          >
            {/* Create actions */}
            <button
              className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              onClick={() => { handleAddTextAt(contextMenu.canvasX, contextMenu.canvasY); setContextMenu(null); }}
            >
              Add Text
            </button>
            <button
              className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              onClick={() => { handleAddImageAt(contextMenu.canvasX, contextMenu.canvasY); setContextMenu(null); }}
            >
              Add Image
            </button>

            {/* Align to page */}
            {ctxHasSelection && (
              <>
                <div className="border-t border-gray-100 my-1" />
                <div className="px-3 py-1 text-[10px] font-medium text-gray-400 uppercase tracking-wider">Align to Page</div>
                <div className="px-2 py-1 flex gap-1">
                  {[
                    { dir: 'left', label: 'Left', icon: 'M4 4v16M7 6h10M7 12h7' },
                    { dir: 'centerH', label: 'Center', icon: 'M12 4v16M6 6h12M7 12h10' },
                    { dir: 'right', label: 'Right', icon: 'M20 4v16M7 6h10M10 12h7' },
                  ].map(({ dir, label, icon }) => (
                    <button
                      key={dir}
                      title={label}
                      onClick={() => alignToPage(dir)}
                      className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-gray-600 flex items-center justify-center"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={icon} /></svg>
                    </button>
                  ))}
                </div>
                <div className="px-2 pb-1 flex gap-1">
                  {[
                    { dir: 'top', label: 'Top', icon: 'M4 4h16M6 7v10M12 7v7' },
                    { dir: 'centerV', label: 'Middle', icon: 'M4 12h16M6 6v12M12 7v10' },
                    { dir: 'bottom', label: 'Bottom', icon: 'M4 20h16M6 7v10M12 10v7' },
                  ].map(({ dir, label, icon }) => (
                    <button
                      key={dir}
                      title={label}
                      onClick={() => alignToPage(dir)}
                      className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-gray-600 flex items-center justify-center"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={icon} /></svg>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Align to each other */}
            {ctxMultiSelect && (
              <>
                <div className="border-t border-gray-100 my-1" />
                <div className="px-3 py-1 text-[10px] font-medium text-gray-400 uppercase tracking-wider">Align to Each Other</div>
                <div className="px-2 py-1 flex gap-1">
                  {[
                    { dir: 'left', label: 'Left' },
                    { dir: 'centerH', label: 'Center' },
                    { dir: 'right', label: 'Right' },
                  ].map(({ dir, label }) => (
                    <button
                      key={dir}
                      title={label}
                      onClick={() => alignToSelection(dir)}
                      className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-xs text-gray-600"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="px-2 pb-1 flex gap-1">
                  {[
                    { dir: 'top', label: 'Top' },
                    { dir: 'centerV', label: 'Middle' },
                    { dir: 'bottom', label: 'Bottom' },
                  ].map(({ dir, label }) => (
                    <button
                      key={dir}
                      title={label}
                      onClick={() => alignToSelection(dir)}
                      className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-xs text-gray-600"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Layer ordering — single element only */}
            {ctxHasSelection && !ctxMultiSelect && (
              <>
                <div className="border-t border-gray-100 my-1" />
                <div className="px-3 py-1 text-[10px] font-medium text-gray-400 uppercase tracking-wider">Lager</div>
                {[
                  { label: 'Flytta längst fram', action: () => bringToFront(pageId, ctxIds[0]) },
                  { label: 'Flytta fram', action: () => moveForward(pageId, ctxIds[0]) },
                  { label: 'Flytta bak', action: () => moveBack(pageId, ctxIds[0]) },
                  { label: 'Flytta längst bak', action: () => sendToBack(pageId, ctxIds[0]) },
                ].map(({ label, action }) => (
                  <button
                    key={label}
                    className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                    onClick={() => { action(); setContextMenu(null); }}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}

            {/* Delete */}
            {ctxHasSelection && (
              <>
                <div className="border-t border-gray-100 my-1" />
                <button
                  className="w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                  onClick={() => {
                    for (const id of ctxIds) removeElement(pageId, id);
                    setSelectedIds([]);
                    setContextMenu(null);
                  }}
                >
                  Delete{ctxIds.length > 1 ? ` (${ctxIds.length})` : ''}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
