import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { useT } from '../../i18n/useI18n';

// The primary Table vs Visual choice — a catalog-wide product-presentation
// decision (writes documentStyles.layout). Extracted so the SAME markup +
// state can live in two entry points with zero drift:
//   • the right Inspector's LayoutPanel (with all the fine-tuning below it)
//   • the left DESIGN tab (discoverable without clicking a product page)
// Both call applyLayoutChoice on the one documentStyles.layout source of
// truth, so they always stay in sync (decision_layout_to_inspector).
const MODES = [
  { key: 'table', label: 'Table', desc: 'Data-first rows' },
  { key: 'visual', label: 'Visual', desc: 'Image-first grid' },
];

export default function LayoutModeToggle({ documentStyles, onDocumentStyleChange }) {
  const t = useT();
  const s = documentStyles;
  const n = normalizeLayout(s);
  const isTable = n.layout === 'table';
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {MODES.map(({ key, label, desc }) => {
          const active = n.layout === key;
          return (
            <button
              key={key}
              onClick={() => onDocumentStyleChange(applyLayoutChoice(s, key))}
              className="pl-mono"
              title={desc}
              style={{
                textAlign: 'left', padding: '8px 10px', cursor: 'pointer',
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600 }}>{label}</div>
              <div style={{ fontSize: 9, marginTop: 2, color: active ? 'var(--bg)' : 'var(--fg-4)', opacity: active ? 0.85 : 1 }}>{desc}</div>
            </button>
          );
        })}
      </div>
      {/* Column-header switch, right where the Table choice is made. It only
          concerns the table layout, so it appears with it instead of hiding in
          the Info panel — the "how do I turn table headers on?" question
          (Calle 2026-08-23). Lives in the SHARED toggle, so it shows in both
          entry points (left DESIGN tab + right Inspector) with zero drift. */}
      {isTable && (
        <label
          className="pl-mono"
          style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 11, color: 'var(--fg-2)', cursor: 'pointer' }}
        >
          <input
            type="checkbox"
            checked={!s?.tableHeaderHidden}
            onChange={(e) => onDocumentStyleChange({ tableHeaderHidden: !e.target.checked })}
            style={{ width: 13, height: 13, accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
          {t('layoutShowColumnHeaders')}
        </label>
      )}
    </>
  );
}
