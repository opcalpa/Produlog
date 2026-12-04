import { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DocumentPreview from './DocumentPreview';
import SharePanel from './SharePanel';
import useReviewStore from '../../store/useReviewStore';
import MobileAdjustSheet from './MobileAdjustSheet';
import usePlgStore from '../../store/usePlgStore';
import { trackActivation, ACTIVATION } from '../../lib/activation';
import { scrollPreviewToPage } from '../../lib/previewReveal';
import { useT } from '../../i18n/useI18n';

// Phone catalog experience (B3). Philosophy (mobile.html / spec):
// phones BROWSE · REVIEW · SHARE — not design. So on <768px the /catalog
// route renders this instead of the desktop editor chrome: a read-only
// page browser, a comments sheet (reuses useReviewStore), and a share
// sheet (reuses the real SharePanel).
//
// Regeln sedan 2026-12-02 (kort mobile-quality-2026-12): telefonen granskar,
// delar och VÄLJER bland färdiga alternativ för hela katalogen — mall,
// bilder/tabell, upplägg, vilka produkter och vilka uppgifter — i arket
// Anpassa (MobileAdjustSheet). Det som kräver precision stannar på datorn,
// och arket säger det.

// Arket får aldrig bli högre än den SYNLIGA ytan. 82vh räknas i iOS mot
// skärmen utan webbläsarens verktygsfält, så med adressfält + bottenrad
// sköts rubriken med ✕ upp ovanför skärmen och arket gick inte att stänga
// (Calle 2026-12-01, Brave iOS). 100% = den fasta ramens höjd = det synliga.
function Sheet({ title, onClose, children, closeLabel }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)' }} />
      <div style={{ position: 'relative', background: 'var(--bg-2)', borderTop: '1px solid var(--rule-2)', maxHeight: 'calc(100% - 56px)', display: 'flex', flexDirection: 'column', borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--fg)' }}>{title}</span>
          <button onClick={onClose} aria-label={closeLabel} data-sheet-close className="pl-mono" style={{ width: 44, height: 44, margin: '-8px -10px -8px 0', color: 'var(--fg-3)', background: 'transparent', border: 0, fontSize: 15, cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>{children}</div>
      </div>
    </div>
  );
}

export default function CatalogMobile({
  headers, rows, selectedColumns, size, tocCategories,
  documentStyles, imageLookup, skuColumnIndex, brandName, docName,
  adjust,
}) {
  const navigate = useNavigate();
  const t = useT();
  const containerRef = useRef(null);
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 0 });
  const [sheet, setSheet] = useState(null); // 'comments' | 'share' | 'adjust' | null
  const [draft, setDraft] = useState('');

  // Sidans skala i telefonen. Förut fast 0,42: produktnamn och pris blev ~5 px
  // (mottagarpasset 2026-12-03). Nu: hela sidan i skärmens bredd, och Förstora
  // (knapp eller dubbeltryck) visar sidan i full storlek att läsa, med samma
  // punkt kvar under fingret.
  const [boxW, setBoxW] = useState(360);
  const [big, setBig] = useState(false);
  const anchor = useRef(null);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const measure = () => setBoxW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pageW = (size?.width || 210) * 3.78;
  const fit = Math.max(0.3, Math.min(1, (boxW - 24) / pageW));
  const zoom = big ? 1 : fit;
  const toggleBig = (clientX, clientY) => {
    const el = containerRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const x = clientX != null ? clientX - r.left : el.clientWidth / 2;
      const y = clientY != null ? clientY - r.top : el.clientHeight / 2;
      const inner = el.querySelector('.preview-canvas') || el;
      anchor.current = { x, y, left: inner.scrollLeft, top: el.scrollTop, from: zoom, to: big ? fit : 1 };
    }
    setBig((b) => !b);
  };
  useLayoutEffect(() => {
    const el = containerRef.current;
    const a = anchor.current;
    if (!el || !a) return;
    anchor.current = null;
    const k = a.to / a.from;
    // Sidled scrollar den inre ytan (DocumentPreview), höjdled den yttre.
    const inner = el.querySelector('.preview-canvas') || el;
    inner.scrollLeft = Math.max(0, (a.left + a.x) * k - a.x);
    el.scrollTop = Math.max(0, (a.top + a.y) * k - a.y);
  }, [big]);

  // Tipsraden under sidhuvudet: registrets förmåga `mobile-adjust`, med samma
  // minne som övriga tipskort (visad högst tre gånger, borta när hon provat).
  const [hintOn, setHintOn] = useState(() => !!adjust && !usePlgStore.getState().isQuiet('mobile-adjust'));
  useEffect(() => {
    if (!hintOn) return;
    usePlgStore.getState().noteShown('mobile-adjust');
    trackActivation('plg_card', { capability: 'mobile-adjust', action: 'shown', slot: 'mobile-catalog' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const openAdjust = useCallback(() => {
    setSheet('adjust');
    if (hintOn) {
      usePlgStore.getState().noteTried('mobile-adjust');
      trackActivation('plg_card', { capability: 'mobile-adjust', action: 'tried', slot: 'mobile-catalog' });
      setHintOn(false);
    }
    trackActivation(ACTIVATION.MOBILE_ADJUST_OPEN, { demo: /^\/demo/.test(window.location.pathname) });
  }, [hintOn]);
  useEffect(() => {
    const onOpen = () => openAdjust();
    window.addEventListener('produlog:open-mobile-adjust', onOpen);
    return () => window.removeEventListener('produlog:open-mobile-adjust', onOpen);
  }, [openAdjust]);

  // Medan ett ark är öppet döljs Kaisas runda knapp: den svävar över allt
  // (fixed, z 90) och låg annars ovanpå arkets knappar.
  useEffect(() => {
    if (!sheet) return undefined;
    document.body.setAttribute('data-mobile-sheet', '');
    return () => document.body.removeAttribute('data-mobile-sheet');
  }, [sheet]);

  // Hitta en produkt: hoppa till sidan där namnet står och blinka den. Läser
  // den renderade sidan (mät, härled inte) — samma text som kunden ser.
  const jumpToProduct = useCallback((name) => {
    setSheet(null);
    const root = containerRef.current;
    if (!root || !name) return;
    requestAnimationFrame(() => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.trim() === name) {
          const el = node.parentElement;
          if (!el) return;
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          const card = el.closest('[data-product-card], tr') || el.parentElement || el;
          card.style.outline = '3px solid var(--accent)';
          card.style.outlineOffset = '4px';
          card.setAttribute('data-jump-hit', '');
          setTimeout(() => { card.style.outline = ''; card.style.outlineOffset = ''; card.removeAttribute('data-jump-hit'); }, 2200);
          return;
        }
      }
    });
  }, []);

  const comments = useReviewStore((s) => s.comments);
  const addComment = useReviewStore((s) => s.addComment);
  const toggleResolved = useReviewStore((s) => s.toggleResolved);
  const removeComment = useReviewStore((s) => s.removeComment);

  const total = pageInfo.total || 0;
  const currentIdx = (pageInfo.current || 1) - 1;
  const openCount = comments.filter((c) => !c.resolved).length;

  const scrollToPage = useCallback((idx) => scrollPreviewToPage(containerRef.current, idx), []);

  // Keep the page rail's active chip in sync with scroll position.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      const cr = el.getBoundingClientRect();
      const mid = cr.top + cr.height / 2;
      const pages = el.querySelectorAll('[data-page]');
      let best = 0, bestD = Infinity;
      pages.forEach((p, i) => {
        const r = p.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) { bestD = d; best = i; }
      });
      setPageInfo((pi) => (pi.current === best + 1 ? pi : { ...pi, current: best + 1 }));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [total]);

  function postComment() {
    if (!draft.trim()) return;
    addComment({ pageIndex: currentIdx, x: 50, y: 50, body: draft, author: brandName || 'You' });
    setDraft('');
  }

  return (
    <div style={{ position: 'relative', height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Sidhuvudet: tillbaka och Anpassa, inget mer. Dela bor i bottenraden
          (förut stod den på två ställen), mallen bor i arket Anpassa. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
        <button onClick={() => navigate('/')} aria-label={t('mcBack')} className="pl-mono" style={{ width: 44, height: 44, flexShrink: 0, border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', fontSize: 16, cursor: 'pointer' }}>←</button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{brandName || 'Workspace'}</div>
          <div className="pl-display" style={{ fontSize: 15, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{docName || 'Name your catalog'}</div>
        </div>
        {adjust && (
          <button
            onClick={openAdjust}
            data-mobile-adjust-open
            style={{
              height: 44, padding: '0 12px', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 14, fontWeight: 600,
              border: '1px solid ' + (sheet === 'adjust' ? 'var(--accent)' : 'var(--rule-2)'), background: 'transparent', color: 'var(--fg)',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
            {t('mcAdjust')}
          </button>
        )}
      </div>
      {hintOn && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 6px 6px 14px', borderBottom: '1px solid var(--rule)', background: 'color-mix(in srgb, var(--accent) 12%, var(--bg))', fontSize: 13, color: 'var(--fg)' }}>
          <span style={{ flex: 1 }}>{t('mcAdjustHint')} ↑</span>
          <button
            aria-label={t('mcAdjustHintClose')}
            onClick={() => { setHintOn(false); usePlgStore.getState().noteDismissed('mobile-adjust'); trackActivation('plg_card', { capability: 'mobile-adjust', action: 'dismissed', slot: 'mobile-catalog' }); }}
            style={{ width: 36, height: 36, border: 0, background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }}
          >✕</button>
        </div>
      )}

      {/* Read-only page browser */}
      <style>{'[data-mobile-pages] .preview-canvas{padding:12px !important}'}</style>
      <div ref={containerRef} className="pl-gridbg" data-mobile-pages onDoubleClick={(e) => toggleBig(e.clientX, e.clientY)} style={{ flex: 1, overflow: 'auto', background: 'var(--bg-3)', minHeight: 0, touchAction: 'manipulation' }}>
        <DocumentPreview
          headers={headers}
          rows={rows}
          selectedColumns={selectedColumns}
          size={size}
          zoom={zoom}
          containerRef={containerRef}
          onPageInfo={setPageInfo}
          tocCategories={tocCategories}
          documentStyles={documentStyles}
          imageLookup={imageLookup}
          skuColumnIndex={skuColumnIndex}
        />
      </div>

      {/* Page rail */}
      {total > 0 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '8px 12px', borderTop: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
          <button onClick={() => toggleBig()} aria-pressed={big} data-mobile-zoom title={t('mcZoomHint')} className="pl-mono pl-caps"
            style={{ flexShrink: 0, height: 30, padding: '0 10px', fontSize: 10, border: '1px solid ' + (big ? 'var(--accent)' : 'var(--rule-2)'), background: 'transparent', color: big ? 'var(--accent)' : 'var(--fg-2)', cursor: 'pointer' }}>
            {big ? t('mcZoomOut') : t('mcZoomIn')}
          </button>
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              onClick={() => scrollToPage(i)}
              className="pl-mono"
              style={{ flexShrink: 0, minWidth: 30, height: 30, fontSize: 10, border: '1px solid ' + (i === currentIdx ? 'var(--accent)' : 'var(--rule-2)'), background: i === currentIdx ? 'rgba(212,237,31,0.08)' : 'transparent', color: i === currentIdx ? 'var(--accent)' : 'var(--fg-3)', cursor: 'pointer' }}
            >
              {String(i + 1).padStart(2, '0')}
            </button>
          ))}
        </div>
      )}

      {/* Bottom action bar */}
      <div style={{ display: 'flex', gap: 8, padding: '10px 14px calc(10px + env(safe-area-inset-bottom))', borderTop: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
        <button onClick={() => setSheet('comments')} className="pl-mono pl-caps" style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, padding: '13px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }}>
          ◐ {t('mcComments')}{openCount > 0 ? ` · ${openCount}` : ''}
        </button>
        <button onClick={() => setSheet('share')} className="pl-mono pl-caps" style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, padding: '13px', border: 0, background: 'var(--accent)', color: 'var(--bg)', fontWeight: 600, cursor: 'pointer' }}>
          ↗ {t('mcShare')}
        </button>
      </div>

      {sheet === 'adjust' && adjust && (
        <MobileAdjustSheet
          {...adjust}
          onClose={() => setSheet(null)}
          onJump={jumpToProduct}
        />
      )}

      {sheet === 'share' && (
        <Sheet title={t('mcShareTitle')} closeLabel={t('mcClose')} onClose={() => setSheet(null)}>
          <div style={{ padding: 16 }}>
            <SharePanel />
          </div>
        </Sheet>
      )}

      {sheet === 'comments' && (
        <Sheet title={`${t('mcComments')} · ${comments.length}`} closeLabel={t('mcClose')} onClose={() => setSheet(null)}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>{t('mcCommentOn', currentIdx + 1)}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && postComment()}
                placeholder={t('mcAddComment')}
                className="pl-mono"
                style={{ flex: 1, minWidth: 0, padding: '10px', fontSize: 12, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none' }}
              />
              <button onClick={postComment} className="pl-mono pl-caps" style={{ fontSize: 10, padding: '0 14px', background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer' }}>{t('mcPost')}</button>
            </div>
          </div>
          <div style={{ padding: '4px 0 16px' }}>
            {comments.length === 0 && (
              <div style={{ padding: '32px 24px', textAlign: 'center' }}>
                <div style={{ fontSize: 28, opacity: 0.3 }}>○</div>
                <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 10 }}>{t('mcNoComments')}</div>
              </div>
            )}
            {comments.map((c) => (
              <div key={c.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{c.author}</span>
                  <span className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)' }}>{t('mcPage', c.pageIndex + 1)}</span>
                  <span style={{ flex: 1 }} />
                  <span className="pl-mono pl-caps" style={{ fontSize: 8, color: c.resolved ? 'var(--good)' : 'var(--warn)', padding: '2px 6px', border: '1px solid currentColor' }}>{c.resolved ? '✓' : '○'}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--fg)', lineHeight: 1.5, marginBottom: 8 }}>{c.body}</div>
                {c.replies.length > 0 && (
                  <div style={{ paddingLeft: 10, borderLeft: '1px solid var(--rule-2)', marginBottom: 8 }}>
                    {c.replies.map((r) => (
                      <div key={r.id} style={{ marginBottom: 6 }}>
                        <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{r.author}</span>
                        <div style={{ fontSize: 12, color: 'var(--fg-2)' }}>{r.body}</div>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => toggleResolved(c.id)} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '6px 10px', border: '1px solid var(--rule-2)', background: 'transparent', color: c.resolved ? 'var(--fg-3)' : 'var(--good)', cursor: 'pointer' }}>{c.resolved ? t('mcReopen') : t('mcResolve')}</button>
                  <button onClick={() => removeComment(c.id)} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '6px 10px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--warn)', cursor: 'pointer' }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}
