import { useMemo, useState, useEffect } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';

// Arrange controls for a multi-selection of free overlay objects (text / shape /
// image). Shown in the Inspector whenever 2+ free elements are selected. Mirrors
// the align + distribute + spacing affordances of Slides / Keynote / Figma:
//   • Align the selected objects to each other (6 edges/centres)
//   • Distribute them with EQUAL gaps (horizontal / vertical)
//   • A gap slider to dial the exact uniform spacing live
// All edits write x/y via updateElement, so undo/redo + persist come for free.

// Find the page + element objects for the selected ids. A selection lives on a
// single page, so we return the first page that holds any of them.
function resolveFreeEls(specialPages, ids) {
  const idSet = new Set(ids);
  for (const [pageId, page] of Object.entries(specialPages || {})) {
    const els = (page?.elements || []).filter((el) => idSet.has(el.id));
    if (els.length >= 2) return { pageId, els };
  }
  return { pageId: null, els: [] };
}

const btn = {
  flex: 1, padding: '6px 0', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)',
};
const seg = (active) => ({
  flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer', letterSpacing: '0.06em',
  background: active ? 'var(--accent)' : 'transparent',
  color: active ? 'var(--bg)' : 'var(--fg-3)',
  border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
});
const HEAD = { fontSize: 9, color: 'var(--fg-3)', letterSpacing: '0.08em', margin: '0 0 6px' };

// Equal-gap from the current bounding span (keeps first + last in place).
function currentGap(sorted, axis) {
  if (sorted.length < 2) return 0;
  const sizeKey = axis === 'h' ? 'width' : 'height';
  const posKey = axis === 'h' ? 'x' : 'y';
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const span = (last[posKey] + last[sizeKey]) - first[posKey];
  const sumSize = sorted.reduce((s, e) => s + e[sizeKey], 0);
  return Math.max(0, Math.round((span - sumSize) / (sorted.length - 1)));
}

export default function ArrangePanel({ selectedIds, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const snapshot = useCatalogPageStore((s) => s.snapshot);

  const { pageId, els } = useMemo(
    () => resolveFreeEls(specialPages, selectedIds),
    [specialPages, selectedIds]
  );

  // Auto-pick the dominant axis from the selection's spread (wider → horizontal).
  const autoAxis = useMemo(() => {
    if (els.length < 2) return 'h';
    const xs = els.map((e) => e.x + e.width / 2);
    const ys = els.map((e) => e.y + e.height / 2);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    return spanY > spanX ? 'v' : 'h';
  }, [els]);

  const [axis, setAxis] = useState(autoAxis);
  useEffect(() => { setAxis(autoAxis); }, [autoAxis]);

  const sorted = useMemo(() => {
    const posKey = axis === 'h' ? 'x' : 'y';
    return [...els].sort((a, b) => a[posKey] - b[posKey]);
  }, [els, axis]);

  const [gap, setGap] = useState(0);
  useEffect(() => { setGap(currentGap(sorted, axis)); }, [sorted, axis]);

  if (!pageId || els.length < 2) return null;

  // Lay the (sorted) objects out sequentially from the first, with `g` px gaps.
  const layout = (g) => {
    const sizeKey = axis === 'h' ? 'width' : 'height';
    const posKey = axis === 'h' ? 'x' : 'y';
    let cursor = sorted[0][posKey];
    for (const el of sorted) {
      updateElement(pageId, el.id, { [posKey]: Math.round(cursor) });
      cursor += el[sizeKey] + g;
    }
  };

  const distribute = () => { (onSnapshot || snapshot)(); layout(currentGap(sorted, axis)); };

  // Align the selection to each other along one edge/centre.
  const align = (dir) => {
    (onSnapshot || snapshot)();
    const minX = Math.min(...els.map((e) => e.x));
    const maxX = Math.max(...els.map((e) => e.x + e.width));
    const minY = Math.min(...els.map((e) => e.y));
    const maxY = Math.max(...els.map((e) => e.y + e.height));
    for (const el of els) {
      let u = {};
      switch (dir) {
        case 'left': u = { x: Math.round(minX) }; break;
        case 'centerH': u = { x: Math.round((minX + maxX) / 2 - el.width / 2) }; break;
        case 'right': u = { x: Math.round(maxX - el.width) }; break;
        case 'top': u = { y: Math.round(minY) }; break;
        case 'centerV': u = { y: Math.round((minY + maxY) / 2 - el.height / 2) }; break;
        case 'bottom': u = { y: Math.round(maxY - el.height) }; break;
      }
      updateElement(pageId, el.id, u);
    }
  };

  const alignBtns = [
    { dir: 'left', icon: 'M4 4v16M7 6h10M7 12h7', title: 'Align left' },
    { dir: 'centerH', icon: 'M12 4v16M6 6h12M7 12h10', title: 'Center horizontally' },
    { dir: 'right', icon: 'M20 4v16M7 6h10M10 12h7', title: 'Align right' },
    { dir: 'top', icon: 'M4 4h16M6 7v10M12 7v7', title: 'Align top' },
    { dir: 'centerV', icon: 'M4 12h16M6 6v12M12 7v10', title: 'Center vertically' },
    { dir: 'bottom', icon: 'M4 20h16M6 7v10M12 10v7', title: 'Align bottom' },
  ];

  return (
    <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={HEAD}>Arrange · {els.length}</div>

      {/* Align to each other */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        {alignBtns.map((b) => (
          <button key={b.dir} type="button" title={b.title} onClick={() => align(b.dir)} style={btn}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={b.icon} /></svg>
          </button>
        ))}
      </div>

      {/* Distribute axis + equal-gap action */}
      <div className="pl-mono pl-caps" style={HEAD}>Distribute</div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        <button type="button" className="pl-mono pl-caps" style={seg(axis === 'h')} onClick={() => setAxis('h')}>Horizontal</button>
        <button type="button" className="pl-mono pl-caps" style={seg(axis === 'v')} onClick={() => setAxis('v')}>Vertical</button>
      </div>
      <button type="button" className="pl-mono pl-caps" onClick={distribute}
        style={{ ...btn, padding: '7px 0', fontSize: 9, letterSpacing: '0.06em', marginBottom: 10 }}>
        Even spacing
      </button>

      {/* Uniform gap slider */}
      <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
        <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>Gap</span>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-2)' }}>{gap}px</span>
      </div>
      <input
        type="range" min={0} max={160} value={gap}
        onPointerDown={() => (onSnapshot || snapshot)()}
        onChange={(e) => { const g = Number(e.target.value); setGap(g); layout(g); }}
        style={{ width: '100%', accentColor: 'var(--accent)' }}
      />
    </div>
  );
}
