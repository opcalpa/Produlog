import { useState, useRef, useEffect } from 'react';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { resizeImage } from '../../lib/resizeImage';
import { urlFromText } from '../../lib/classifyDrop';
import { useT } from '../../i18n/useI18n';

// Compact image picker for cover / special-page hero images. A single swatch
// button opens a menu: choose from the image library, upload from scratch, or
// remove. Shared by the left page panel and the right Inspector (CoverBody),
// so the affordance is identical wherever a cover image is set.
// Bredden rymmer den LÄNGSTA raden utan radbrytning. Mätt 2026-09-03: vid 176
// px bröt "Klistra in en bildadress…" över två rader, vilket får en meny med
// fyra jämnbreda val att se ostädad ut. Svenskan är längre än engelskan här,
// så måttet tas efter den.
const MENU_W = 216;

// `testId` finns för att fästena i e2e ska vara data-attribut, aldrig
// etiketttext (smoke blev röd 2026-08-27 på just det). Rutan används på flera
// ställen i samma panel — fotot och loggan — så den behöver kunna skiljas åt.
// `onFetchFromSite` = en FJÄRDE dörr: klistra in en adress, få bilden ur den.
// Prop:en finns för att rutan inte ska veta något om loggor — den som skickar
// in den bestämmer vad "hämta från sajten" betyder. Loggrutan skickar den;
// fotorutan gör det inte, för att crawla en sajt efter en omslagsBILD är inte
// samma sak och ska inte smyga in.
// Kontraktet: async (url) => { src } | { error }. Rutan äger fältet, väntan och
// felraden; anroparen äger hämtningen och skrivningen (onChange).
export default function PageImagePicker({
  value, onChange, onClear, testId, maxSize, onFetchFromSite,
  // 'swatch' (36 px ruta, canvas och inspektorns rader) | 'panel' (stor 3:2
  // förhandsvisning, panelernas egna bildsektioner).
  //
  // 🔑 EN KOMPONENT, TVÅ PRESENTATIONER — aldrig två skal (kortet
  // `image-picker-one-shell`). CategoryRowInspector hade en EGEN kopia av
  // uppladdning + adressfält och saknade biblioteket, medan den här menyn
  // saknade adressfältet. Samma handling erbjöd alltså olika saker beroende
  // på var användaren stod, och den drift är där paritetsbuggar föds.
  variant = 'swatch',
  emptyLabel = '',
}) {
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [fetchOpen, setFetchOpen] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [pastedUrl, setPastedUrl] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  // Position the menu with `fixed` so it escapes the Inspector's overflow:auto
  // clip + stacking context (same approach as FontPicker). Right-align its edge
  // to the trigger button; clamp to the viewport.
  function openMenu() {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const left = Math.max(8, Math.min(r.right - MENU_W, window.innerWidth - MENU_W - 8));
      setMenuPos({ top: r.bottom + 4, left });
    }
    setMenuOpen(true);
  }

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onDown(e) {
      if (ref.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  // Stäng ned hämtningsläget när menyn stängs, annars öppnas den nästa gång
  // mitt i ett halvskrivet fält med ett gammalt felmeddelande under.
  useEffect(() => {
    if (menuOpen) return;
    setFetchOpen(false);
    setUrlOpen(false);
    setPastedUrl('');
    setSiteUrl('');
    setError('');
  }, [menuOpen]);

  async function fetchFromSite() {
    const full = urlFromText(siteUrl);
    if (!full || busy) return;
    setBusy(true);
    setError('');
    const out = await onFetchFromSite(full);
    setBusy(false);
    if (out?.src) { onChange(out.src); setMenuOpen(false); return; }
    // NO_LOGO är ett svar, inte ett haveri: sajten kan bära sitt namn som text.
    setError(out?.error === 'NO_LOGO' ? t('pipNoLogoFound') : t('pipFetchFailed'));
  }

  // KLISTRA IN EN BILDADRESS — den fjärde gesten.
  //
  // Fanns bara i CategoryRowInspectors egna block ("Paste image URL") medan
  // menyn här bara hade bibliotek/uppladdning. Två ytor som erbjöd OLIKA
  // saker för samma handling är precis den drift kortet
  // `image-picker-one-shell` handlar om: användaren kunde inte lära sig
  // "lägg till en bild" en gång, för svaret berodde på var hon stod.
  // Skiljer sig från `onFetchFromSite`: här ÄR adressen bilden, där ska en
  // sajt läsas av efter sin logga.
  function submitPastedUrl() {
    const v = String(pastedUrl || '').trim();
    if (!/^https?:\/\/|^data:image\//i.test(v)) { setError(t('pipUrlInvalid')); return; }
    onChange(v);
    setMenuOpen(false);
  }

  function uploadFromScratch() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      // `maxSize` satt = skala ned före lagring. Loggan behöver det: den bor i
      // PROFILEN, som persisteras och moln-synkas, så en 4 MB PNG rakt in som
      // data-URL äter av lagringskvoten vid varje sparning. Utan prop läses
      // filen som förut (omslagsbilden ska inte tappa upplösning i smyg).
      if (maxSize) { onChange(await resizeImage(file, maxSize)); return; }
      const reader = new FileReader();
      reader.onload = () => onChange(reader.result);
      reader.readAsDataURL(file);
    };
    input.click();
  }

  const isPanel = variant === 'panel';
  return (
    <span className={isPanel ? 'relative block' : 'relative inline-flex items-center'} ref={ref}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
        data-image-picker={testId || undefined}
        data-image-picker-variant={variant}
        className={isPanel
          ? 'block w-full overflow-hidden relative transition-colors'
          : 'w-9 h-9 overflow-hidden flex items-center justify-center transition-colors'}
        style={isPanel
          ? { aspectRatio: '3 / 2', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', cursor: 'pointer' }
          : { background: 'var(--bg-3)', border: '1px solid var(--rule-2)' }}
        title={value ? t('pipChangeImage') : t('pipAddImage')}
      >
        {value ? (
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : isPanel ? (
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', gap: 6 }}>
            {emptyLabel
              ? <span style={{ fontFamily: 'Fraunces, serif', fontSize: 46, fontStyle: 'italic', color: 'var(--fg-4)', opacity: 0.6, lineHeight: 1 }}>{emptyLabel}</span>
              : null}
            <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>+ {t('pipAddImage')}</span>
          </span>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="1.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        )}
      </button>
      {menuOpen && (
        // 🔑 SKALET FÖLJER APPEN — INTE TVÄRTOM (kortet `image-picker-one-shell`).
        //
        // Den här menyn var en VIT Tailwind-popover mitt i den mörka editorn.
        // Två gånger producerade det samma bugg: raderna bar `text-gray-700`
        // men renderades nästan vitt på vitt, för `produlog-system.css:162`
        // sätter `.pl-root button:not([class*="pl-btn"]) { color: inherit }`
        // med specificitet (0,2,1) mot Tailwind-klassens (0,1,0). Först här,
        // sedan i AddImageDialogs ljusa flikar — samma regel, två platser.
        //
        // Fixen var att sätta en explicit ljus färg, alltså att kämpa emot
        // arvet. Nu bär menyn app-chromets egna tokens i stället, och ärver
        // rätt värde från början. Calle 2026-09-03: "så att stilen blir mer
        // app enhetlig och designad". Inkonsekvensen var inte bara ful — den
        // hade redan kostat två buggar.
        <div
          ref={menuRef}
          className="fixed z-[9999] py-1"
          style={{
            top: menuPos.top, left: menuPos.left, width: MENU_W,
            background: 'var(--bg-2)', border: '1px solid var(--rule-2)',
            boxShadow: '0 24px 48px rgba(0,0,0,0.45)',
            // Explicit färg, av exakt samma skäl som den vita versionen
            // behövde det: `.pl-root button:not([class*="pl-btn"])` sätter
            // `color: inherit` med högre specificitet än en Tailwind-klass.
            // Nu ÄRVER menyn rätt värde i stället för att kämpa emot det.
            color: 'var(--fg)',
          }}
        >
          <button onClick={() => { setLibraryOpen(true); setMenuOpen(false); }} data-image-picker-action="library" className="pl-picker-row w-full text-left px-3 py-1.5 text-xs flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            {t('pipFromLibrary')}
          </button>
          <button onClick={() => { uploadFromScratch(); setMenuOpen(false); }} data-image-picker-action="upload" className="pl-picker-row w-full text-left px-3 py-1.5 text-xs flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            {t('pipUpload')}
          </button>
          {!urlOpen ? (
            <button onClick={() => { setUrlOpen(true); setError(''); }} data-image-picker-action="url" className="pl-picker-row w-full text-left px-3 py-1.5 text-xs flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
              {t('pipPasteUrl')}
            </button>
          ) : (
            <div className="px-3 py-2">
              <input
                autoFocus
                value={pastedUrl}
                onChange={(e) => { setPastedUrl(e.target.value); if (error) setError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') submitPastedUrl(); if (e.key === 'Escape') setUrlOpen(false); }}
                placeholder={t('pipPasteUrlPlaceholder')}
                data-image-picker-url
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="w-full px-2 py-1 text-xs outline-none"
                style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
              />
              <button
                onClick={submitPastedUrl}
                disabled={!pastedUrl.trim()}
                data-image-picker-url-go
                style={{ background: 'var(--accent)', color: 'var(--bg)' }}
                className="w-full mt-1.5 px-2 py-1 text-xs disabled:opacity-40"
              >
                {t('pipSet')}
              </button>
            </div>
          )}
          {value && (
            <button onClick={() => { onClear(); setMenuOpen(false); }} data-image-picker-action="remove" style={{ color: 'var(--danger, #f87171)' }} className="pl-picker-row w-full text-left px-3 py-1.5 text-xs flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
              {t('pipRemove')}
            </button>
          )}
          {onFetchFromSite && (
            <div className="mt-1 pt-1" style={{ borderTop: '1px solid var(--rule)' }}>
              {!fetchOpen ? (
                <button onClick={() => setFetchOpen(true)} data-image-picker-action="site" className="pl-picker-row w-full text-left px-3 py-1.5 text-xs flex items-center gap-2">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20a15.3 15.3 0 0 1 0-20" /></svg>
                  {t('pipFromSite')}
                </button>
              ) : (
                <div className="px-3 py-2">
                  <input
                    autoFocus
                    value={siteUrl}
                    onChange={(e) => { setSiteUrl(e.target.value); if (error) setError(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') fetchFromSite(); if (e.key === 'Escape') setFetchOpen(false); }}
                    placeholder="yourbrand.com"
                    data-image-picker-site-url
                    inputMode="url"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full px-2 py-1 text-xs outline-none"
                    style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
                  />
                  <button
                    onClick={fetchFromSite}
                    disabled={!urlFromText(siteUrl) || busy}
                    data-image-picker-site-go
                    style={{ background: 'var(--accent)', color: 'var(--bg)' }}
                    className="w-full mt-1.5 px-2 py-1 text-xs disabled:opacity-40"
                  >
                    {busy ? t('pipFetching') : t('pipFetch')}
                  </button>
                  {error && <div style={{ color: 'var(--warn, #f59e0b)' }} className="mt-1.5 text-[11px] leading-snug">{error}</div>}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {libraryOpen && (
        <LibraryPickerModal
          onSelect={(img) => { if (img?.src) onChange(img.src); setLibraryOpen(false); }}
          onClose={() => setLibraryOpen(false)}
        />
      )}
    </span>
  );
}
