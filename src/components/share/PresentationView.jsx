// Kort custom-send-is-a-presentation-page (Calle 2026-11-12, Fable-dom): what the customer of the
// customer receives. A club's buyer opens it: the picture that was chosen, the sender's name, a
// short message and ONE thing to do (reply to the sender). Nothing to edit; the only way into
// Produlog is the quiet "Made with" line at the foot.
//
// Kort share-page-wears-the-brand + share-page-presentations (Calle 2026-11-12, "kör på 1"): ONE
// page on the brand's paper and ink (what its catalog renders; white when nobody styled it).
// Wide: the picture left, the words right (the Reztokia spread), the customer's mark up close
// as its own square. Phone: the same parts stacked. A ruled strip on top (logo · To · month)
// keeps the logo and the addressee on one deliberate line. Swatches (Muuto), a details table
// (Rayon) and the reply as a ruled bar with an arrow (Yunjac). The hairline is the building block.
//
// The SAME component renders the live page (/share/<id>) and the preview in the studio's send
// dialog, so the sender sees exactly what the customer gets (not a picture of it).

import { useEffect, useRef, useState } from 'react';
import useGoogleFonts from '../../hooks/useGoogleFonts';
import { hostOf, lookOf } from '../../lib/customizer/presentation';

const T = {
  sv: { to: 'Till {0}', reply: 'Svara {0}', subject: '{0} för {1}', subjectNoCustomer: '{0}', made: 'Gjord med', details: 'Detaljer', close: 'Stäng', zoomIn: 'Klicka för att zooma', months: ['jan', 'feb', 'mars', 'apr', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'] },
  en: { to: 'For {0}', reply: 'Reply to {0}', subject: '{0} for {1}', subjectNoCustomer: '{0}', made: 'Made with', details: 'Details', close: 'Close', zoomIn: 'Click to zoom', months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] },
};

/** The reply e-mail: to the sender, the subject already filled in. */
export function replyHref(p) {
  const t = T[p?.lang] || T.en;
  const email = String(p?.from?.email || '').trim();
  if (!email) return '';
  const product = p?.title || p?.product || '';
  // A title already names the customer ("× Djursholms GK"); only the old product name gets "for …".
  const subject = !p?.title && p?.customer ? t.subject.replace('{0}', product).replace('{1}', p.customer) : t.subjectNoCustomer.replace('{0}', product);
  return `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}`;
}

const mix = (ink, pct) => `color-mix(in srgb, ${ink} ${pct}%, transparent)`;

/**
 * Kort share-page-zoom-like-a-shop: the picture on its own, the way a shop shows it. A click zooms
 * to 2× at that point, again to 4×, again back; wheel and pinch zoom freely (1–5×); drag moves.
 * Closing is Esc, ✕ or a click beside the picture, never a click ON it (that was "exit full screen").
 */
export function ImageViewer({ src, alt, paper, ink, label, onClose }) {
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 });
  const imgRef = useRef(null);
  const drag = useRef(null);
  const pts = useRef(new Map());
  const moved = useRef(false);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  // Zoom to `s` keeping the point (cx, cy) on the screen where it is.
  const zoomAt = (s, cx, cy) => setZ((cur) => {
    const n = Math.min(5, Math.max(1, s));
    if (n === 1) return { s: 1, x: 0, y: 0 };
    const r = imgRef.current?.getBoundingClientRect(); if (!r) return { ...cur, s: n };
    const ox = cx - (r.left + r.width / 2); const oy = cy - (r.top + r.height / 2);
    const k = n / cur.s;
    return { s: n, x: cur.x - ox * (k - 1), y: cur.y - oy * (k - 1) };
  });
  const onImgClick = (e) => {
    e.stopPropagation();
    if (moved.current) { moved.current = false; return; }
    const next = z.s < 1.9 ? 2 : z.s < 3.9 ? 4 : 1;
    zoomAt(next, e.clientX, e.clientY);
  };
  const onWheel = (e) => { e.preventDefault(); zoomAt(z.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); };
  const onDown = (e) => {
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, ox: z.x, oy: z.y };
    if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; drag.current = { pinch: Math.hypot(a.x - b.x, a.y - b.y), s: z.s }; }
  };
  const onMove = (e) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current; if (!d) return;
    if (d.pinch && pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      moved.current = true;
      zoomAt(d.s * (Math.hypot(a.x - b.x, a.y - b.y) / d.pinch), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (!d.pinch && z.s > 1) {
      const dx = e.clientX - d.x; const dy = e.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true;
      setZ((cur) => ({ ...cur, x: d.ox + dx, y: d.oy + dy }));
    }
  };
  const onUp = (e) => { pts.current.delete(e.pointerId); if (pts.current.size === 0) drag.current = null; };
  return (
    <div role="dialog" aria-label={alt} className="fixed inset-0 z-[300] flex items-center justify-center overflow-hidden select-none"
      style={{ background: paper, touchAction: 'none' }} onClick={onClose} onWheel={onWheel}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} data-presentation-viewer data-zoom={z.s}>
      <img ref={imgRef} src={src} alt={alt} draggable={false} onClick={onImgClick}
        className="max-w-[94vw] max-h-[92vh] w-auto h-auto"
        style={{ transform: `translate(${z.x}px, ${z.y}px) scale(${z.s})`, transition: drag.current ? 'none' : 'transform 180ms ease-out', cursor: z.s >= 3.9 ? 'zoom-out' : 'zoom-in' }}
        data-presentation-viewer-img />
      <button type="button" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 right-4 w-10 h-10 rounded-full text-[22px] leading-none" style={{ color: ink, background: mix(ink, 8) }} data-presentation-viewer-close>×</button>
    </div>
  );
}

