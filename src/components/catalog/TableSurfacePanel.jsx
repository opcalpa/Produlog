// TABELLENS UTSEENDE (kort `insp-table-surface-is-a-wall`, 2026-11-05).
//
// Fram till 2026-11-05 ritades en hel panel här (13 temachips + 5 färger, på
// hårdkodad engelska) ÖVERST i varje text- och kategorival i tabellmallen:
// ett produktnamn blev 52 rader i stället för 28. Panelen är dokumentets, inte
// produktnamnets, och färgerna skrev samma nycklar som "Tabellfärger" på
// produktsidorna — alltså var det samma grupp två gånger. Nu bor chipsen i den
// gruppen (DocumentStylePanel, scope product), och textvalen får EN rad längst
// ned som tar en dit.

import { PRESETS } from './TableStylePresets';
import { requestOpenStyleGroup } from './panelControls';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { useT } from '../../i18n/useI18n';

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

export const TABLE_LOOK_GROUP_ID = 'style-section-colors';

export function activeTablePreset(ds) {
  return PRESETS.find((p) =>
    p.styles.headerBg === ds.headerBg &&
    p.styles.borderColor === ds.borderColor &&
    p.styles.fontFamily === ds.fontFamily
  ) || null;
}

// Temachipsen. Ett klick = hela tabellen byter utseende. cellBg nollas först:
// de flesta teman är ljusa och lämnar den osatt — en gammal mörk cellfyllning
// får aldrig överleva in i ett ljust tema.
export function TablePresetGrid({ ds, onChange }) {
  const active = activeTablePreset(ds);
  return (
    <div data-table-presets style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, marginBottom: 12 }}>
      {PRESETS.map((preset) => (
        <PresetSwatch
          key={preset.id}
          preset={preset}
          isActive={active?.id === preset.id}
          onClick={() => onChange({ cellBg: null, ...preset.styles })}
        />
      ))}
    </div>
  );
}

// En rad längst ned i text- och kategorivalen: markerar produktsidorna och
// fäller upp gruppen där tabellens utseende bor.
export default function TableLookLink() {
  const t = useT();
  return (
    <button
      type="button"
      data-table-look-link
      className="pl-mono"
      onClick={() => {
        requestOpenStyleGroup(TABLE_LOOK_GROUP_ID);
        useCatalogSelectionStore.getState().select('page::page', 'page');
      }}
      style={{
        display: 'block', width: '100%', textAlign: 'left', padding: '10px 16px',
        fontSize: 10, color: 'var(--fg-3)', background: 'transparent', border: 0,
        borderTop: '1px solid var(--rule)', cursor: 'pointer',
      }}
    >
      {t('inspTableLookLink')}
    </button>
  );
}
