import { ChromeToggle, ChromeSlider } from './panelControls';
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
      <ChromeToggle label="Page numbers" on={!!ds.showPageNumbers}
        onChange={(v) => onDocumentStyleChange({ showPageNumbers: v })} />
      <ChromeToggle label="Page header" on={!!ds.showHeader}
        onChange={(v) => onDocumentStyleChange({ showHeader: v })} />
      <ChromeToggle label="Page footer" on={!!ds.showFooter}
        onChange={(v) => onDocumentStyleChange({ showFooter: v })} />

      {anyOn && (
        <ChromeSlider label={t('chromeTextSize')} value={ds.pageElementFontSize ?? 9} min={6} max={16}
          onChange={(v) => onDocumentStyleChange({ pageElementFontSize: v })} />
      )}

      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 8, lineHeight: 1.5 }}>
        Select the header, footer or page number on the page to style it.
      </div>
    </div>
  );
}
