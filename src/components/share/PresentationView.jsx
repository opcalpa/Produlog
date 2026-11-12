// Kort custom-send-is-a-presentation-page (Calle 2026-11-12, Fable-dom): what the customer of the
// customer receives. A club's buyer opens it: the picture that was chosen, the sender's name, a
// short message and ONE thing to do (reply to the sender). Nothing to edit; the only way into
// Produlog is the quiet "Made with" line at the foot.
//
// The SAME component renders the live page (/share/<id>) and the preview in the studio's send
// dialog, so the sender sees exactly what the customer gets (not a picture of it).

const T = {
  sv: { to: 'Till {0}', reply: 'Svara {0}', subject: '{0} för {1}', subjectNoCustomer: '{0}', made: 'Gjord med' },
  en: { to: 'For {0}', reply: 'Reply to {0}', subject: '{0} for {1}', subjectNoCustomer: '{0}', made: 'Made with' },
};

/** The reply e-mail: to the sender, the subject already filled in. */
export function replyHref(p) {
  const t = T[p?.lang] || T.en;
  const email = String(p?.from?.email || '').trim();
  if (!email) return '';
  const product = p?.product || '';
  const subject = p?.customer ? t.subject.replace('{0}', product).replace('{1}', p.customer) : t.subjectNoCustomer.replace('{0}', product);
  return `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}`;
}

export default function PresentationView({ p, id = '', preview = false, onReply, onMade }) {
  const t = T[p?.lang] || T.en;
  const image = p?.images?.[0]?.src || '';
  const brand = String(p?.from?.brand || '').trim();
  const href = replyHref(p);
  const madeHref = `https://getprodulog.com/?ref=share${id ? `&sid=${encodeURIComponent(id)}` : ''}`;
  return (
    <div className={`${preview ? 'h-full' : 'min-h-screen'} w-full bg-[#0d0d0f] text-white flex flex-col items-center`} data-presentation>
      <header className="w-full max-w-[1100px] px-5 sm:px-8 pt-6 pb-4 flex items-center gap-3">
        {p?.from?.logo
          ? <img src={p.from.logo} alt={brand} className="h-7 w-auto max-w-[160px] object-contain" style={{ filter: p.from.logoOnDark ? 'none' : 'brightness(0) invert(1)' }} data-presentation-logo />
          : <span className="text-[13px] tracking-[0.18em] uppercase text-white/80" data-presentation-brand>{brand}</span>}
        {p?.customer && <span className="ml-auto text-[13px] text-white/60" data-presentation-to>{t.to.replace('{0}', p.customer)}</span>}
      </header>
      <main className="w-full max-w-[1100px] px-5 sm:px-8 flex-1 flex flex-col items-center">
        {image && (
          <img src={image} alt={p?.product || ''} className={`block w-auto h-auto max-w-full ${preview ? 'max-h-[56vh]' : 'max-h-[72vh] cursor-zoom-in'} rounded-md`} data-presentation-image
            // On the page: a click shows the picture full screen (a buyer with a tablet in a meeting).
            onClick={preview ? undefined : (e) => { const el = e.currentTarget; try { if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); } catch { /* not allowed */ } }} />
        )}
        <div className="w-full max-w-[640px] mt-6 sm:mt-8 text-center">
          {p?.product && <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight" data-presentation-product>{p.product}</h1>}
          {p?.message && <p className="mt-3 text-[15px] leading-relaxed text-white/75 whitespace-pre-line" data-presentation-message>{p.message}</p>}
          {href && (
            <a href={preview ? undefined : href} role={preview ? 'presentation' : undefined}
              onClick={(e) => { if (preview) { e.preventDefault(); return; } onReply?.(); }}
              className="inline-block mt-7 px-6 py-3 rounded-full bg-white text-[#0d0d0f] text-[14px] font-medium hover:bg-white/90 cursor-pointer" data-presentation-reply>
              {t.reply.replace('{0}', brand || p?.from?.email || '')}
            </a>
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
