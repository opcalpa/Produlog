/* Right-side Inspector — Direction B (Instrument).
   Phase 4 chunk 4.4: selection-aware shell. Reads the parallel
   useCatalogSelection slice + the catalog overrides map. Ships the
   header (role · element-id · has-override badge), the global/override
   scope toggle (default per decision: override-if-exists-else-global),
   and the empty-state DocumentInspector. The actual edit controls
   (text / image / card bodies) are chunks 4.5–4.7 — routed here as
   labelled placeholders so the structure is in place. Built with
   Direction-B inline styles + tokens like EditorAppBar; .pl-root for
   the dark reset. Canonical: design-mode-interactive.html:449-491,
   editor-app.jsx:841-993. */

import { useState, useEffect, useMemo } from 'react';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useTableStore from '../../store/useTableStore';
import { FONT_LIST, FONT_WEIGHTS, preloadAllFonts } from '../../hooks/useGoogleFonts';
import {
  TEXT_INSPECTOR_ROLES,
  supportedFields,
  effectiveControls,
  globalPatch,
  overridePatch,
} from '../../lib/inspectorTextStyle';
import { hasAnyOverride } from '../../lib/catalogOverrides';

const ROLE_LABEL = {
  productName: 'Product name',
  productPrice: 'Price',
  productMeta: 'Meta',
  productDesc: 'Description',
  sectionTitle: 'Section title',
  productImage: 'Product image',
  productCard: 'Product card',
};

function roleLabel(role) {
  return ROLE_LABEL[role] || role || 'Element';
}

export default function EditorInspector({ onSnapshot, onReplaceImage }) {
  const selected = useCatalogSelectionStore((s) => s.selected);
  const overrides = useCatalogPageStore((s) => s.overrides);

  const single = selected.length === 1 ? selected[0] : null;
  const multi = selected.length > 1;

  const hasOverride = !!(single && hasAnyOverride(overrides[single.id]));

  // Count of sibling elements sharing this role on the canvas → the
  // "All <role>s · N" affordance. Read off the live DOM (renderers tag
  // every instance with data-role); cheap, recomputed per selection.
  const roleCount = useMemo(() => {
    if (!single || typeof document === 'undefined') return 0;
    try {
      return document.querySelectorAll(
        `.pl-design-canvas [data-role="${single.role}"]`
      ).length || 1;
    } catch {
      return 1;
    }
  }, [single]);

  // Scope is per-selection UI state. Decision: default to "override" when
  // the element already has one, else "global".
  const [scope, setScope] = useState('global');
  useEffect(() => {
    if (single) setScope(hasOverride ? 'override' : 'global');
  }, [single && single.id, hasOverride]);

  return (
    <div
      className="pl-root"
      style={{ width: 280, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)' }}
    >
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)', background: single || multi ? 'var(--bg-3)' : 'transparent' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>
          {multi ? 'Multi-selection' : single ? 'Selection · ' + roleLabel(single.role) : 'Inspector'}
        </div>
        {single ? (
          <div className="pl-mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', marginTop: 2, wordBreak: 'break-all' }}>
            {single.id}
            {hasOverride && (
              <span className="pl-mono pl-caps" style={{ marginLeft: 8, fontSize: 9, color: 'var(--warn)', whiteSpace: 'nowrap' }}>● override</span>
            )}
          </div>
        ) : multi ? (
          <div className="pl-mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', marginTop: 2 }}>
            {selected.length} elements
          </div>
        ) : (
          <div className="pl-mono" style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg)', marginTop: 2 }}>
            Nothing selected
          </div>
        )}

        {single && single.role !== 'productCard' && (
          <ScopeToggle scope={scope} setScope={setScope} role={single.role} roleCount={roleCount} />
        )}
      </div>

      {single ? (
        <SelectedBody single={single} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} />
      ) : multi ? (
        <MultiBody count={selected.length} />
      ) : (
        <DocumentInspector overrides={overrides} />
      )}
    </div>
  );
}

function ScopeToggle({ scope, setScope, role, roleCount }) {
  const label = roleLabel(role);
  return (
    <div style={{ marginTop: 12, padding: 8, background: 'var(--bg)', border: '1px solid var(--rule-2)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>Apply changes to</div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button
          onClick={() => setScope('global')}
          className="pl-mono pl-caps"
          style={{
            flex: 1, padding: '6px 8px', fontSize: 9, cursor: 'pointer',
            background: scope === 'global' ? 'var(--accent)' : 'transparent',
            color: scope === 'global' ? 'var(--bg)' : 'var(--fg-3)',
            border: '1px solid ' + (scope === 'global' ? 'var(--accent)' : 'var(--rule-2)'),
            fontWeight: scope === 'global' ? 600 : 400,
          }}
        >
          All {label}s · {roleCount}
        </button>
        <button
          onClick={() => setScope('override')}
          className="pl-mono pl-caps"
          style={{
            flex: 1, padding: '6px 8px', fontSize: 9, cursor: 'pointer',
            background: scope === 'override' ? 'var(--warn)' : 'transparent',
            color: scope === 'override' ? 'var(--bg)' : 'var(--fg-3)',
            border: '1px solid ' + (scope === 'override' ? 'var(--warn)' : 'var(--rule-2)'),
            fontWeight: scope === 'override' ? 600 : 400,
          }}
        >
          Just this · 1
        </button>
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6, lineHeight: 1.5 }}>
        {scope === 'global'
          ? `Changes affect every ${label.toLowerCase()} on every page.`
          : 'Changes override the global style for just this element.'}
      </div>
    </div>
  );
}

