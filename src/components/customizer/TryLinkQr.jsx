import { useEffect, useState } from 'react';
import { qrDataUrl } from '../../lib/qr';
import { trackActivation, FUNNEL } from '../../lib/activation';

/**
 * Kort custom-try-link-qr: the try link as a QR code next to the link, so the
 * club manager at the fair takes it with their phone camera. A click shows it
 * full screen (Esc or a click closes). `compact`: only an icon that opens it full screen
 * (the share dialog: the fair is the exception, the office the everyday; Calle 2026-11-12).
 */
export default function TryLinkQr({ url, s, compact = false }) {
  const [src, setSrc] = useState('');
  const [big, setBig] = useState(false);
  useEffect(() => {
    let live = true;
    qrDataUrl(url).then((d) => { if (live) setSrc(d); }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  useEffect(() => {
    if (!big) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setBig(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [big]);
  if (!src) return null;
  const open = () => { setBig(true); trackActivation(FUNNEL.CUSTOM_TRY_LINK, { qr: true }); };
  return (
    <>
      {compact ? (
        <button type="button" onClick={open} className="p-1.5 rounded hover:bg-[var(--bg-2)] hover:text-[var(--fg)]" data-custom-try-qr title={s.tryLinkQrIcon} aria-label={s.tryLinkQrIcon}>
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="3" width="5" height="5" /><rect x="12" y="3" width="5" height="5" /><rect x="3" y="12" width="5" height="5" /><path d="M12 12h2v2M17 12v1M12 17h1M15 15h2v2" />
          </svg>
        </button>
      ) : (
        <button type="button" onClick={open} className="mt-2 flex items-center gap-3 text-left" data-custom-try-qr title={s.tryLinkQrBig}>
          <img src={src} alt={s.tryLinkQrAlt} className="w-28 h-28 bg-white rounded" />
          <span className="text-[11px] text-[var(--fg-2)] leading-snug">{s.tryLinkQrHint}<br /><span className="text-[var(--fg-3)]">{s.tryLinkQrBig}</span></span>
        </button>
      )}
      {big && (
        <div role="dialog" aria-label={s.tryLinkQrAlt} style={{ zIndex: 2147483600 }} className="fixed inset-0 bg-white flex flex-col items-center justify-center gap-4 p-6" onClick={() => setBig(false)} data-custom-try-qr-big>
          <img src={src} alt={s.tryLinkQrAlt} className="w-[min(80vw,80vh)] h-[min(80vw,80vh)]" />
          <p className="text-[15px] text-neutral-700">{s.tryLinkQrHint}</p>
          <p className="text-[12px] text-neutral-500">{s.tryLinkQrClose}</p>
        </div>
      )}
    </>
  );
}
