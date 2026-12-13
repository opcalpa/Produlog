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
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { CHROME_HEAD, ChromeSeg, ChromeToggle, ChromeText, ChromeSlider, ChromeSelect } from './panelControls';
import { colorVariantsMode } from './ColorVariants';
import { colorsColumnIndex, colorVariantsColumnState } from '../../lib/colorVariantsColumn';
import { reinsertAt } from '../../lib/columnOrderMemory';
import { useT } from '../../i18n/useI18n';

export default function ColorVariantsPanel({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const headers = useTableStore((s) => s.headers);
  const catalogSelectedColumns = useUiPrefsStore((s) => s.catalogSelectedColumns);
  const columnOrderMemory = useUiPrefsStore((s) => s.catalogColumnOrderMemory);
  const setPref = useUiPrefsStore((s) => s.setPref);

  function set(key, value) {
    onSnapshot?.();
    setDocumentStyle({ [key]: value });
  }

  const columnState = colorVariantsColumnState(headers, catalogSelectedColumns);

  /**
   * Bocka i färgkolumnen i katalogen. Går via samma platsminne som
   * ColumnFilter, så kolumnen landar där den stod — inte sist.
   */
  function pickColorsColumn() {
    const idx = colorsColumnIndex(headers);
    if (idx === null) return;
    onSnapshot?.();
    // null = auto-valt, och auto-valet har redan kolumnen med — då finns
    // ingenting att bocka i.
    if (catalogSelectedColumns === null) return;
    setPref('catalogSelectedColumns', reinsertAt(columnOrderMemory, catalogSelectedColumns, idx));
  }

  const mode = colorVariantsMode(ds);
  // 🔑 Reglaget speglar VERKLIGHETEN, inte bara sin egen flagga: en obockad
  // färgkolumn ritar inga prickar hur mycket flaggan än står på. Se
  // src/lib/colorVariantsColumn.js.
  const on = ds.colorDotsEnabled !== false && columnState === 'ready';
  const drawsDots = mode !== 'text';
  const max = ds.colorVariantsMax ?? 0; // 0 = visa alla

  return (
    <div style={{ padding: '14px 16px', overflowY: 'auto' }}>
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 10px' }}>
        {t('hdrColorVariantsAll')}
      </div>

      <ChromeToggle
        label={t('inspShow')}
        on={on}
        onChange={(v) => {
          // Slå PÅ tar också in kolumnen — annars är "på" ett löfte vi inte
          // håller. Slå AV rör INTE kolumnvalet: att dölja fältet i tabellen
          // är ett annat beslut, som användaren fattar i en annan meny.
          if (v) pickColorsColumn();
          set('colorDotsEnabled', v);
        }}
      />

      {/* Kolumnen finns men är obockad någon annanstans — säg VAR, och erbjud
          att fixa det härifrån i stället för att skicka på skattjakt. */}
      {columnState === 'unpicked' && (
        <div
          className="flex items-center gap-2"
          style={{ margin: '-4px 0 10px', fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5 }}
        >
          <span className="pl-mono flex-1">{t('colorVariantsColumnHidden')}</span>
          <button
            type="button"
            onClick={pickColorsColumn}
            className="pl-mono shrink-0"
            style={{ fontSize: 9, color: 'var(--accent)', textDecoration: 'underline', cursor: 'pointer' }}
          >
            {t('colorVariantsEnableColumn')}
          </button>
        </div>
      )}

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
          {/* Utan rubrik står ett ord före namnen ("Färger: Sand"), så att
              "Sand" inte läses som material. Ordet går att ändra eller tömma. */}
          {!ds.colorVariantsHeadingEnabled && mode === 'text' && (
            <>
              <ChromeText
                label={t('colorVariantsPrefixLabel')}
                value={typeof ds.colorVariantsPrefix === 'string' ? ds.colorVariantsPrefix : t('colorVariantsAvailableIn')}
                placeholder={t('colorVariantsPrefixEmpty')}
                onChange={(v) => set('colorVariantsPrefix', v)}
              />
              <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '-2px 0 10px' }}>
                {t('colorVariantsPrefixHint')}
              </p>
            </>
          )}
        </>
      )}

      {/* Hinten handlar om att SKAPA en färgkolumn — den hör hemma när det
          inte finns någon. Är kolumnen bara obockad säger raden ovan det
          exakt, och två råd om samma sak hade läst som brus. */}
      {columnState === 'missing' && (
        <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.5, margin: '10px 0 0' }}>
          {t('colorVariantsHint')}
        </p>
      )}
    </div>
  );
}
