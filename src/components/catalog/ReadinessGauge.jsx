import { useState } from 'react';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useAssistantStore from '../../store/useAssistantStore';
import { readinessFromState, countImages } from '../../lib/readinessCore';
import { useT } from '../../i18n/useI18n';

// Catalog Readiness gauge — an always-visible "is this good enough to send to a
// customer?" score, sitting bottom-left (Kaisa owns bottom-right). Answers
// Vanessa's core question and lands on the "human directs" pivot: every gap row
// is a click-to-fix that hands the gap to Kaisa's existing show-me spotlight.
// Fully reactive: it re-derives from the same stores the catalog renders from.
export default function ReadinessGauge() {
  const t = useT();
  const [open, setOpen] = useState(false);

  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const brandName = useProfileStore((s) => s.brandName);
  const companyName = useProfileStore((s) => s.companyName);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const folders = useImageStore((s) => s.folders);

  const { score, gaps, productCount } = readinessFromState({
    headers, rows, brandName, companyName, documentStyles, imageCount: countImages(folders),
  });

  // Nothing to gauge before there's a catalog to publish.
  if (!productCount) return null;

  const color = score >= 90 ? 'var(--accent, #b6ff3a)' : score >= 60 ? '#e0a326' : '#d0693b';

  const gapLabel = (g) => {
    if (g.key === 'photos') return g.count ? t('readinessGapPhotos', g.count) : t('readinessGapPhotosNone');
    const map = { prices: 'readinessGapPrices', sku: 'readinessGapSku', category: 'readinessGapCategory', brand: 'readinessGapBrand', template: 'readinessGapTemplate' };
    return t(map[g.key] || g.key, g.count ?? '');
  };

  const fix = (g) => {
    const a = useAssistantStore.getState();
    a.setOpen(true);
    a.addMessage({ role: 'assistant', text: gapLabel(g), showTarget: g.target });
    setOpen(false);
  };

  return (
    <div style={{ position: 'fixed', left: 16, bottom: 16, zIndex: 50 }}>
      {open && gaps.length > 0 && (
        <div
          className="pl-panel-dark"
          style={{
            position: 'absolute', bottom: 44, left: 0, width: 260, padding: 10,
            background: 'var(--bg-2, #17171a)', border: '1px solid var(--rule-2, #3a3a40)',
            borderRadius: 10, boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
          }}
        >
          <div className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('readinessTitle')}</div>
          {gaps.map((g, i) => (
            <button
              key={`${g.key}_${i}`}
              onClick={() => fix(g)}
              className="w-full text-left"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                width: '100%', padding: '6px 8px', marginBottom: 2, borderRadius: 6,
                background: 'transparent', border: '1px solid transparent', cursor: 'pointer', color: 'var(--fg-2, #c9c9cf)',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3, #212127)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <span style={{ fontSize: 12 }}>⚠ {gapLabel(g)}</span>
              <span className="pl-caps" style={{ fontSize: 9, color: 'var(--accent, #b6ff3a)', flexShrink: 0 }}>{t('readinessFix')} →</span>
            </button>
          ))}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        title={t('readinessTitle')}
        data-testid="readiness-gauge"
        className="pl-mono"
        style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px',
          background: 'var(--bg-2, #17171a)', border: `1px solid ${color}55`, borderRadius: 20,
          cursor: 'pointer', boxShadow: '0 2px 12px rgba(0,0,0,0.3)',
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: '50%', background: color, flexShrink: 0 }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg, #eaeaef)' }}>
          {score >= 100 ? t('readinessAllGood') : t('readinessReady', score)}
        </span>
        {gaps.length > 0 && (
          <span className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{gaps.length}</span>
        )}
      </button>
    </div>
  );
}
