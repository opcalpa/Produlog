// Etiketten före värdet ("NAMN:", "SKU:") — kort `insp-field-label-next-to-labels`.
//
// Bodde under VARJE textroll i inspektorn som "Fältetikett", fast den varken är
// produktnamnets eller prisets: den är dokumentets, och knappen som slår PÅ den
// sitter i Innehåll → Produktinfo. Calle 2026-11-05: "vad ändrar Field labels
// by the way!?" — ett namn man måste fråga om är fel namn. Nu bor stilen bredvid
// sin på/av-knapp (koppla före skapa), hopfälld, och namnet säger vad den ändrar.
//
// Samma nycklar som förut (fieldLabelMode/FontSize/Bold/Color/Transform), så
// Handarbetsgrinden står: varje nyckel en mall sätter skrivs av en synlig
// kontroll, nu på rätt objekt. Bara i kortmallen: `fieldLabelStyle` läses av
// PreviewCards och ingen annan renderare (mätt 2026-09-03), en kontroll får
// bara synas där renderaren läser den.

import { useT } from '../../i18n/useI18n';
import { ChromeSeg, ChromeSlider, ChromeToggle, ChromeColor } from './panelControls';
import useUiPrefsStore from '../../store/useUiPrefsStore';

export default function FieldLabelStyle({ ds, onChange }) {
  const t = useT();
  const openMap = useUiPrefsStore((s) => s.inspectorOpenSections);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const open = !!openMap?.fieldLabel;
  const mode = ds.fieldLabelMode || 'header';
  const modeLabel = mode === 'match' ? t('elFieldLabelMatch') : mode === 'custom' ? t('elFieldLabelCustom') : t('elFieldLabelHeader');
  return (
    <details
      data-field-label-style
      open={open}
      onToggle={(e) => { const v = e.currentTarget.open; if (v !== open) setPref('inspectorOpenSections', { ...(openMap || {}), fieldLabel: v }); }}
      style={{ marginTop: 6 }}
    >
      <summary
        className="pl-mono"
        title={t('elFieldLabelHint')}
        style={{ cursor: 'pointer', fontSize: 11, color: 'var(--fg-3)', listStyle: 'revert' }}
      >
        {t('elFieldLabel')} <span style={{ color: 'var(--fg-4)' }}>· {modeLabel}</span>
      </summary>
      <div style={{ padding: '8px 0 2px' }}>
        <ChromeSeg
          label={t('elFieldLabelMode')}
          value={mode}
          options={[
            { value: 'header', label: t('elFieldLabelHeader'), title: t('elFieldLabelHeaderHint') },
            { value: 'match', label: t('elFieldLabelMatch'), title: t('elFieldLabelMatchHint') },
            { value: 'custom', label: t('elFieldLabelCustom'), title: t('elFieldLabelCustomHint') },
          ]}
          onChange={(v) => onChange({ fieldLabelMode: v })}
        />
        {mode === 'custom' && (
          <>
            <ChromeSlider
              label={t('s3Size')}
              value={ds.fieldLabelFontSize || ds.headerFontSize || ds.fontSize || 11}
              min={6}
              max={48}
              onChange={(v) => onChange({ fieldLabelFontSize: v })}
            />
            <ChromeToggle label={t('elFieldLabelBold')} on={ds.fieldLabelBold !== false} onChange={(v) => onChange({ fieldLabelBold: v })} />
            <ChromeColor label={t('s3Color')} value={ds.fieldLabelColor || ds.headerColor || '#000000'} onChange={(hex) => onChange({ fieldLabelColor: hex })} />
          </>
        )}
        <ChromeSeg
          label={t('elFieldLabelCase')}
          value={ds.fieldLabelTransform || 'none'}
          options={[
            { value: 'none', label: t('elCaseAsWritten') },
            { value: 'uppercase', label: t('elCaseUpper') },
            { value: 'lowercase', label: t('elCaseLower') },
            { value: 'capitalize', label: t('elCaseTitle') },
          ]}
          onChange={(v) => onChange({ fieldLabelTransform: v })}
        />
      </div>
    </details>
  );
}
