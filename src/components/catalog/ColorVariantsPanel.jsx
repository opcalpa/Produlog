// Inspector body for a selected colour-variants block (data-role="colorVariants").
//
// MÖNSTRET (Calle 2026-08-26): vänstermenyn under Visual är SNABBVALET — det
// man byter ofta. Markerar man blocket på canvasen ska man få samma tillstånd
// PLUS de djupare valen. Exakt vad AccessoryDisplayPanel gör, och skälet till
// att den panelen finns: "this is the click-what-you-see route to the same
// state, plus the deeper options that only live here".
//
// Snabbvalen (finns även i vänstermenyn): på/av · Visa som · Form · Storlek · Placering
// Djupet (BARA här):                      Justering · Max antal · Avstånd · Rubrik + fri text
//
// Dokumentbrett av samma skäl som tillbehören: hur färgvarianter presenteras är
// ETT beslut för katalogen, inte ett per produkt. Klick på vilket block som
// helst redigerar alla — och ett kapitel kan avvika via CHAPTER_STYLE_KEYS.

import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CHROME_HEAD, ChromeSeg, ChromeToggle, ChromeText, ChromeSlider, ChromeSelect } from './panelControls';
import { colorVariantsMode } from './ColorVariants';
import { useT } from '../../i18n/useI18n';

export default function ColorVariantsPanel({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  function set(key, value) {
    onSnapshot?.();
    setDocumentStyle({ [key]: value });
  }

  const mode = colorVariantsMode(ds);
  const on = ds.colorDotsEnabled !== false;
  const drawsDots = mode !== 'text';
  const max = ds.colorVariantsMax ?? 0; // 0 = visa alla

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
          {drawsDots && (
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

          <ChromeSelect
            label={t('inspPlace')}
            value={ds.colorDotsPlacement || 'below-text'}
            options={[
              { value: 'below-text', label: t('inspPlaceBelowText') },
              { value: 'below-image', label: t('inspPlaceBelowImage') },
            ]}
            onChange={(v) => set('colorDotsPlacement', v)}
          />

          {/* ——— Djupet: bara nåbart genom att markera blocket ——— */}
          <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('inspMoreOptions')}</div>

          {/* Var namnet står i förhållande till pricken. Bara relevant i
              namnläget — i prick- och textläget finns inget namn att placera. */}
          {mode === 'named' && (
            <ChromeSeg
              label={t('inspLabelPos')}
              value={ds.colorVariantsLabelPos === 'above' ? 'above' : 'below'}
              options={[
                { value: 'below', label: t('labelPosBelow') },
                { value: 'above', label: t('labelPosAbove') },
              ]}
              onChange={(v) => set('colorVariantsLabelPos', v)}
            />
          )}

          <ChromeSeg
            label={t('inspAlign')}
            value={ds.colorVariantsAlign || 'inherit'}
            options={[
              { value: 'inherit', label: t('alignInherit'), title: t('alignInheritHint') },
              { value: 'left', label: t('alignLeft') },
              { value: 'center', label: t('alignCenter') },
            ]}
            onChange={(v) => set('colorVariantsAlign', v)}
          />

          {/* Max antal — en produkt i tolv färger ska inte spränga kortet, men
              den ska heller inte tyst se ut som om den fanns i fyra. 0 = alla. */}
          <ChromeSlider
            label={t('inspMaxColors')}
            value={max}
            min={0}
            max={14}
            suffix=""
            onChange={(v) => set('colorVariantsMax', v === 0 ? null : v)}
          />
          <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '-2px 0 10px' }}>
            {max === 0 ? t('inspMaxColorsAll') : t('inspMaxColorsHint', max)}
          </p>

          {drawsDots && (
            <ChromeSlider
              label={t('inspGap')}
              value={ds.colorVariantsGap ?? 4}
              min={2}
              max={16}
              onChange={(v) => set('colorVariantsGap', v)}
            />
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
