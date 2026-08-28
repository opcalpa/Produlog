import { useRef, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DocumentPreview from './DocumentPreview';
import SharePanel from './SharePanel';
import useReviewStore from '../../store/useReviewStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { scrollPreviewToPage } from '../../lib/previewReveal';

// Phone catalog experience (B3). Philosophy (mobile.html / spec):
// phones BROWSE · REVIEW · SHARE — not design. So on <768px the /catalog
// route renders this instead of the desktop editor chrome: a read-only
// page browser, a comments sheet (reuses useReviewStore), and a share
// sheet (reuses the real SharePanel).
//
// DELIBERATE DEVIATION (logged in memory decision_handoff_deviations):
// a minimal "Catalog style" sheet lets phones swap the whole template
// (which bundles colors + per-role typography in one tap). This is the
// scoped exception to "no design on mobile" — granular fine-tuning &
// layout still stay a desktop job, and the sheet says so.

function Sheet({ title, onClose, children }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)' }} />
      <div style={{ position: 'relative', background: 'var(--bg-2)', borderTop: '1px solid var(--rule-2)', maxHeight: '82vh', display: 'flex', flexDirection: 'column', borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--fg)' }}>{title}</span>
          <button onClick={onClose} className="pl-mono" style={{ width: 28, height: 28, color: 'var(--fg-3)', background: 'transparent', border: 0, fontSize: 15, cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>{children}</div>
      </div>
    </div>
  );
}

export default function CatalogMobile({
  headers, rows, selectedColumns, size, tocCategories,
  documentStyles, imageLookup, skuColumnIndex, brandName, docName,
}) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 0 });
  const [sheet, setSheet] = useState(null); // 'comments' | 'share' | 'style' | null
  const [draft, setDraft] = useState('');
  const [activeTpl, setActiveTpl] = useState(null);

  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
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
    <div style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Doc header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
        <button onClick={() => navigate('/')} className="pl-mono" style={{ width: 30, height: 30, border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }}>←</button>
        <span style={{ width: 26, height: 26, background: 'var(--accent)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>P</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-3)' }}>{brandName || 'Workspace'}</div>
          <div className="pl-display" style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{docName || 'Name your catalog'}</div>
        </div>
        <button onClick={() => setSheet('style')} className="pl-mono" style={{ width: 32, height: 32, border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }} aria-label="Catalog style">✦</button>
        <button onClick={() => setSheet('share')} className="pl-mono" style={{ width: 32, height: 32, border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }}>↗</button>
      </div>

      {/* Read-only page browser */}
      <div ref={containerRef} className="pl-gridbg" style={{ flex: 1, overflow: 'auto', background: 'var(--bg-3)', minHeight: 0 }}>
        <DocumentPreview
          headers={headers}
          rows={rows}
          selectedColumns={selectedColumns}
          size={size}
          zoom={0.42}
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
          ◐ Comments{openCount > 0 ? ` · ${openCount}` : ''}
        </button>
        <button onClick={() => setSheet('share')} className="pl-mono pl-caps" style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, padding: '13px', border: 0, background: 'var(--accent)', color: 'var(--bg)', fontWeight: 600, cursor: 'pointer' }}>
          ↗ Share
        </button>
      </div>

      {sheet === 'style' && (
        <Sheet title="Catalog style" onClose={() => setSheet(null)}>
          <div style={{ padding: 16 }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 12 }}>
              Tap a template — colors &amp; type apply to every page
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {CATALOG_TEMPLATES.map((tpl) => {
                // Samma mappning som knappen APPLICERAR nedan — annars visar
                // färgremsan en rubrikfärg katalogen aldrig får
                // (tpl-thumbnail-truth).
                const s = mapTemplateToDocumentStyles(tpl);
                const active = activeTpl === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => { setDocumentStyle(mapTemplateToDocumentStyles(tpl)); setActiveTpl(tpl.id); }}
                    style={{ textAlign: 'left', border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'), background: active ? 'rgba(212,237,31,0.06)' : 'var(--bg-3)', padding: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <div style={{ display: 'flex', height: 38, overflow: 'hidden', border: '1px solid var(--rule)' }}>
                      <span style={{ flex: 2, background: s.catalogBgColor || s.bgColor || '#ffffff' }} />
                      <span style={{ flex: 1, background: s.accentColor || '#000000' }} />
                      <span style={{ flex: 1, background: s.headerColor || s.cellColor || '#000000' }} />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)' }}>{tpl.name}</div>
                      <div style={{ fontSize: 10, color: 'var(--fg-3)', lineHeight: 1.35, marginTop: 2 }}>{tpl.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginTop: 16, textAlign: 'center', lineHeight: 1.5 }}>
              Fine-tuning, layout &amp; per-element edits — open on desktop
            </div>
          </div>
        </Sheet>
      )}

      {sheet === 'share' && (
        <Sheet title="Share catalog" onClose={() => setSheet(null)}>
          <div style={{ padding: 16 }}>
            <SharePanel />
          </div>
        </Sheet>
      )}

      {sheet === 'comments' && (
        <Sheet title={`Comments · ${comments.length}`} onClose={() => setSheet(null)}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>Comment on page {currentIdx + 1}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && postComment()}
                placeholder="Add a comment…"
                className="pl-mono"
                style={{ flex: 1, minWidth: 0, padding: '10px', fontSize: 12, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none' }}
              />
              <button onClick={postComment} className="pl-mono pl-caps" style={{ fontSize: 10, padding: '0 14px', background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer' }}>Post</button>
            </div>
          </div>
          <div style={{ padding: '4px 0 16px' }}>
            {comments.length === 0 && (
              <div style={{ padding: '32px 24px', textAlign: 'center' }}>
                <div style={{ fontSize: 28, opacity: 0.3 }}>○</div>
                <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 10 }}>No comments yet</div>
              </div>
            )}
            {comments.map((c) => (
              <div key={c.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{c.author}</span>
                  <span className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)' }}>page {c.pageIndex + 1}</span>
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
                  <button onClick={() => toggleResolved(c.id)} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '6px 10px', border: '1px solid var(--rule-2)', background: 'transparent', color: c.resolved ? 'var(--fg-3)' : 'var(--good)', cursor: 'pointer' }}>{c.resolved ? '↺ Reopen' : '✓ Resolve'}</button>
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
