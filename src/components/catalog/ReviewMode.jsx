import { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import DocumentPreview from './DocumentPreview';
import useReviewStore from '../../store/useReviewStore';
import { scrollPreviewToPage } from '../../lib/previewReveal';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { specialPageLabel } from '../../lib/pageLabels';
import { useT } from '../../i18n/useI18n';

// Review mode (B2) — real pinned comments + threaded replies over the
// actual catalog canvas. Target: surfaces/review-mode.html. Three panes:
// PageList · read-only canvas with pins · CommentRail. State/persistence
// is the net-new useReviewStore (cloud-synced for members, local for
// guests — same contract as the other stores).

function timeAgo(ts, t) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return t('revJustNow');
  const m = Math.floor(s / 60);
  if (m < 60) return t('revMinAgo', m);
  const h = Math.floor(m / 60);
  if (h < 24) return t('revHourAgo', h);
  const d = Math.floor(h / 24);
  return d === 1 ? t('revYesterday') : t('revDaysAgo', d);
}

function avatarColor(author) {
  if (author === 'You') return 'var(--accent)';
  let h = 0;
  for (let i = 0; i < author.length; i++) h = (h * 31 + author.charCodeAt(i)) % 360;
  return `hsl(${h}, 55%, 62%)`;
}

export default function ReviewMode({
  headers, rows, selectedColumns, size, zoom,
  tocCategories, documentStyles, imageLookup, skuColumnIndex,
  brandName, onBackToDesign,
}) {
  const t = useT();
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const containerRef = useRef(null);
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 0 });
  const [currentPage, setCurrentPage] = useState(0);
  const [activeComment, setActiveComment] = useState(null);
  const [filter, setFilter] = useState('open'); // open | all | resolved | mine
  const [pinMode, setPinMode] = useState(false);
  const [draft, setDraft] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [tick, setTick] = useState(0); // forces pin reposition on scroll/zoom

  const comments = useReviewStore((s) => s.comments);
  const addComment = useReviewStore((s) => s.addComment);
  const addReply = useReviewStore((s) => s.addReply);
  const toggleResolved = useReviewStore((s) => s.toggleResolved);
  const removeComment = useReviewStore((s) => s.removeComment);

  const author = (brandName || 'You');
  const total = pageInfo.total || 0;

  // Sidornas namn läses ur de sidor som faktiskt ritas, som i redigeraren.
  // Förr hette första sidan alltid "Cover" och sista alltid "Back", också när
  // katalogen inte hade någon baksida (småskav 9, UX-ronden 2026-12-07).
  const [pageIds, setPageIds] = useState([]);
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setPageIds(Array.from(el.querySelectorAll('[data-page]'), (p) => p.getAttribute('data-special-page-id')));
  }, [total]);
  const pageLabel = useCallback((i) => {
    const id = pageIds[i];
    const page = id ? specialPages?.[id] : null;
    if (page) return specialPageLabel(page, t);
    return t('revPageN', i + 1);
  }, [pageIds, specialPages, t]);

  // Reposition pins on scroll / resize / zoom.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const bump = () => setTick((t) => t + 1);
    el.addEventListener('scroll', bump, { passive: true });
    window.addEventListener('resize', bump);
    return () => { el.removeEventListener('scroll', bump); window.removeEventListener('resize', bump); };
  }, []);
  useLayoutEffect(() => { setTick((t) => t + 1); }, [zoom, total, comments.length]);

  // Track which page is centered for the PageList highlight.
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
      setCurrentPage(best);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [total]);

  const scrollToPage = useCallback((idx) => scrollPreviewToPage(containerRef.current, idx), []);

  function handleCanvasClick(e) {
    if (!pinMode) return;
    const el = containerRef.current;
    if (!el) return;
    const pages = el.querySelectorAll('[data-page]');
    for (let i = 0; i < pages.length; i++) {
      const r = pages[i].getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        const id = addComment({ pageIndex: i, x, y, body: draft || t('revNewComment'), author });
        setActiveComment(id);
        setDraft('');
        setPinMode(false);
        return;
      }
    }
  }

  function pinPosition(c) {
    const el = containerRef.current;
    if (!el) return null;
    const pages = el.querySelectorAll('[data-page]');
    const page = pages[c.pageIndex];
    if (!page) return null;
    const cr = el.getBoundingClientRect();
    const pr = page.getBoundingClientRect();
    return {
      left: pr.left - cr.left + (c.x / 100) * pr.width,
      top: pr.top - cr.top + (c.y / 100) * pr.height,
    };
  }

  const filtered = comments.filter((c) => {
    if (filter === 'open') return !c.resolved;
    if (filter === 'resolved') return c.resolved;
    if (filter === 'mine') return c.author === author || c.replies.some((r) => r.author === author);
    return true;
  });
  const openCount = comments.filter((c) => !c.resolved).length;
  const resolvedCount = comments.length - openCount;
  const mineCount = comments.filter((c) => c.author === author || c.replies.some((r) => r.author === author)).length;
  const pagePins = comments.filter((c) => filter === 'all' || (filter === 'resolved' ? c.resolved : filter === 'mine' ? (c.author === author || c.replies.some((r) => r.author === author)) : !c.resolved));

  const segBtn = (on) => ({ padding: '5px 10px', fontSize: 10, fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.06em', cursor: 'pointer', border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'), background: on ? 'rgba(212,237,31,0.08)' : 'transparent', color: on ? 'var(--accent)' : 'var(--fg-3)' });

  return (
    <div className="pl-root flex-1 flex flex-col min-h-0" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Secondary bar */}
      <div style={{ minHeight: 42, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 14px', gap: 10, flexWrap: 'wrap' }}>
        <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{t('revReadOnly')}</span>
        <span style={{ width: 1, height: 18, background: 'var(--rule)' }} />
        <div style={{ display: 'flex' }}>
          <button style={segBtn(filter === 'open')} onClick={() => setFilter('open')}>{t('revOpen')} · {openCount}</button>
          <button style={segBtn(filter === 'all')} onClick={() => setFilter('all')}>{t('revAll')} · {comments.length}</button>
          <button style={segBtn(filter === 'resolved')} onClick={() => setFilter('resolved')}>{t('revResolved')} · {resolvedCount}</button>
          <button style={segBtn(filter === 'mine')} onClick={() => setFilter('mine')}>{t('revMine')} · {mineCount}</button>
        </div>
        <span style={{ flex: 1 }} />
        <button onClick={onBackToDesign} className="pl-mono pl-caps" style={{ fontSize: 10, padding: '6px 12px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }}>{t('revBackToDesign')}</button>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Page list */}
        <aside style={{ width: 200, flexShrink: 0, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', padding: '12px 0', overflow: 'auto' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', padding: '0 16px 10px' }}>{t('revPages')} · {total}</div>
          {Array.from({ length: total }, (_, i) => {
            const open = comments.filter((c) => c.pageIndex === i && !c.resolved).length;
            const active = i === currentPage;
            return (
              <button key={i} onClick={() => scrollToPage(i)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '7px 16px', background: active ? 'rgba(212,237,31,0.06)' : 'transparent', borderLeft: '2px solid ' + (active ? 'var(--accent)' : 'transparent'), textAlign: 'left', border: 0, cursor: 'pointer' }}>
                <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', width: 16 }}>{String(i + 1).padStart(2, '0')}</span>
                <span style={{ flex: 1, fontSize: 12, color: active ? 'var(--accent)' : 'var(--fg-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pageLabel(i)}</span>
                {open > 0 && <span style={{ width: 16, height: 16, borderRadius: '50%', background: 'var(--warn)', color: 'var(--bg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700 }}>{open}</span>}
              </button>
            );
          })}
        </aside>

        {/* Canvas + pins. DocumentPreview is itself the scroll container
            (it owns containerRef); the overlay sits on top of the same box. */}
        <div
          onClick={handleCanvasClick}
          style={{ flex: 1, minWidth: 0, position: 'relative', display: 'flex', minHeight: 0, cursor: pinMode ? 'crosshair' : 'default' }}
        >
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
          {/* Pin overlay */}
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
            {tick >= 0 && pagePins.map((c) => {
              const pos = pinPosition(c);
              if (!pos) return null;
              const isActive = activeComment === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => { setActiveComment(c.id); scrollToPage(c.pageIndex); }}
                  title={c.body}
                  style={{ position: 'absolute', left: pos.left, top: pos.top, transform: 'translate(-50%, -100%)', pointerEvents: 'auto', border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, borderRadius: '50% 50% 50% 0', transform: 'rotate(-45deg)', background: c.resolved ? 'var(--fg-4)' : isActive ? 'var(--warn)' : 'var(--accent)', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 10, fontWeight: 700, boxShadow: '0 4px 12px rgba(0,0,0,0.35), 0 0 0 2px var(--bg-2)' }}>
                    <span style={{ transform: 'rotate(45deg)' }}>{(c.author || '?').charAt(0).toUpperCase()}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Comment rail */}
        <aside style={{ width: 340, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--fg)' }}>{t('revComments')}</div>
            <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{t('revShown', filtered.length)}</span>
          </div>

          <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
            {filtered.length === 0 && (
              <div style={{ padding: '40px 24px', textAlign: 'center' }}>
                <div style={{ fontSize: 30, opacity: 0.3 }}>○</div>
                <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 10 }}>{t('revNoMatch')}</div>
                <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 8 }}>{t('revDropHint')}</div>
              </div>
            )}
            {filtered.map((c) => {
              const isActive = activeComment === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => { setActiveComment(c.id); scrollToPage(c.pageIndex); }}
                  style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)', borderLeft: '2px solid ' + (isActive ? 'var(--accent)' : 'transparent'), background: isActive ? 'rgba(212,237,31,0.05)' : 'transparent', cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ width: 22, height: 22, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: avatarColor(c.author), color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 10, fontWeight: 700 }}>{(c.author || '?').charAt(0).toUpperCase()}</span>
                    <span style={{ fontSize: 12, fontWeight: 500 }}>{c.author}</span>
                    <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{timeAgo(c.createdAt, t)}</span>
                    <span style={{ flex: 1 }} />
                    <span className="pl-mono pl-caps" style={{ fontSize: 8, color: c.resolved ? 'var(--good)' : 'var(--warn)', padding: '2px 6px', border: '1px solid currentColor' }}>{c.resolved ? t('revStatusResolved') : t('revStatusOpen')}</span>
                  </div>
                  <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>{t('revOn', pageLabel(c.pageIndex))}</div>
                  <div style={{ fontSize: 13, color: 'var(--fg)', lineHeight: 1.55, marginBottom: 10 }}>{c.body}</div>

                  {c.replies.length > 0 && (
                    <div style={{ paddingLeft: 12, borderLeft: '1px solid var(--rule-2)', display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 10 }}>
                      {c.replies.map((r) => (
                        <div key={r.id}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{ width: 20, height: 20, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: avatarColor(r.author), color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700 }}>{(r.author || '?').charAt(0).toUpperCase()}</span>
                            <span style={{ fontSize: 11, fontWeight: 500 }}>{r.author}</span>
                            <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{timeAgo(r.createdAt, t)}</span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5 }}>{r.body}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {isActive && (
                    <div onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && replyDraft.trim()) { addReply(c.id, { author, body: replyDraft }); setReplyDraft(''); } }}
                          placeholder={t('revReply')}
                          className="pl-mono"
                          style={{ flex: 1, minWidth: 0, padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none' }}
                        />
                        <button onClick={() => { if (replyDraft.trim()) { addReply(c.id, { author, body: replyDraft }); setReplyDraft(''); } }} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '0 8px', background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer' }}>↩</button>
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <button onClick={() => toggleResolved(c.id)} className="pl-mono pl-caps" style={{ flex: 1, fontSize: 9, padding: '6px 4px', justifyContent: 'center', border: '1px solid ' + (c.resolved ? 'var(--rule-2)' : 'var(--good)'), color: c.resolved ? 'var(--fg-3)' : 'var(--good)', background: 'transparent', cursor: 'pointer' }}>{c.resolved ? t('revReopen') : t('revResolve')}</button>
                        <button onClick={() => { removeComment(c.id); setActiveComment(null); }} className="pl-mono pl-caps" style={{ flex: 1, fontSize: 9, padding: '6px 4px', justifyContent: 'center', border: '1px solid var(--rule-2)', color: 'var(--warn)', background: 'transparent', cursor: 'pointer' }}>{t('revDelete')}</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Compose */}
          <div style={{ padding: '14px 18px', borderTop: '1px solid var(--rule)' }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="pl-dot" /><span>{pinMode ? t('revPlaceHint') : t('revNewComment')}</span>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('revPlaceholder')}
              style={{ width: '100%', minHeight: 56, padding: 10, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', outline: 'none', fontFamily: 'Inter Tight, sans-serif', fontSize: 12, color: 'var(--fg)', resize: 'vertical' }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <span style={{ flex: 1 }} />
              <button
                onClick={() => setPinMode((v) => !v)}
                className="pl-mono pl-caps"
                style={{ fontSize: 10, padding: '7px 12px', border: '1px solid ' + (pinMode ? 'var(--accent)' : 'var(--rule-2)'), background: pinMode ? 'rgba(212,237,31,0.08)' : 'transparent', color: pinMode ? 'var(--accent)' : 'var(--fg-2)', cursor: 'pointer' }}
              >
                {pinMode ? t('revCancelPin') : t('revDropPin')}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
