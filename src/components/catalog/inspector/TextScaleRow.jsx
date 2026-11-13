import useCatalogPageStore from '../../../store/useCatalogPageStore';
import { useT } from '../../../i18n/useI18n';
import { ROW, LABEL } from '../panelControls';

// Kort catalog-text-size-global (Fable-dom 2026-11-13): "Textstorlek" for the WHOLE catalog,
// at the top of Format. One key (`cardTextScale`, the same the product card's "Alla" writes),
// read by product texts, table cells, column and category headers and every page text
// (ToC, About, Collection). Hierarchy stays: everything grows by the same factor.
export default function TextScaleRow() {
  const t = useT();
  const scale = useCatalogPageStore((s) => s.documentStyles?.cardTextScale);
  const k = scale == null ? 1 : scale;
  const write = (next) => {
    const page = useCatalogPageStore.getState();
    page.snapshot?.();
    page.setDocumentStyle({ cardTextScale: next });
  };
  const bump = (f) => write(Math.min(2, Math.max(0.5, Math.round(k * f * 100) / 100)));
  const btn = { width: 28, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12 };
  return (
    <div data-text-scale-row style={{ marginBottom: 12 }}>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('textScaleLabel')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" onClick={() => bump(1 / 1.1)} data-text-scale="smaller" aria-label={t('textScaleSmaller')} className="pl-mono" style={btn}>A−</button>
          <span className="pl-mono" data-text-scale-readout style={{ flex: 1, textAlign: 'center', fontSize: 11, color: 'var(--fg-2)' }}>{Math.round(k * 100)} %</span>
          <button type="button" onClick={() => bump(1.1)} data-text-scale="larger" aria-label={t('textScaleLarger')} className="pl-mono" style={{ ...btn, fontSize: 14 }}>A+</button>
        </div>
      </div>
      {k !== 1 && (
        <button type="button" onClick={() => write(null)} data-text-scale="reset" className="pl-mono"
          style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', fontSize: 10, color: 'var(--fg-3)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
          {t('textScaleReset')}
        </button>
      )}
    </div>
  );
}
