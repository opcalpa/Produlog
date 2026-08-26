// Inspector body for a selected colour-variants block (data-role="colorVariants").
// Document-wide by design: how colourways present is ONE decision for the whole
// catalog — exactly like the accessory block it is modelled on. These controls
// write documentStyles, so clicking any block edits them all.
//
// Mirrors the Colour swatches group in the left Layout panel; this is the
// click-what-you-see route to the same state, plus the deeper options (heading)
// that only live here. Samma mönster som AccessoryDisplayPanel.

import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CHROME_HEAD, ChromeSeg, ChromeToggle, ChromeText, ChromeSlider } from './panelControls';
import { useT } from '../../i18n/useI18n';

export default function ColorVariantsPanel({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  function set(key, value) {
    onSnapshot?.();
    setDocumentStyle({ [key]: value });
  }

  const mode = ds.colorVariantsDisplay || 'dots';
  const on = ds.colorDotsEnabled !== false;

  return (
    <div style={{ padding: '14px 16px', overflowY: 'auto' }}>
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 10px' }}>
        {t('hdrColorVariantsAll')}
      </div>

      <ChromeToggle label={t('inspShow')} on={on} onChange={(v) => set('colorDotsEnabled', v)} />

      {on && (
        <>
          <ChromeSeg
            label={t('inspShowAs')}
            value={mode}
            options={[
              { value: 'dots', label: t('colorModeDots'), title: t('colorModeDotsHint') },
              { value: 'named', label: t('colorModeNamed'), title: t('colorModeNamedHint') },
              { value: 'text', label: t('colorModeText'), title: t('colorModeTextHint') },
            ]}
            onChange={(v) => set('colorVariantsDisplay', v)}
          />

          {/* Form och storlek gäller bara när en prick faktiskt ritas. */}
          {mode !== 'text' && (
            <>
              <ChromeSeg
                label={t('inspShape')}
                value={ds.colorDotsShape || 'dot'}
                options={[{ value: 'dot', label: '● Dots' }, { value: 'square', label: '■ Squares' }]}
                onChange={(v) => set('colorDotsShape', v)}
              />
              <ChromeSlider
                label={t('inspSize')}
                value={ds.colorDotsSize ?? 11}
                min={7}
                max={20}
                onChange={(v) => set('colorDotsSize', v)}
              />
            </>
          )}

          {/* Rubrik över blocket ("Färger"), som tillbehörens. */}
          <ChromeToggle
            label={t('inspHeading')}
            on={!!ds.colorVariantsHeadingEnabled}
            onChange={(v) => set('colorVariantsHeadingEnabled', v)}
          />
          {ds.colorVariantsHeadingEnabled && (
            <ChromeText
              label={t('inspText')}
              value={ds.colorVariantsHeadingText || ''}
              placeholder={t('colorVariantsHeadingDefault')}
              onChange={(v) => set('colorVariantsHeadingText', v)}
            />
          )}
        </>
      )}

      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '10px 0 0' }}>
        {t('colorVariantsHint')}
      </p>
    </div>
  );
}
