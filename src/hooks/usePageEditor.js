import { useState, useCallback, useRef, useEffect } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';
import { resizeImage } from '../components/catalog/EditorToolbar';

const SNAP_THRESHOLD = 5;

function computeGuides(elId, rect, allElements, pageW, pageH) {
  const guides = [];
  const snapped = { ...rect };
  const elCenterX = rect.x + rect.width / 2;
  const elCenterY = rect.y + rect.height / 2;
  const pageCenterX = pageW / 2;
  const pageCenterY = pageH / 2;
  let snappedX = false;
  let snappedY = false;

  if (Math.abs(elCenterX - pageCenterX) < SNAP_THRESHOLD) {
    snapped.x = pageCenterX - rect.width / 2;
    guides.push({ axis: 'v', pos: pageCenterX });
    snappedX = true;
  }
  if (Math.abs(elCenterY - pageCenterY) < SNAP_THRESHOLD) {
    snapped.y = pageCenterY - rect.height / 2;
    guides.push({ axis: 'h', pos: pageCenterY });
    snappedY = true;
  }

  for (const other of allElements) {
    if (other.id === elId) continue;
    const ocx = other.x + other.width / 2;
    const ocy = other.y + other.height / 2;
    if (!snappedX && Math.abs(elCenterX - ocx) < SNAP_THRESHOLD) {
      snapped.x = ocx - rect.width / 2;
      guides.push({ axis: 'v', pos: ocx });
      snappedX = true;
    }
    if (!snappedY && Math.abs(elCenterY - ocy) < SNAP_THRESHOLD) {
      snapped.y = ocy - rect.height / 2;
      guides.push({ axis: 'h', pos: ocy });
      snappedY = true;
    }
  }

  for (const other of allElements) {
    if (other.id === elId) continue;
    if (!snappedX && Math.abs(rect.x - other.x) < SNAP_THRESHOLD) {
      snapped.x = other.x; guides.push({ axis: 'v', pos: other.x }); snappedX = true;
    }
    if (!snappedX && Math.abs((rect.x + rect.width) - (other.x + other.width)) < SNAP_THRESHOLD) {
      snapped.x = other.x + other.width - rect.width; guides.push({ axis: 'v', pos: other.x + other.width }); snappedX = true;
    }
    if (!snappedY && Math.abs(rect.y - other.y) < SNAP_THRESHOLD) {
      snapped.y = other.y; guides.push({ axis: 'h', pos: other.y }); snappedY = true;
    }
    if (!snappedY && Math.abs((rect.y + rect.height) - (other.y + other.height)) < SNAP_THRESHOLD) {
      snapped.y = other.y + other.height - rect.height; guides.push({ axis: 'h', pos: other.y + other.height }); snappedY = true;
    }
  }

  return { guides, snapped };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export default function usePageEditor(pageId, pageWidthPx, pageHeightPx) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [contextMenu, setContextMenu] = useState(null);
  const [bgEditMode, setBgEditMode] = useState(false);
  const [guides, setGuides] = useState([]);
  const dragState = useRef({ startPositions: null, draggedId: null, ids: null });
  const lastSelectTime = useRef(0);
  const bgDrag = useRef(null);

  useEffect(() => {
    setSelectedIds([]);
    setContextMenu(null);
    setBgEditMode(false);
    setGuides([]);
  }, [pageId]);

  const page = useCatalogPageStore((s) => pageId ? s.specialPages[pageId] : null);
  const addElement = useCatalogPageStore((s) => s.addElement);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const removeElement = useCatalogPageStore((s) => s.removeElement);
  const setPageBackground = useCatalogPageStore((s) => s.setPageBackground);
  const clearPageBackground = useCatalogPageStore((s) => s.clearPageBackground);
  const setPageBgPosition = useCatalogPageStore((s) => s.setPageBgPosition);
  const setPageBgOpacity = useCatalogPageStore((s) => s.setPageBgOpacity);

  const selectedElements = page?.elements.filter((el) => selectedIds.includes(el.id)) || [];
  const primarySelected = selectedElements[0] || null;

  // --- Selection ---
  const handleSelectElement = useCallback(
    (id, action) => {
      if (action === 'delete') {
        for (const sid of selectedIds) removeElement(pageId, sid);
        setSelectedIds([]);
        return;
      }
      if (action === 'toggle') {
        setSelectedIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
        return;
      }
      if (!id && Date.now() - lastSelectTime.current < 300) return;
      if (id) lastSelectTime.current = Date.now();
      setSelectedIds(id ? [id] : []);
    },
    [pageId, selectedIds, removeElement]
  );

  // --- Multi-drag ---
  const handleMoveStart = useCallback(
    (elId) => {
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
    setGuides([]);
  }, []);

  // --- Element update with snap guides + multi-drag ---
  const handleUpdateElement = useCallback(
    (elId, partial) => {
      const ds = dragState.current;
      if (ds.startPositions && ds.draggedId === elId && ds.ids && ds.ids.length > 1 && partial.x !== undefined) {
        const startPos = ds.startPositions[elId];
        if (startPos) {
          const dx = partial.x - startPos.x;
          const dy = (partial.y ?? 0) - (startPos.y ?? 0);
          for (const id of ds.ids) {
            const sp = ds.startPositions[id];
            if (!sp) continue;
            if (id === elId) updateElement(pageId, id, partial);
            else updateElement(pageId, id, { x: sp.x + dx, y: sp.y + dy });
          }
          return;
        }
      }
      if (partial.x !== undefined && page) {
        const el = page.elements.find((e) => e.id === elId);
        if (el) {
          const newRect = {
            x: partial.x ?? el.x, y: partial.y ?? el.y,
            width: partial.width ?? el.width, height: partial.height ?? el.height,
          };
          const { guides: g, snapped } = computeGuides(elId, newRect, page.elements, pageWidthPx, pageHeightPx);
          setGuides(g);
          updateElement(pageId, elId, { ...partial, x: snapped.x, y: snapped.y });
          return;
        }
      }
      updateElement(pageId, elId, partial);
    },
    [pageId, updateElement, page, pageWidthPx, pageHeightPx]
  );

  // --- Add elements ---
  function handleAddText() {
    const id = addElement(pageId, {
      type: 'text', x: 40, y: 40, width: 200, height: 60,
      content: '', fontFamily: 'Arial', fontSize: 16,
      fontWeight: 'normal', fontStyle: 'normal', textAlign: 'left', color: '#000000',
    });
    setSelectedIds(id ? [id] : []);
  }

  function handleAddTextAt(x, y) {
    const id = addElement(pageId, {
      type: 'text', x, y, width: 200, height: 60,
      content: '', fontFamily: 'Arial', fontSize: 16,
      fontWeight: 'normal', fontStyle: 'normal', textAlign: 'left', color: '#000000',
    });
    setSelectedIds(id ? [id] : []);
  }

  function handleAddShape(shape = 'rectangle') {
    const id = addElement(pageId, {
      type: 'shape', x: 40, y: 40, width: 120, height: 120,
      shape, fill: '#3B82F6', stroke: '#000000', strokeWidth: 0, borderRadius: 0,
    });
    setSelectedIds(id ? [id] : []);
  }

  function handleAddImage({ src, width, height }) {
    const id = addElement(pageId, { type: 'image', x: 40, y: 40, width, height, src });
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
        type: 'image', x, y,
        width: Math.round(width * scale), height: Math.round(height * scale), src: dataUrl,
      });
      setSelectedIds(id ? [id] : []);
    };
    input.click();
  }

  function handleDelete() {
    for (const sid of selectedIds) removeElement(pageId, sid);
    setSelectedIds([]);
  }

  function handleToolbarUpdate(partial) {
    if (!primarySelected) return;
    updateElement(pageId, primarySelected.id, partial);
  }

  // --- Context menu ---
  function handleContextMenu(canvasX, canvasY, clientX, clientY) {
    let clickedId = null;
    for (const el of [...(page?.elements || [])].reverse()) {
      if (canvasX >= el.x && canvasX <= el.x + el.width && canvasY >= el.y && canvasY <= el.y + el.height) {
        clickedId = el.id; break;
      }
    }
    let effectiveIds = [...selectedIds];
    if (clickedId && !selectedIds.includes(clickedId)) {
      effectiveIds = [clickedId];
      setSelectedIds(effectiveIds);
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

  // --- Background drag ---
  function handleBgPointerDown(e, zoom) {
    if (!bgEditMode) return;
    e.preventDefault();
    e.stopPropagation();
    bgDrag.current = {
      startX: e.clientX, startY: e.clientY,
      startPosX: page?.bgPositionX ?? 50, startPosY: page?.bgPositionY ?? 50,
      zoom: zoom || 1,
    };
    document.body.style.userSelect = 'none';
  }

  useEffect(() => {
    if (!bgEditMode) return;
    function onMove(e) {
      const d = bgDrag.current;
      if (!d) return;
      const z = d.zoom || 1;
      const dx = (e.clientX - d.startX) / z;
      const dy = (e.clientY - d.startY) / z;
      const nw = page?.bgNaturalWidth || pageWidthPx;
      const nh = page?.bgNaturalHeight || pageHeightPx;
      const sc = Math.max(pageWidthPx / nw, pageHeightPx / nh);
      const overflowX = nw * sc - pageWidthPx;
      const overflowY = nh * sc - pageHeightPx;
      let newX = d.startPosX, newY = d.startPosY;
      if (overflowX > 1) newX = clamp(d.startPosX - (dx / overflowX) * 100, 0, 100);
      if (overflowY > 1) newY = clamp(d.startPosY - (dy / overflowY) * 100, 0, 100);
      setPageBgPosition(pageId, newX, newY);
    }
    function onUp() {
      if (bgDrag.current) { bgDrag.current = null; document.body.style.userSelect = ''; }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => { document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); };
  }, [bgEditMode, page, pageWidthPx, pageHeightPx, pageId, setPageBgPosition]);

  return {
    page, selectedIds, selectedElements, primarySelected, guides,
    contextMenu, setContextMenu, bgEditMode, setBgEditMode,
    handleSelectElement, handleMoveStart, handleMoveEnd, handleUpdateElement,
    handleAddText, handleAddTextAt, handleAddShape, handleAddImage, handleAddImageAt,
    handleDelete, handleToolbarUpdate, handleContextMenu,
    alignToPage, alignToSelection, handleBgPointerDown,
    setBackground: (url, w, h) => setPageBackground(pageId, url, w, h),
    clearBackground: () => { clearPageBackground(pageId); setBgEditMode(false); },
    setBgPosition: (x, y) => setPageBgPosition(pageId, x, y),
    setBgOpacity: (v) => setPageBgOpacity(pageId, v),
  };
}
