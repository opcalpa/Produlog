import { ChromeSlider } from './panelControls';
import PagePartsList from './inspector/PagePartsList';
import { useT } from '../../i18n/useI18n';

/* Page-chrome on/off toggles only. The DETAIL styling (position, format,
   offset, layout, height, colour, rule) lives in the right Inspector — select
   the header, footer or page number on the page to edit it there. This keeps
   the left menu to "what's on the page", per the WHAT-vs-HOW split. */
export default function MasterElementsPanel({ documentStyles, onDocumentStyleChange }) {
  const t = useT();
  const ds = documentStyles || {};
  const anyOn = ds.showHeader || ds.showFooter || ds.showPageNumbers;

  return (
    <div>
      {/* Samma rader som Delar på sidan under Produktsidor: ett register
          (kort find-the-setting-anywhere). Namnet markerar delen. */}
      <PagePartsList scope="catalog" title={false} />

      {anyOn && (
        <ChromeSlider label={t('chromeTextSize')} value={ds.pageElementFontSize ?? 9} min={6} max={16}
          onChange={(v) => onDocumentStyleChange({ pageElementFontSize: v })} />
      )}

      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 8, lineHeight: 1.5 }}>
        {t('ppLayoutHint')}
      </div>
    </div>
  );
}
