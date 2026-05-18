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

const ROLE_LABEL = {
  productName: 'Product name',
  productPrice: 'Price',
  productMeta: 'Meta',
  productDesc: 'Description',
  sectionTitle: 'Section title',
  productImage: 'Product image',
  productCard: 'Product card',
};

const TEXT_ROLES = ['productName', 'productPrice', 'productMeta', 'productDesc', 'sectionTitle'];

function roleLabel(role) {
  return ROLE_LABEL[role] || role || 'Element';
}

export default function EditorInspector() {
  const selected = useCatalogSelectionStore((s) => s.selected);
  const overrides = useCatalogPageStore((s) => s.overrides);

  const single = selected.length === 1 ? selected[0] : null;
  const multi = selected.length > 1;

  const hasOverride =
    !!(single && overrides[single.id] && overrides[single.id].overrides &&
      Object.keys(overrides[single.id].overrides).length);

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
        <SelectedBody role={single.role} scope={scope} />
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

function SelectedBody({ role, scope }) {
  void scope;
  if (TEXT_ROLES.includes(role)) return <BodyPlaceholder kind="Text" phase="4.5" />;
  if (role === 'productImage') return <BodyPlaceholder kind="Image" phase="4.6" />;
  if (role === 'productCard') return <BodyPlaceholder kind="Card" phase="4.7" />;
  return <BodyPlaceholder kind="Element" phase="4.5" />;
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