function BodyPlaceholder({ kind, phase }) {
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
      <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--accent)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', marginBottom: 6 }}>↳ {kind} controls</div>
        <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
          Selection + scope are live. The {kind.toLowerCase()} editing controls land in Phase {phase}.
        </div>
      </div>
    </div>
  );
}

function SelectedBody({ single, scope, hasOverride, onSnapshot, onReplaceImage }) {
  const role = single.role;
  if (TEXT_INSPECTOR_ROLES.includes(role)) {
    return <TextBody single={single} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} />;
  }
  if (role === 'productImage') {
    return <ImageBody single={single} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} />;
  }
  if (role === 'productCard') return <BodyPlaceholder kind="Card" phase="4.7" />;
  // Meta / section-title have no clean per-role global key yet — 4.7.
  return <BodyPlaceholder kind="Element" phase="4.7" />;
}

const ROW = { display: 'grid', gridTemplateColumns: '78px 1fr', alignItems: 'center', gap: 8, marginBottom: 8 };
const LABEL = { fontSize: 9, color: 'var(--fg-3)' };
const FIELD = {
  width: '100%', padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)',
  color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 0,
};

function TextBody({ single, scope, hasOverride, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const role = single.role;
  const overridePartial = overrides[single.id] && overrides[single.id].overrides;
  const eff = effectiveControls(role, scope, documentStyles, overridePartial);
  const fields = supportedFields(role, scope);
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';

  const apply = (field, value) => {
    onSnapshot?.();
    if (field === 'fontFamily') preloadAllFonts();
    if (isOverride) {
      const patch = overridePatch(field, value);
      if (patch) setOverride(single.id, role, patch);
    } else {
      const patch = globalPatch(role, field, value);
      if (patch) setDocumentStyle(patch);
    }
  };

  const onClear = () => {
    onSnapshot?.();
    clearOverride(single.id);
  };

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Typography</div>

        {fields.includes('fontFamily') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Family</span>
            <select className="pl-mono" style={FIELD} value={eff.fontFamily}
              onChange={(e) => apply('fontFamily', e.target.value)}>
              {!FONT_LIST.some((f) => f.value === eff.fontFamily) && (
                <option value={eff.fontFamily}>{eff.fontFamily}</option>
              )}
              {FONT_LIST.map((f) => <option key={f.value} value={f.value}>{f.name}</option>)}
            </select>
          </div>
        )}

        {fields.includes('fontSize') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Size</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={6} max={72} value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <input type="number" value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                className="pl-mono" style={{ ...FIELD, width: 52 }} />
            </div>
          </div>
        )}

        {fields.includes('fontWeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Weight</span>
            <select className="pl-mono" style={FIELD} value={eff.fontWeight}
              onChange={(e) => apply('fontWeight', e.target.value)}>
              {FONT_WEIGHTS.map((w) => (
                <option key={w.value} value={String(w.value)}>{w.label}</option>
              ))}
            </select>
          </div>
        )}

        {fields.includes('color') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Color</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(eff.color) ? eff.color : '#000000'}
                onChange={(e) => apply('color', e.target.value)}
                style={{ width: 28, height: 28, padding: 0, border: '1px solid var(--rule-2)', background: 'none', cursor: 'pointer' }} />
              <input value={eff.color} onChange={(e) => apply('color', e.target.value)}
                className="pl-mono" style={FIELD} />
            </div>
          </div>
        )}

        {fields.includes('italic') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Italic</span>
            <button onClick={() => apply('italic', !eff.italic)} className="pl-mono"
              style={{
                width: 34, height: 28, fontStyle: 'italic', fontSize: 14, cursor: 'pointer',
                background: eff.italic ? accent : 'transparent',
                color: eff.italic ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (eff.italic ? accent : 'var(--rule-2)'),
              }}>I</button>
          </div>
        )}

        {fields.includes('lineHeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Line ht</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0.8} max={2.4} step={0.05} value={eff.lineHeight}
                onChange={(e) => apply('lineHeight', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 32, textAlign: 'right' }}>{Number(eff.lineHeight).toFixed(2)}</span>
            </div>
          </div>
        )}

        {fields.includes('letterSpacing') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Letter</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={-3} max={12} step={0.5} value={eff.letterSpacing}
                onChange={(e) => apply('letterSpacing', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{eff.letterSpacing}px</span>
            </div>
          </div>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This element has an override</div>
          <button onClick={onClear} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}

      {!isOverride && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
            Editing the global {roleLabel(role).toLowerCase()} style — affects every instance. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override one.
          </div>
        </div>
      )}
    </div>
  );
}

