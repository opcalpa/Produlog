import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MiniCatalogPreview, dsToPreviewStyles, templatePreviewStyles } from './templatePreview';
import { useT } from '../../i18n/useI18n';

// Per-template detail view (target: surfaces/template-detail.html, round-2).
// Preview + system inspection + a SINGLE, undoable "Apply" — no Try / Replace /
// Duplicate (the apply path snapshots for undo and fires the "applied · undo"
// toast). Rendered as a modal rather than a route to keep it additive.

function titleCase(v) {
  if (v == null || v === '') return '—';
  return String(v).replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Miniature page-flow strip: how a catalogue on this template runs from cover
// to back page. Synthetic tiles in the template's paper/ink/accent — a cheap
// echo of the handoff detail-mock's all-pages filmstrip.
function PageRhythmStrip({ styles: s }) {
  const t = useT();
  const paper = s.catalogBgColor || s.bgColor || '#ffffff';
  const ink = s.headingColor || '#1a1a1a';
  const accent = s.accentColor || ink;
  const tiles = [
    { label: t('tdTileCover'), body: <div style={{ position: 'absolute', left: 6, bottom: 6, right: 6 }}><div style={{ height: 3, width: '70%', background: ink, marginBottom: 2 }} /><div style={{ height: 1.5, width: 12, background: accent }} /></div> },
    { label: t('tdTileIntro'), body: <div style={{ position: 'absolute', inset: 6 }}><div style={{ height: 2, width: '50%', background: ink, opacity: 0.8, marginBottom: 3 }} />{[0, 1, 2].map((i) => <div key={i} style={{ height: 1, width: '90%', background: ink, opacity: 0.25, marginBottom: 2 }} />)}</div> },
    { label: t('tdTileProducts'), body: <div style={{ position: 'absolute', inset: 6, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ background: ink, opacity: 0.12 }} />)}</div>, count: '×N' },
    { label: t('tdTileIndex'), body: <div style={{ position: 'absolute', inset: 6 }}>{[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ height: 1, width: i % 2 ? '75%' : '85%', background: ink, opacity: 0.3, marginBottom: 2.5 }} />)}</div> },
    { label: t('tdTileBack'), body: <div style={{ position: 'absolute', left: 6, bottom: 6 }}><div style={{ width: 8, height: 8, background: accent, opacity: 0.85 }} /></div> },
  ];
  return (
    <div style={{ marginTop: 22 }}>
      <div className="pl-mono" style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-4)', marginBottom: 8, textAlign: 'center' }}>{t('tdPageRhythm')}</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
        {tiles.map((tile) => (
          <div key={tile.label} style={{ textAlign: 'center' }}>
            <div style={{ width: 44, height: 58, background: paper, border: '1px solid var(--rule)', position: 'relative', overflow: 'hidden' }}>{tile.body}</div>
            <div className="pl-mono" style={{ fontSize: 8, color: 'var(--fg-4)', marginTop: 4 }}>{tile.label}{tile.count ? ` ${tile.count}` : ''}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Spec({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 11, color: 'var(--fg-2)', padding: '5px 0', borderBottom: '1px solid var(--rule)' }}>
      <span>{label}</span>
      <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{value}</span>
    </div>
  );
}

// Chevron used for prev/next template flipping.
function NavChevron({ dir, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Previous template' : 'Next template'}
      title={dir === 'prev' ? 'Previous template (←)' : 'Next template (→)'}
      style={{
        position: 'absolute', top: '50%', transform: 'translateY(-50%)',
        [dir === 'prev' ? 'left' : 'right']: 'max(12px, 2vw)', zIndex: 2,
        width: 44, height: 44, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(20,20,24,0.7)', border: '1px solid var(--rule-2)', color: '#fff',
        cursor: 'pointer', backdropFilter: 'blur(2px)',
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {dir === 'prev' ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
      </svg>
    </button>
  );
}

export default function TemplateDetailModal({ template, isUser = false, onApply, onClose, onPrev, onNext, products }) {
  const t = useT();
  // Flip between templates without leaving the enlarged view — arrows on screen
  // + ←/→ keys; Esc closes. (cowork/Calle: hard to reach this view and no way to
  // browse templates once inside it.)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' && onPrev) { e.preventDefault(); onPrev(); }
      else if (e.key === 'ArrowRight' && onNext) { e.preventDefault(); onNext(); }
      else if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPrev, onNext, onClose]);

  // Inbyggda mallar går genom katalogens EGEN mappning (tpl-thumbnail-truth) —
  // förut lästes `styles` rått här, så detaljvyn kunde visa rubrikfärg och
  // papper som den applicerade katalogen aldrig får.
  const preview = isUser ? dsToPreviewStyles(template.styles || {}) : templatePreviewStyles(template);

  const headingFont = preview.headingFont || preview.fontFamily || 'serif';
  const bodyFont = preview.fontFamily || 'sans-serif';
  const sampleName = products?.[0]?.name || 'Silk Blazer';
  const samplePrice = products?.[0]?.price || '€890';
  const swatches = [
    ['Paper', preview.catalogBgColor || preview.bgColor],
    ['Heading', preview.headingColor],
    ['Body', preview.color],
    ['Accent', preview.accentColor],
    ['Rule', preview.tableBorderColor],
  ].filter(([, c]) => !!c);

  const sectionHeader = { fontFamily: 'var(--mono)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', marginBottom: 10 };

  return createPortal(
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 1050 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)' }} />
      {onPrev && <NavChevron dir="prev" onClick={onPrev} />}
      {onNext && <NavChevron dir="next" onClick={onNext} />}
      <div
        role="dialog"
        aria-label={t('tdDialog', template.name)}
        style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 880, maxWidth: '94vw', maxHeight: '88vh', display: 'flex', flexDirection: 'column',
          background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 100px rgba(0,0,0,0.6)', color: 'var(--fg)',
        }}
      >
        {/* head */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderBottom: '1px solid var(--rule)', flexShrink: 0 }}>
          <button onClick={onClose} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{t('tdBack')}</button>
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>/ {isUser ? t('tdYourTemplates') : (template.category ? titleCase(template.category) : t('tdBuiltIn'))} / {template.name}</span>
          <span style={{ flex: 1 }} />
          <button onClick={onClose} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{t('tdCancel')}</button>
          <button onClick={onApply} data-template-apply className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10 }}>{t('tdApplyArrow')}</button>
        </div>

        {/* body */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', minHeight: 0, flex: 1 }}>
          {/* LEFT — hero + preview */}
          <div style={{ padding: '26px 30px', overflow: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 6, flexWrap: 'wrap' }}>
              <div className="pl-display" style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em' }}>{template.name}</div>
              {!isUser && <span className="pl-chip">{titleCase(template.category || 'template')}</span>}
              {isUser && <span className="pl-chip" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>{t('tdYourTemplate')}</span>}
              {Array.isArray(template.personality) && template.personality.map((p) => (
                <span key={p} className="pl-mono" style={{ fontSize: 9, padding: '2px 7px', background: 'var(--bg-3)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{p}</span>
              ))}
            </div>
            {template.description && (
              <div style={{ fontSize: 13, color: 'var(--fg-2)', lineHeight: 1.5, maxWidth: 520, marginBottom: 24 }}>{template.description}</div>
            )}
            {/* big preview on dark, like a page on the canvas */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 4px' }}>
              <div style={{ width: 300, boxShadow: '0 20px 50px rgba(0,0,0,0.45)', border: '1px solid var(--rule)' }}>
                <MiniCatalogPreview styles={preview} products={products} />
              </div>
            </div>
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', textAlign: 'center', marginTop: 10 }}>
              {t('tdLivePreview')}
            </div>

            {/* page rhythm — how a catalogue built on this template flows */}
            <PageRhythmStrip styles={preview} />
          </div>

          {/* RIGHT — system inspection */}
          <div style={{ background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', padding: '22px 18px', overflow: 'auto' }}>
            <div style={sectionHeader}>{t('tdTypography')}</div>
            <div style={{ fontFamily: `"${headingFont}", serif`, fontSize: 28, lineHeight: 1, marginBottom: 4 }}>{template.name}</div>
            <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>{t('tdHeading', headingFont)}</div>
            <div style={{ fontFamily: `"${bodyFont}", sans-serif`, fontSize: 12, marginBottom: 2 }}>Stonewashed linen, heavyweight</div>
            <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>{t('tdBody', bodyFont)}</div>
            {/* role samples — set in the template's own role type, with YOUR data */}
            {(preview.nameFontFamily || preview.priceFontFamily) && (
              <div style={{ marginBottom: 22, padding: '8px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule)' }}>
                <div style={{ fontFamily: `"${preview.nameFontFamily || bodyFont}", sans-serif`, fontSize: 12, fontWeight: preview.nameFontWeight || '600', textTransform: preview.productNameTransform !== 'none' ? preview.productNameTransform : 'none', letterSpacing: preview.productNameSpacing ? `${preview.productNameSpacing / 10}px` : 'normal', marginBottom: 2 }}>{sampleName}</div>
                <div style={{ fontFamily: `"${preview.priceFontFamily || bodyFont}", sans-serif`, fontSize: 10, fontWeight: preview.priceFontWeight || '400', letterSpacing: preview.priceLetterSpacing ? `${preview.priceLetterSpacing / 2}px` : 'normal', opacity: 0.75 }}>{samplePrice}</div>
                <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 5 }}>{t('tdNamePrice')}</div>
              </div>
            )}

            <div style={sectionHeader}>{t('tdColor')}</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 22 }}>
              {swatches.map(([name, c]) => (
                <div key={name} title={`${name} · ${c}`} style={{ width: 26, height: 26, background: c, border: '1px solid var(--rule-2)' }} />
              ))}
            </div>

            <div style={sectionHeader}>{t('tdSettings')}</div>
            <div style={{ marginBottom: 20 }}>
              <Spec label={t('tdLayout')} value={titleCase(preview.layout)} />
              {preview.cardsPerRow != null && <Spec label={t('tdCardsPerRow')} value={preview.cardsPerRow} />}
              <Spec label={t('tdCategoryHeader')} value={titleCase(preview.categoryHeaderStyle)} />
              <Spec label={t('tdBorderStyle')} value={titleCase(preview.tableBorderStyle)} />
              {preview.productImageRatio && <Spec label={t('tdImageRatio')} value={preview.productImageRatio} />}
            </div>

            <div style={sectionHeader}>{t('tdApplyHead')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button onClick={onApply} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10, justifyContent: 'center' }}>{t('tdApply')}</button>
              <button onClick={onClose} className="pl-btn pl-btn-line pl-btn-caps" style={{ fontSize: 10, justifyContent: 'center' }}>{t('tdCancel')}</button>
            </div>
            <div className="pl-mono" style={{ fontSize: 9, lineHeight: 1.6, marginTop: 12, color: 'var(--fg-4)' }}>
              {t('tdApplyNote')}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
