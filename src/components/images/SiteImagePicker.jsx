import { useState, useEffect, useMemo } from 'react';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { trackActivation } from '../../lib/activation';
import { useT } from '../../i18n/useI18n';

/**
 * "Bilder från din sajt" — kortet `mood-image-chooser`.
 *
 * Calle, efter att skörden gick live: "ifall den hittar lite andra random icke
 * produktbilder … ska vi … ha en liten 'Pick mood images' popupruta där man får
 * kryssa i passande?"
 *
 * 🔑 ALLA ÄR FÖRVALDA, hon bockar AV. Mätt på goatlane.com 2026-09-03: av de 8
 * kandidater prod faktiskt returnerade var 7 unika och INGEN tokig — en modell
 * utomhus, tre lookbook-bilder, två golfbilder, en man med skorna på
 * klubbordet. Alla är bilder handlaren själv valt att möta besökare med. Att
 * tvinga sju ikryssningar för det vanliga fallet vore att beskatta rätt svar.
 *
 * 🔑 OCH DEN ÄR INGEN GRIND. Rutan öppnas ur en tyst rad i bildpanelen EFTER
 * att katalogen finns, aldrig mellan "klistra in adress" och "se din katalog"
 * (WOW-grinden: skär i synlighet och ordning, aldrig i existens). Auto-valet av
 * omslagsbild står kvar precis som förut — det här är en ångerbar andra chans.
 *
 * SKALET: samma struktur som LibraryPickerModal (överlägg, huvud, rullande
 * kropp, fot) men med app-chromets tokens. En ljus modal i det mörka chromet
 * har redan kostat oss två gånger (`image-picker-one-shell`).
 */
// Id:t i förmågeregistret (src/lib/capabilities.js). Samma sträng i båda
// ändarna, så mätningen går att koppla ihop med tips-kortet som öppnade rutan.
const CAP = 'site-images';

export default function SiteImagePicker({ onClose }) {
  const t = useT();
  const candidates = useUiPrefsStore((s) => s.siteImageCandidates);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const importSiteImages = useImageStore((s) => s.importSiteImages);

  const images = useMemo(() => candidates?.images || [], [candidates]);
  const host = candidates?.host || '';
  // Förvalda: hela listan. `Set` av src, inte index — listan är stabil här men
  // ett index-urval hade tystnat fel om den någonsin sorterades om.
  const [picked, setPicked] = useState(() => new Set(images.map((i) => i.src)));
  const [broken, setBroken] = useState(() => new Set());

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 🔑 ETT event-NAMN per familj, varianter i properties (PLG-grinden, regel 4).
  // Nya råa strängar som 'site_images_opened' är exakt det registret finns för
  // att slippa — `plg_card` är familjen, `capability` säger vilken förmåga.
  useEffect(() => {
    trackActivation('plg_card', { capability: CAP, action: 'shown', offered: images.length, host });
  }, [images.length, host]);

  if (!images.length) return null;

  function toggle(src) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(src)) next.delete(src); else next.add(src);
      return next;
    });
  }

  function handleAdd() {
    const chosen = images.filter((i) => picked.has(i.src) && !broken.has(i.src));
    const created = importSiteImages(chosen, { folderName: t('siteImagesFolder') });
    trackActivation('plg_card', {
      capability: CAP, action: 'tried', picked: chosen.length, offered: images.length, created,
    });
    // Frågan är besvarad — raden i bildpanelen har gjort sitt och tystnar.
    setPref('siteImageCandidates', null);
    onClose();
  }

  function handleSkip() {
    trackActivation('plg_card', { capability: CAP, action: 'dismissed', offered: images.length });
    setPref('siteImageCandidates', null);
    onClose();
  }

  const count = images.filter((i) => picked.has(i.src) && !broken.has(i.src)).length;

  return (
    <div
      data-site-image-picker
      className="fixed inset-0 z-[55] flex items-center justify-center p-8"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
        style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-4"
          style={{ padding: '16px 20px', borderBottom: '1px solid var(--rule)' }}
        >
          <div>
            {/* Rubriken säger VAD det är, inte vad vi vill att hon gör: antalet
                och sajten. Utan värdnamnet är det en ruta med främmande bilder. */}
            <h2 className="pl-mono pl-caps" style={{ fontSize: 11, letterSpacing: '0.18em', color: 'var(--fg)' }}>
              {t('siteImagesTitle').replace('{n}', String(images.length)).replace('{host}', host || t('siteImagesYourSite'))}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 6, lineHeight: 1.5 }}>
              {t('siteImagesHint')}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ color: 'var(--fg-3)', flexShrink: 0 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto" style={{ padding: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
            {images.map((img) => {
              const on = picked.has(img.src) && !broken.has(img.src);
              const dead = broken.has(img.src);
              return (
                <button
                  key={img.src}
                  type="button"
                  data-site-image={img.src}
                  data-picked={on ? 'true' : 'false'}
                  onClick={() => !dead && toggle(img.src)}
                  style={{
                    position: 'relative',
                    aspectRatio: '3 / 2',
                    background: 'var(--bg-3)',
                    border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
                    outline: on ? '1px solid var(--accent)' : 'none',
                    cursor: dead ? 'default' : 'pointer',
                    overflow: 'hidden',
                    opacity: dead ? 0.35 : 1,
                  }}
                >
                  <img
                    src={img.src}
                    alt={img.alt || ''}
                    loading="lazy"
                    onError={() => setBroken((prev) => new Set(prev).add(img.src))}
                    style={{
                      width: '100%', height: '100%', objectFit: 'cover',
                      opacity: on ? 1 : 0.4,
                      filter: on ? 'none' : 'grayscale(1)',
                    }}
                  />
                  {/* Krysset i hörnet är TILLSTÅNDET, inte en andra knapp: hela
                      rutan är klickytan, så greppet är stort. */}
                  <span
                    aria-hidden
                    style={{
                      position: 'absolute', top: 6, right: 6, width: 18, height: 18,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: on ? 'var(--accent)' : 'rgba(0,0,0,0.45)',
                      border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
                      color: on ? 'var(--bg)' : 'transparent',
                    }}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="flex items-center justify-between gap-3"
          style={{ padding: '12px 20px', borderTop: '1px solid var(--rule)' }}
        >
          {/* Vägen ut är lika lätt som vägen in — annars är rutan en tullstation. */}
          <button
            onClick={handleSkip}
            data-site-images-skip
            className="pl-mono pl-caps"
            style={{ fontSize: 9, letterSpacing: '0.18em', color: 'var(--fg-3)', padding: '6px 4px' }}
          >
            {t('siteImagesSkip')}
          </button>
          <button
            onClick={handleAdd}
            disabled={count === 0}
            data-site-images-add
            className="pl-mono pl-caps"
            style={{
              fontSize: 9, letterSpacing: '0.18em', padding: '7px 14px',
              background: count === 0 ? 'var(--bg-3)' : 'var(--accent)',
              color: count === 0 ? 'var(--fg-4)' : 'var(--bg)',
              border: '1px solid ' + (count === 0 ? 'var(--rule-2)' : 'var(--accent)'),
              cursor: count === 0 ? 'default' : 'pointer',
            }}
          >
            {t('siteImagesAdd').replace('{n}', String(count))}
          </button>
        </div>
      </div>
    </div>
  );
}