export default function PresentationView({ p, id = '', preview = false, onReply, onMade, onEditTitle, onWeb }) {
  const t = T[p?.lang] || T.en;
  const look = lookOf(p);
  const ink = look.ink;
  const line = mix(ink, 14);
  const images = p?.images || [];
  const image = images[0]?.src || '';
  const detail = images.find((im) => im.role === 'detail')?.src || '';
  const brand = String(p?.from?.brand || '').trim();
  const href = replyHref(p);
  const title = p?.title || p?.product || '';
  const to = String(p?.to || p?.customer || '').trim();
  const web = String(p?.from?.web || '').trim();
  const swatches = (p?.swatches || []).slice(0, 5);
  const details = (p?.details || []).slice(0, 4);
  const dark = ink === '#ffffff';
  useGoogleFonts(look.font ? [look.font] : []);
  const headFont = look.font ? { fontFamily: `'${look.font}', system-ui, sans-serif` } : undefined;
  const madeHref = `https://getprodulog.com/?ref=share${id ? `&sid=${encodeURIComponent(id)}` : ''}`;
  const [view, setView] = useState('');
  const when = (() => { const d = p?.at ? new Date(p.at) : new Date(); return `${t.months[d.getMonth()]} ${d.getFullYear()}`; })();
  const pic = (src, cls, alt, data) => (
    <img src={src} alt={alt} {...{ [data]: '' }} className={`block w-full h-auto ${preview ? '' : 'cursor-zoom-in'} ${cls}`} style={{ outline: `1px solid ${line}`, outlineOffset: -1 }}
      title={preview ? undefined : t.zoomIn} onClick={preview ? undefined : () => setView(src)} />
  );
  return (
    <div className={`${preview ? 'min-h-full' : 'min-h-screen'} w-full flex flex-col`} style={{ background: look.paper, color: ink }} data-presentation data-paper={look.paper}>
      {/* The strip: the logo and the addressee on one ruled line. */}
      <header className="w-full max-w-[1200px] mx-auto px-5 sm:px-10 pt-6">
        <div className="flex items-center gap-4 pb-4" style={{ borderBottom: `1px solid ${line}` }}>
          {p?.from?.logo
            ? <img src={p.from.logo} alt={brand} className="h-6 sm:h-7 w-auto max-w-[160px] object-contain" style={{ filter: dark && !p.from.logoOnDark ? 'brightness(0) invert(1)' : 'none' }} data-presentation-logo />
            : <span className="text-[13px] tracking-[0.18em] uppercase" style={headFont} data-presentation-brand>{brand}</span>}
          <span className="ml-auto text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-right" style={{ color: mix(ink, 55) }}>
            {to && <span data-presentation-to>{t.to.replace('{0}', to)}</span>}
            {to && <span className="mx-2" aria-hidden>·</span>}
            <span data-presentation-when>{when}</span>
          </span>
        </div>
      </header>
      <main className="w-full max-w-[1200px] mx-auto px-5 sm:px-10 py-6 sm:py-10 flex-1 grid gap-6 md:gap-10 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start">
        <div data-presentation-image-wrap>
          {image && <div data-presentation-image-box>{pic(image, '', title, 'data-presentation-image')}</div>}
        </div>
        <div className="flex flex-col gap-5 md:sticky md:top-6">
          {/* Mobile first (Calle 2026-11-12: Gustav opens it on his phone): on a phone the close-up comes after the
              reply, so the picture is followed by the title and the answer, not by a second tall picture. */}
          {detail && <div className="w-full max-w-[360px] order-last md:order-none" data-presentation-detail>{pic(detail, 'aspect-square object-cover', title, 'data-presentation-detail-img')}</div>}
          {title && (
            <h1 className={`text-[26px] sm:text-[34px] leading-[1.08] font-semibold tracking-tight ${preview && onEditTitle ? 'cursor-text' : ''}`} style={headFont}
              onDoubleClick={preview ? onEditTitle : undefined} data-presentation-product>{title}</h1>
          )}
          {p?.message && <p className="text-[15px] leading-relaxed whitespace-pre-line" style={{ color: mix(ink, 78) }} data-presentation-message>{p.message}</p>}
          {swatches.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-3" data-presentation-swatches>
              {swatches.map((sw, i) => (
                <div key={i} className="flex items-center gap-2 text-[11px]" style={{ color: mix(ink, 70) }}>
                  <span className="w-4 h-4 shrink-0" style={{ background: sw.hex, outline: `1px solid ${line}` }} />
                  <span>{sw.name}{sw.material ? ` · ${sw.material}` : ''}</span>
                </div>
              ))}
            </div>
          )}
          {details.length > 0 && (
            <div data-presentation-details>
              <p className="text-[10px] uppercase tracking-[0.16em] pb-2" style={{ color: mix(ink, 55) }}>{t.details}</p>
              {details.map((d, i) => (
                <div key={i} className="flex items-baseline gap-4 py-2 text-[12px]" style={{ borderTop: `1px solid ${line}` }}>
                  {d.label && <span className="uppercase tracking-[0.08em] text-[10px]" style={{ color: mix(ink, 60) }}>{d.label}</span>}
                  <span className="ml-auto text-right">{d.value}</span>
                </div>
              ))}
              <div style={{ borderTop: `1px solid ${line}` }} />
            </div>
          )}
          {href && (
            <a href={preview ? undefined : href} role={preview ? 'presentation' : undefined}
              onClick={(e) => { if (preview) { e.preventDefault(); return; } onReply?.(); }}
              className="group flex items-stretch w-full max-w-[360px] text-[13px] font-medium cursor-pointer" style={{ border: `1px solid ${ink}` }} data-presentation-reply>
              <span className="flex-1 px-4 py-3 uppercase tracking-[0.08em]">{t.reply.replace('{0}', brand || p?.from?.email || '')}</span>
              <span className="px-4 py-3 transition-transform group-hover:translate-x-0.5" style={{ borderLeft: `1px solid ${ink}` }} aria-hidden>→</span>
            </a>
          )}
          {web && hostOf(web) && (
            <a href={preview ? undefined : (/^https?:/i.test(web) ? web : `https://${web}`)} target="_blank" rel="noopener noreferrer"
              onClick={(e) => { if (preview) { e.preventDefault(); return; } onWeb?.(); }}
              className="text-[12px] underline-offset-4 hover:underline self-start" style={{ color: mix(ink, 60) }} data-presentation-web>{hostOf(web)}</a>
          )}
        </div>
      </main>
      <footer className="w-full text-center py-6 text-[11px]" style={{ color: mix(ink, 40) }} data-presentation-made>
        {t.made}{' '}
        <a href={preview ? undefined : madeHref} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2"
          onClick={(e) => { if (preview) { e.preventDefault(); return; } onMade?.(); }}>Produlog</a>
      </footer>
      {view && <ImageViewer src={view} alt={title} paper={look.paper} ink={ink} label={t.close} onClose={() => setView('')} />}
    </div>
  );
}
