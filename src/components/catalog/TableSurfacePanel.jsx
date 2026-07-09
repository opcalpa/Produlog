// Inspector section: the TABLE as one object ("hela tabellen"). The primary
// editing level for the broad user — quick theme presets plus the five surface
// controls (cell bg/text, header bg/text, border) that write documentStyles,
// i.e. the whole table at once. Granular per-role/per-cell styling stays
// available below via the existing role controls; this is the front door.
//
// Rendered by EditorInspector when the selection sits inside the product
// table and the catalog layout is Table.

import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CHROME_HEAD, ChromeColor } from './panelControls';
import { PRESETS } from './TableStylePresets';
import { pickTextColor } from '../../utils/contrast';

function PresetSwatch({ preset, isActive, onClick }) {
  const p = preset.preview;
  return (
    <button
      onClick={onClick}
      title={preset.name}
      className="pl-mono"
      style={{
        display: 'flex', flexDirection: 'column', gap: 3, padding: 3,
        cursor: 'pointer', background: 'transparent',
        border: isActive ? '1px solid var(--accent)' : '1px solid var(--rule-2)',
        outline: isActive ? '1px solid var(--accent)' : 'none',
      }}
    >
      <span style={{ display: 'flex', flexDirection: 'column', width: '100%', height: 26, overflow: 'hidden' }}>
        <span style={{ height: 7, backgroundColor: p.headerBg === 'transparent' ? '#f3f4f6' : p.headerBg }} />
        <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1, padding: 1, backgroundColor: p.cellBg }}>
          <span style={{ height: 3, backgroundColor: p.borderColor || '#e5e7eb' }} />
          <span style={{ height: 3, backgroundColor: p.borderColor || '#e5e7eb', opacity: 0.5 }} />
        </span>
      </span>
      <span style={{ fontSize: 7.5, letterSpacing: '0.06em', textTransform: 'uppercase', color: isActive ? 'var(--accent)' : 'var(--fg-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
        {preset.name}
      </span>
    </button>
  );
}

export default function TableSurfacePanel({ onSnapshot }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  const pageBg = ds.catalogBgColor || '#ffffff';
  const cellBg = ds.cellBg || pageBg;
  const headerBg = ds.headerBg || '#f3f4f6';

  const activePreset = PRESETS.find((p) =>
    p.styles.headerBg === ds.headerBg &&
    p.styles.borderColor === ds.borderColor &&
    p.styles.fontFamily === ds.fontFamily
  );

  function applyPreset(preset) {
    onSnapshot?.();
    // cellBg first: most presets are light and leave it unset — a stale dark
    // cell fill must never survive into a light theme.
    setDocumentStyle({ cellBg: null, ...preset.styles });
  }

  function set(key, value) {
    onSnapshot?.();
    setDocumentStyle({ [key]: value });
  }

  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 8px' }}>Table · whole table</div>

      {/* Theme presets — one click restyles every table surface coherently */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, marginBottom: 12 }}>
        {PRESETS.map((preset) => (
          <PresetSwatch
            key={preset.id}
            preset={preset}
            isActive={activePreset?.id === preset.id}
            onClick={() => applyPreset(preset)}
          />
        ))}
      </div>

      <ChromeColor label="Cell bg" value={cellBg}
        onChange={(v) => set('cellBg', v)} />
      <ChromeColor label="Cell text" value={ds.cellColor || pickTextColor(cellBg)}
        onChange={(v) => set('cellColor', v)} />
      <ChromeColor label="Header bg" value={headerBg === 'transparent' ? pageBg : headerBg}
        onChange={(v) => set('headerBg', v)} />
      <ChromeColor label="Header text" value={ds.headerColor || pickTextColor(headerBg)}
        onChange={(v) => set('headerColor', v)} />
      <ChromeColor label="Border" value={ds.borderColor || '#d1d5db'}
        onChange={(v) => set('borderColor', v)} />

      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '8px 0 0' }}>
        Applies to the whole table. Fine-tune a single role below.
      </p>
    </div>
  );
}