const IMG_RATIOS = ['1:1', '3:4', '4:3', '16:9'];
const RATIO_CSS = { '1:1': '1 / 1', '3:4': '3 / 4', '4:3': '4 / 3', '16:9': '16 / 9' };
const CSS_RATIO = { '1 / 1': '1:1', '3 / 4': '3:4', '4 / 3': '4:3', '16 / 9': '16:9' };

function ImageBody({ single, scope, hasOverride, onSnapshot, onReplaceImage }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';

  // Effective values (override wins when in override scope).
  const ratio = isOverride && ov.aspectRatio
    ? (CSS_RATIO[ov.aspectRatio] || documentStyles.productImageRatio || '3:4')
    : (documentStyles.productImageRatio || '3:4');

  let fx = documentStyles.productImageFocalX ?? 50;
  let fy = documentStyles.productImageFocalY ?? 50;
  if (isOverride && typeof ov.objectPosition === 'string') {
    const m = ov.objectPosition.match(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/);
    if (m) { fx = parseFloat(m[1]); fy = parseFloat(m[2]); }
  }
  const opacity = ov.opacity != null ? Math.round(Number(ov.opacity) * 100) : 100;
  const bw = typeof ov.filter === 'string' && ov.filter.includes('grayscale');

  const before = () => onSnapshot?.();
  const setGlobal = (patch) => { before(); setDocumentStyle(patch); };
  const setOv = (patch) => { before(); setOverride(single.id, single.role, patch); };

  const onRatio = (v) => {
    if (isOverride) setOv({ aspectRatio: RATIO_CSS[v] });
    else setGlobal({ productImageRatio: v });
  };
  const onFocus = (nx, ny) => {
    if (isOverride) setOv({ objectPosition: `${nx}% ${ny}%` });
    else setGlobal({ productImageFocalX: nx, productImageFocalY: ny });
  };

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Source</div>
        <button onClick={() => onReplaceImage?.(single.id)} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
          Replace image…
        </button>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Crop &amp; fit</div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Ratio</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {IMG_RATIOS.map((r) => (
              <button key={r} onClick={() => onRatio(r)} className="pl-mono"
                style={{
                  flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
                  background: ratio === r ? accent : 'transparent',
                  color: ratio === r ? 'var(--bg)' : 'var(--fg-3)',
                  border: '1px solid ' + (ratio === r ? accent : 'var(--rule-2)'),
                }}>{r}</button>
            ))}
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Focus X</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fx}
              onChange={(e) => onFocus(Number(e.target.value), fy)}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fx}%</span>
          </div>
        </div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Focus Y</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fy}
              onChange={(e) => onFocus(fx, Number(e.target.value))}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fy}%</span>
          </div>
        </div>

        {isOverride && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Treatment</div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Opacity</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="range" min={0} max={100} value={opacity}
                  onChange={(e) => setOv({ opacity: Number(e.target.value) / 100 })}
                  style={{ flex: 1, accentColor: accent }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{opacity}%</span>
              </div>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>B&amp;W</span>
              <button onClick={() => setOv({ filter: bw ? null : 'grayscale(1)' })} className="pl-mono pl-caps"
                style={{
                  width: 48, height: 28, fontSize: 9, cursor: 'pointer',
                  background: bw ? accent : 'transparent',
                  color: bw ? 'var(--bg)' : 'var(--fg-2)',
                  border: '1px solid ' + (bw ? accent : 'var(--rule-2)'),
                }}>{bw ? 'On' : 'Off'}</button>
            </div>
          </>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This image has an override</div>
          <button onClick={() => { before(); clearOverride(single.id); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}

      {!isOverride && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
            Editing the global image style — affects every product image. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override one.
          </div>
        </div>
      )}
    </div>
  );
}

function MultiBody({ count }) {
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
      <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--warn)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 6 }}>↳ {count} elements</div>
        <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
          Shared / mixed multi-edit lands in Phase 4.7. Esc or click the background to clear.
        </div>
      </div>
    </div>
  );
}

function DocumentInspector({ overrides }) {
  const rows = useTableStore((s) => s.rows);
  const productCount = (rows || []).filter((r) => !r._groupHeader).length;
  const overrideCount = Object.values(overrides || {}).filter(
    (o) => o && o.overrides && Object.keys(o.overrides).length
  ).length;

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16, background: 'var(--bg-3)', borderBottom: '1px solid var(--rule)' }}>
        <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.55 }}>
          <span className="pl-acid">↳ Tip:</span> Click any element on the page to inspect and edit it. Choose <strong>All …</strong> to change the global style, or <strong>Just this</strong> to override one element.
        </div>
      </div>
      <div style={{ padding: 20 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Document</div>
        <div className="pl-mono" style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 6, fontSize: 11 }}>
          <span style={{ color: 'var(--fg-3)' }}>Products</span><span>{productCount}</span>
          <span style={{ color: 'var(--fg-3)' }}>Overrides</span>
          <span style={{ color: overrideCount ? 'var(--warn)' : 'var(--accent)' }}>
            {overrideCount} active
          </span>
        </div>
      </div>
    </div>
  );
}
