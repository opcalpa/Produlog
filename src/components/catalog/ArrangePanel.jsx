import { useMemo, useState, useEffect } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { resolveFreeEls, autoAxis as autoAxisFor, currentGap, layoutWithGap, align as alignEls } from '../../lib/arrangeFreeObjects';
import { useT } from '../../i18n/useI18n';

// Arrange controls for a multi-selection of free overlay objects (text / shape /
// image). Shown in the Inspector whenever 2+ free elements are selected. Mirrors
// the align + distribute + spacing affordances of Slides / Keynote / Figma:
//   • Align the selected objects to each other (6 edges/centres)
//   • Distribute them with EQUAL gaps (horizontal / vertical)
//   • A gap slider to dial the exact uniform spacing live
// All edits write x/y via updateElement, so undo/redo + persist come for free.
// Geometry lives in lib/arrangeFreeObjects so the right-click menu shares it.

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

export default function ArrangePanel({ selectedIds, onSnapshot }) {
  const t = useT();
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const snapshot = useCatalogPageStore((s) => s.snapshot);

  const { pageId, els } = useMemo(
    () => resolveFreeEls(specialPages, selectedIds),
    [specialPages, selectedIds]
  );

  // Auto-pick the dominant axis from the selection's spread (wider → horizontal).
  const autoAxis = useMemo(() => autoAxisFor(els), [els]);

  const [axis, setAxis] = useState(autoAxis);
  useEffect(() => { setAxis(autoAxis); }, [autoAxis]);

  const sorted = useMemo(() => {
    const posKey = axis === 'h' ? 'x' : 'y';
    return [...els].sort((a, b) => a[posKey] - b[posKey]);
  }, [els, axis]);

  const [gap, setGap] = useState(0);
  useEffect(() => { setGap(currentGap(sorted, axis)); }, [sorted, axis]);

  if (!pageId || els.length < 2) return null;

  const layout = (g) => layoutWithGap(updateElement, pageId, els, axis, g);
  const distribute = () => { (onSnapshot || snapshot)(); layout(currentGap(sorted, axis)); };
  const align = (dir) => { (onSnapshot || snapshot)(); alignEls(updateElement, pageId, els, dir); };

  const alignBtns = [
    { dir: 'left', icon: 'M4 4v16M7 6h10M7 12h7', title: t('arrangeAlignLeft') },
    { dir: 'centerH', icon: 'M12 4v16M6 6h12M7 12h10', title: t('arrangeCenterH') },
    { dir: 'right', icon: 'M20 4v16M7 6h10M10 12h7', title: t('arrangeAlignRight') },
    { dir: 'top', icon: 'M4 4h16M6 7v10M12 7v7', title: t('arrangeAlignTop') },
    { dir: 'centerV', icon: 'M4 12h16M6 6v12M12 7v10', title: t('arrangeCenterV') },
    { dir: 'bottom', icon: 'M4 20h16M6 7v10M12 10v7', title: t('arrangeAlignBottom') },
  ];

  return (
    <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={HEAD}>{t('arrangeTitle', els.length)}</div>

      {/* Align to each other */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        {alignBtns.map((b) => (
          <button key={b.dir} type="button" title={b.title} onClick={() => align(b.dir)} style={btn}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={b.icon} /></svg>
          </button>
        ))}
      </div>

      {/* Distribute axis + equal-gap action */}
      <div className="pl-mono pl-caps" style={HEAD}>{t('arrangeDistribute')}</div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        <button type="button" className="pl-mono pl-caps" style={seg(axis === 'h')} onClick={() => setAxis('h')}>{t('arrangeHorizontal')}</button>
        <button type="button" className="pl-mono pl-caps" style={seg(axis === 'v')} onClick={() => setAxis('v')}>{t('arrangeVertical')}</button>
      </div>
      <button type="button" className="pl-mono pl-caps" onClick={distribute}
        style={{ ...btn, padding: '7px 0', fontSize: 9, letterSpacing: '0.06em', marginBottom: 10 }}>
        {t('arrangeEvenSpacing')}
      </button>

      {/* Uniform gap slider */}
      <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
        <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{t('arrangeGap')}</span>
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
