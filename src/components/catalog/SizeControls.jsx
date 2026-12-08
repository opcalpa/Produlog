import { FIELD, LABEL } from './panelControls';
import { useT } from '../../i18n/useI18n';

const TEMPLATES = [
  { name: 'A4', width: 210, height: 297 },
  { name: 'Letter', width: 216, height: 279 },
  { name: '16:9', width: 320, height: 180 },
  { name: 'Custom', width: null, height: null },
];

// Direction-B segmented button (accent when active), matching ChromeSeg.
function segStyle(active) {
  return {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    padding: '6px 4px', fontSize: 10, cursor: 'pointer',
    background: active ? 'var(--accent)' : 'transparent',
    color: active ? 'var(--bg)' : 'var(--fg-3)',
    border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
    overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
  };
}

export default function SizeControls({ size, onSizeChange }) {
  const { width, height, template, landscape } = size;
  const tr = useT();
  // Namnet 'Custom' är ett värde i datat (size.template); bara etiketten översätts.
  const nameOf = (n) => (n === 'Custom' ? tr('szCustom') : n);

  function selectTemplate(t) {
    if (t.name === 'Custom') {
      onSizeChange({ ...size, template: 'Custom' });
      return;
    }
    const w = landscape ? t.height : t.width;
    const h = landscape ? t.width : t.height;
    onSizeChange({ width: w, height: h, template: t.name, landscape });
  }

  function toggleLandscape() {
    const next = !landscape;
    const tpl = TEMPLATES.find((t) => t.name === template);
    if (tpl && tpl.width) {
      const w = next ? tpl.height : tpl.width;
      const h = next ? tpl.width : tpl.height;
      onSizeChange({ width: w, height: h, template, landscape: next });
    } else {
      onSizeChange({ width: height, height: width, template, landscape: next });
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
        {TEMPLATES.map((t) => (
          <button key={t.name} className="pl-mono" onClick={() => selectTemplate(t)}
            title={nameOf(t.name)} style={segStyle(template === t.name)}>
            {nameOf(t.name)}
          </button>
        ))}
      </div>

      {/* Orientation toggle */}
      <div style={{ display: 'flex', gap: 4 }}>
        <button className="pl-mono" onClick={() => landscape && toggleLandscape()}
          title={tr('szPortrait')} style={segStyle(!landscape)}>
          <svg width="11" height="15" viewBox="0 0 12 16" fill="none">
            <rect x="0.5" y="0.5" width="11" height="15" rx="1" stroke="currentColor" strokeWidth="1" />
          </svg>
          {tr('szPortrait')}
        </button>
        <button className="pl-mono" onClick={() => !landscape && toggleLandscape()}
          title={tr('szLandscape')} style={segStyle(!!landscape)}>
          <svg width="15" height="11" viewBox="0 0 16 12" fill="none">
            <rect x="0.5" y="0.5" width="15" height="11" rx="1" stroke="currentColor" strokeWidth="1" />
          </svg>
          {tr('szLandscape')}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span className="pl-mono pl-caps" style={LABEL}>W</span>
        <input type="number" value={width}
          onChange={(e) => onSizeChange({ ...size, width: Number(e.target.value), template: 'Custom' })}
          className="pl-mono" style={{ ...FIELD, width: 60 }} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>×</span>
        <span className="pl-mono pl-caps" style={LABEL}>H</span>
        <input type="number" value={height}
          onChange={(e) => onSizeChange({ ...size, height: Number(e.target.value), template: 'Custom' })}
          className="pl-mono" style={{ ...FIELD, width: 60 }} />
        <span className="pl-mono pl-caps" style={LABEL}>mm</span>
      </div>
    </div>
  );
}
