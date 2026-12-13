import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useAssistantStore from '../../store/useAssistantStore';
import { readinessFromState, countImages } from '../../lib/readinessCore';
import { rowNames, namesPhrase } from '../../lib/tableHealth';
import { useT } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';

// Catalog Readiness gauge — an always-visible "is this good enough to send to a
// customer?" score, bottom-left (Kaisa owns bottom-right).
//
// kaisa-owns-nudges: this is a SILENT state-glimt, not a second tool. It shows
// the ring + score only — no gap list, no fix buttons of its own. Clicking it
// is a DOOR to Kaisa: it opens the assistant and hands over the "what's left?"
// breakdown as Kaisa messages (each a click-to-fix show-me), so there is ONE
// voice that proposes/explains (Kaisa) and one ambient indicator (this). Fully
// reactive: re-derives from the same stores the catalog renders from.
export default function ReadinessGauge() {
  const t = useT();
  // En gäst får inte "Klar att dela ✓" bredvid "sparas bara i den här
  // webbläsaren": klar, men inte hennes än (Cowork-fynd 25 aug).
  const isGuest = !!useDemoMode();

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
    // Namnge produkterna i stället för att bara räkna dem: "Astrid Tablecloth
    // saknar foto", samma hjälpare som Kaisas "Vad saknas?" (kort help-names-the-product).
    const namedKey = { photos: 'gapMissingImage', prices: 'gapMissingPrice', sku: 'gapMissingSku' }[g.key];
    if (namedKey && g.rowIds?.length) {
      const who = namesPhrase(rowNames(headers, rows, g.rowIds), { and: t('gapAnd'), more: (n) => t('gapMore', n) });
      if (who) return t(namedKey, who);
    }
    if (g.key === 'photos') return g.count ? t('readinessGapPhotos', g.count) : t('readinessGapPhotosNone');
    const map = { prices: 'readinessGapPrices', sku: 'readinessGapSku', category: 'readinessGapCategory', brand: 'readinessGapBrand', template: 'readinessGapTemplate' };
    return t(map[g.key] || g.key, g.count ?? '');
  };

  // Open Kaisa and let her own the dialogue. State (this gauge) never proposes;
  // it hands the gaps to Kaisa as click-to-fix show-me messages. Dedupe: if the
  // last thing Kaisa said is already this readiness breakdown, just re-open the
  // panel instead of stacking a duplicate.
  const openInKaisa = () => {
    const a = useAssistantStore.getState();
    a.setOpen(true);
    const msgs = a.messages;
    const last = msgs[msgs.length - 1];
    if (last && last.nudge === 'readiness') return;
    if (!gaps.length) {
      a.addMessage({ role: 'assistant', text: t(isGuest ? 'readinessKaisaAllGoodGuest' : 'readinessKaisaAllGood'), nudge: 'readiness' });
      return;
    }
    a.addMessage({ role: 'assistant', text: t('readinessKaisaIntro', score), nudge: 'readiness' });
    for (const g of gaps) {
      // Tag every gap line 'readiness' too so the dedupe above (which checks the
      // LAST message) catches back-to-back clicks — the last message is a gap,
      // not the intro.
      a.addMessage({ role: 'assistant', text: gapLabel(g), showTarget: g.target, nudge: 'readiness' });
    }
  };

  return (
    <div style={{ position: 'fixed', left: 16, bottom: 16, zIndex: 50 }}>
      <button
        onClick={openInKaisa}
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
          {score >= 100 ? t(isGuest ? 'readinessAllGoodGuest' : 'readinessAllGood') : t('readinessReady', score)}
        </span>
        {gaps.length > 0 && (
          <span className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{gaps.length}</span>
        )}
      </button>
    </div>
  );
}
