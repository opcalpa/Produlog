import { useEffect, useMemo } from 'react';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import usePlgStore from '../../store/usePlgStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useImageStore from '../../store/useImageStore';
import { groupImagesByProduct } from '../../lib/productImages';
import { useT } from '../../i18n/useI18n';
import { pickCapability } from '../../lib/capabilities';
import { pickRenderer } from '../../lib/layoutNormalize';
import { trackActivation } from '../../lib/activation';

// The ONE renderer for feature discovery (plg-feature-discovery).
//
// Everything that decides *whether* to show lives in the register and the
// store; this file only draws. That split is the point: the four helpers this
// replaces each re-invented both halves, and none of them measured anything.
//
// A "show" is once per session per card — see the effect below.
const shownThisSession = new Set();
// …and once a slot has been ACTED ON (tried or dismissed) it stays empty for
// the rest of the session. Measured live 2026-08-25: dismissing one card made
// the next eligible one appear instantly, which reads as whack-a-mole — the
// exact nagging the smell rules exist to prevent. One offer per surface per
// visit; the rest keep until next time.
const slotSpentThisSession = new Set();

// Smell rules enforced here and nowhere else:
//   • one card at a time, per slot, chosen by priority
//   • never during a drag or a text edit (the caller owns `suppressed`)
//   • dismiss = quiet for 30 days · tried = never again · seen 3× = stop
export default function TryThisCard({ slot, suppressed = false, style }) {
  const t = useT();
  const rows = useTableStore((s) => s.rows.length);
  const tableHeaders = useTableStore((s) => s.headers);
  const tableRows = useTableStore((s) => s.rows);
  const folders = useImageStore((s) => s.folders);
  // Produkter utan bild, bara när det finns en SKU-kolumn att koppla bilder
  // till (kortet `drop-images-on-products`). Samma räkning som Bilder visar.
  // Katalogens rad `catalog-missing-images` räknar ALLA produkter, även utan
  // SKU-kolumn: grå rutor syns lika mycket då.
  const imageCount = useMemo(() => {
    const g = groupImagesByProduct(tableHeaders, tableRows, folders, {});
    return { withSku: g.skuColumnIndex >= 0 ? g.withoutImage : 0, missing: g.withoutImage, total: g.products.length };
  }, [tableHeaders, tableRows, folders]);
  const productsWithoutImage = imageCount.withSku;
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const websiteUrl = useProfileStore((s) => s.websiteUrl);
  const siteCandidates = useUiPrefsStore((s) => s.siteImageCandidates);
  const floorImport = useUiPrefsStore((s) => s.floorImport);
  const milestones = usePlgStore((s) => s.milestones);
  const cards = usePlgStore((s) => s.cards);
  const { isQuiet, noteShown, noteTried, noteDismissed } = usePlgStore.getState();

  const signals = useMemo(() => ({
    rows,
    // Same heuristic the assistant's proactive checks use — a catalog counts as
    // "touched" once the user has moved off the template defaults.
    designTouched: !!(documentStyles?.templateId || documentStyles?.cardFieldOrder),
    hasLogo: !!brandLogo,
    websiteUrl: websiteUrl || '',
    userTemplates: 0,
    milestones: milestones || {},
    onCatalog: slot === 'catalog-idle',
    // Only the cards and grid renderers have a draggable field list.
    fieldDragSupported: ['cards', 'grid'].includes(pickRenderer(documentStyles)),
    // Renderas produktnamnen just nu i versaler? Läses ur samma nyckel som
    // nameStyle (roleTypography.js:75) — inte ur mallens id, för hon kan ha
    // slagit av det själv och då finns det inget att tipsa om.
    namesUppercase: documentStyles?.productNameTransform === 'uppercase',
    // Obesvarade bildkandidater från sajtavläsningen (`mood-image-chooser`).
    siteImageCandidates: siteCandidates?.images?.length || 0,
    productsWithoutImage,
    productsMissingImage: imageCount.missing,
    productsTotal: imageCount.total,
    layoutIsTable: documentStyles?.layout === 'table',
    // Katalogen kom ur golvet: { count, total, chapter, host } (noteImportSource).
    floorImport: floorImport || null,
  }), [rows, documentStyles, brandLogo, websiteUrl, milestones, slot, siteCandidates, productsWithoutImage, imageCount, floorImport]);

  // `cards` is in the dep list so the pick re-runs after a dismiss/try.
  const cap = useMemo(
    () => ((suppressed || slotSpentThisSession.has(slot)) ? null : pickCapability(slot, signals, isQuiet)),
    [slot, signals, isQuiet, suppressed, cards] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    if (!cap) return;
    // Count ONE show per card per session. Without this a reload (or a hot
    // reload in dev) spends a show the user never had a chance to read, and
    // three of those silently retire the card — the opposite of the intent.
    if (shownThisSession.has(cap.id)) return;
    shownThisSession.add(cap.id);
    noteShown(cap.id);
    trackActivation('plg_card', { capability: cap.id, action: 'shown', slot });
  }, [cap, slot, noteShown]);

  if (!cap) return null;

  const onTry = () => {
    slotSpentThisSession.add(slot);
    noteTried(cap.id);
    trackActivation('plg_card', { capability: cap.id, action: 'tried', slot });
    try { cap.act?.(); } catch { /* a nudge must never break the app */ }
  };
  const onAlt = () => {
    slotSpentThisSession.add(slot);
    noteTried(cap.id);
    trackActivation('plg_card', { capability: cap.id, action: 'tried', slot, via: 'alt' });
    try { cap.alt?.act?.(); } catch { /* a nudge must never break the app */ }
  };
  const showAlt = !!cap.alt && (!cap.alt.when || cap.alt.when(signals));
  const onDismiss = () => {
    slotSpentThisSession.add(slot);
    noteDismissed(cap.id);
    trackActivation('plg_card', { capability: cap.id, action: 'dismissed', slot });
  };

  return (
    <div
      className="pl-root"
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 10,
        padding: '10px 12px', borderRadius: 4,
        background: 'var(--bg-2)', border: '1px solid var(--rule)',
        borderLeft: '2px solid var(--accent)',
        maxWidth: 320, ...style,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, letterSpacing: '0.12em', color: 'var(--fg-3)', marginBottom: 4 }}>
          {t('plgTryThis')}
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--fg)' }}>{t(cap.labelKey, ...(cap.labelArgs ? cap.labelArgs(signals) : []))}</div>
        {cap.act && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            <button
              type="button"
              onClick={onTry}
              data-plg-try={cap.id}
              className="pl-mono pl-caps"
              style={{
                padding: '6px 10px', fontSize: 10, letterSpacing: '0.08em',
                background: 'var(--accent)', color: '#0a0a0a', border: 0, borderRadius: 3,
                cursor: 'pointer', fontWeight: 600,
              }}
            >
              {t(cap.gestureKey)}
            </button>
            {showAlt && (
              <button
                type="button"
                onClick={onAlt}
                data-plg-alt={cap.id}
                className="pl-mono pl-caps"
                style={{
                  padding: '6px 10px', fontSize: 10, letterSpacing: '0.08em',
                  background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule)', borderRadius: 3,
                  cursor: 'pointer',
                }}
              >
                {t(cap.alt.gestureKey)}
              </button>
            )}
          </div>
        )}
        {!cap.act && (
          <div className="pl-mono" style={{ marginTop: 6, fontSize: 10, color: 'var(--fg-2)' }}>
            {t(cap.gestureKey)}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('dismiss') || 'Dismiss'}
        title={t('dismiss') || 'Dismiss'}
        style={{
          background: 'transparent', border: 0, cursor: 'pointer',
          color: 'var(--fg-3)', fontSize: 14, lineHeight: 1, padding: 2,
        }}
      >
        ×
      </button>
    </div>
  );
}
