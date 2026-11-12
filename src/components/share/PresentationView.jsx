// Kort custom-send-is-a-presentation-page (Calle 2026-11-12, Fable-dom): what the customer of the
// customer receives. A club's buyer opens it: the picture that was chosen, the sender's name, a
// short message and ONE thing to do (reply to the sender). Nothing to edit; the only way into
// Produlog is the quiet "Made with" line at the foot.
//
// Kort custom-share-page-sells (Calle 2026-11-12): one centred axis (the logo was left, "For" was
// right), the brand's heading font and dark primary colour, "To …" above the title, the brand's
// website under the reply. `title` is the custom product's own name (the original's colour words
// said "White/Navy" on a red shoe); `product` stays for old pages.
//
// The SAME component renders the live page (/share/<id>) and the preview in the studio's send
// dialog, so the sender sees exactly what the customer gets (not a picture of it).

import useGoogleFonts from '../../hooks/useGoogleFonts';
import { hostOf } from '../../lib/customizer/presentation';

const T = {
  sv: { to: 'Till {0}', reply: 'Svara {0}', subject: '{0} för {1}', subjectNoCustomer: '{0}', made: 'Gjord med' },
  en: { to: 'For {0}', reply: 'Reply to {0}', subject: '{0} for {1}', subjectNoCustomer: '{0}', made: 'Made with' },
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

export default function PresentationView({ p, id = '', preview = false, onReply, onMade, onEditTitle, onWeb }) {
  const t = T[p?.lang] || T.en;
  const image = p?.images?.[0]?.src || '';
  const brand = String(p?.from?.brand || '').trim();
  const href = replyHref(p);
  const title = p?.title || p?.product || '';
  const to = String(p?.to || p?.customer || '').trim();
  const web = String(p?.from?.web || '').trim();
  const font = p?.look?.font || '';
  useGoogleFonts(font ? [font] : []);
  const headFont = font ? { fontFamily: `'${font}', system-ui, sans-serif` } : undefined;
  const madeHref = `https://getprodulog.com/?ref=share${id ? `&sid=${encodeURIComponent(id)}` : ''}`;
  return (
    <div className={`${preview ? 'min-h-full' : 'min-h-screen'} w-full text-white flex flex-col items-center`} style={{ background: p?.look?.bg || '#0d0d0f' }} data-presentation>
      <header className="w-full px-5 sm:px-8 pt-7 pb-5 flex justify-center">
        {p?.from?.logo
          ? <img src={p.from.logo} alt={brand} className="h-7 w-auto max-w-[180px] object-contain" style={{ filter: p.from.logoOnDark ? 'none' : 'brightness(0) invert(1)' }} data-presentation-logo />
          : <span className="text-[14px] tracking-[0.18em] uppercase text-white/85" style={headFont} data-presentation-brand>{brand}</span>}
      </header>
      <main className="w-full max-w-[1100px] px-5 sm:px-8 flex-1 flex flex-col items-center">
        {image && (
          <img src={image} alt={title} className={`block w-auto h-auto max-w-full ${preview ? 'max-h-[52vh]' : 'max-h-[72vh] cursor-zoom-in'} rounded-md`} data-presentation-image
            // On the page: a click shows the picture full screen (a buyer with a tablet in a meeting).
            onClick={preview ? undefined : (e) => { const el = e.currentTarget; try { if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); } catch { /* not allowed */ } }} />
        )}
        <div className="w-full max-w-[640px] mt-7 sm:mt-9 text-center">
          {to && <p className="text-[11px] uppercase tracking-[0.16em] text-white/50 mb-2" data-presentation-to>{t.to.replace('{0}', to)}</p>}
          {title && (
            <h1 className={`text-[22px] sm:text-[28px] font-semibold tracking-tight ${preview && onEditTitle ? 'cursor-text' : ''}`} style={headFont}
              onDoubleClick={preview ? onEditTitle : undefined} data-presentation-product>{title}</h1>
          )}
          {p?.message && <p className="mt-3 text-[15px] leading-relaxed text-white/75 whitespace-pre-line" data-presentation-message>{p.message}</p>}
          {href && (
            <a href={preview ? undefined : href} role={preview ? 'presentation' : undefined}
              onClick={(e) => { if (preview) { e.preventDefault(); return; } onReply?.(); }}
              className="inline-block mt-7 px-6 py-3 rounded-full bg-white text-[#0d0d0f] text-[14px] font-medium hover:bg-white/90 cursor-pointer" data-presentation-reply>
              {t.reply.replace('{0}', brand || p?.from?.email || '')}
            </a>
          )}
          {web && hostOf(web) && (
            <p className="mt-4">
              <a href={preview ? undefined : (/^https?:/i.test(web) ? web : `https://${web}`)} target="_blank" rel="noopener noreferrer"
                onClick={(e) => { if (preview) { e.preventDefault(); return; } onWeb?.(); }}
                className="text-[12px] text-white/55 hover:text-white/80 underline-offset-4 hover:underline" data-presentation-web>{hostOf(web)}</a>
            </p>
          )}
        </div>
      </main>
      <footer className="w-full text-center py-6 text-[11px] text-white/35" data-presentation-made>
        {t.made}{' '}
        <a href={preview ? undefined : madeHref} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white/60"
          onClick={(e) => { if (preview) { e.preventDefault(); return; } onMade?.(); }}>Produlog</a>
      </footer>
    </div>
  );
}
