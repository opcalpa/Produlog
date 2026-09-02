import { useState, useRef, useEffect } from 'react';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { resizeImage } from '../../lib/resizeImage';
import { urlFromText } from '../../lib/classifyDrop';
import { useT } from '../../i18n/useI18n';

// Compact image picker for cover / special-page hero images. A single swatch
// button opens a menu: choose from the image library, upload from scratch, or
// remove. Shared by the left page panel and the right Inspector (CoverBody),
// so the affordance is identical wherever a cover image is set.
const MENU_W = 176; // matches w-44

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
export default function PageImagePicker({ value, onChange, onClear, testId, maxSize, onFetchFromSite }) {
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [fetchOpen, setFetchOpen] = useState(false);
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

  return (
    <span className="relative inline-flex items-center" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
        data-image-picker={testId || undefined}
        className="w-9 h-9 rounded-md border border-gray-200 overflow-hidden flex items-center justify-center bg-gray-50 hover:border-indigo-300 transition-colors"
        title={value ? t('pipChangeImage') : t('pipAddImage')}
      >
        {value ? (
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        )}
      </button>
      {menuOpen && (
        // 🔑 EN VIT POPOVER MÅSTE SÄGA SIN FÄRG SJÄLV.
        //
        // Mätt 2026-09-02 (Calle: "ser knappt texten"): raderna bär
        // `text-gray-700` men renderades i rgb(237,237,236) — nästan vitt på
        // vitt. `produlog-system.css:162` sätter
        // `.pl-root button:not([class*="pl-btn"]) { color: inherit }`, och den
        // selektorn har specificitet (0,2,1) mot Tailwind-klassens (0,1,0). En
        // ljus meny inne i den mörka editorn ärvde alltså `--fg`.
        //
        // Fixen använder samma arv som orsakade buggen: en explicit `color` här
        // flödar till både knappar och input (båda står i reset-raden). Att i
        // stället jaga specificitet per klass hade lagat en rad i taget —
        // AddImageDialogs `light`-flikar bär redan samma lärdom, det här är
        // andra gången samma regel biter.
        <div ref={menuRef} className="fixed z-[9999] bg-white border border-gray-200 rounded-lg shadow-xl py-1 w-44" style={{ top: menuPos.top, left: menuPos.left, color: '#1f2937' }}>
          <button onClick={() => { setLibraryOpen(true); setMenuOpen(false); }} data-image-picker-action="library" className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            {t('pipFromLibrary')}
          </button>
          <button onClick={() => { uploadFromScratch(); setMenuOpen(false); }} data-image-picker-action="upload" className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            {t('pipUpload')}
          </button>
          {value && (
            <button onClick={() => { onClear(); setMenuOpen(false); }} data-image-picker-action="remove" style={{ color: '#dc2626' }} className="w-full text-left px-3 py-1.5 text-xs hover:bg-red-50 flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
              {t('pipRemove')}
            </button>
          )}
          {onFetchFromSite && (
            <div className="border-t border-gray-100 mt-1 pt-1">
              {!fetchOpen ? (
                <button onClick={() => setFetchOpen(true)} data-image-picker-action="site" className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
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
                    className="w-full border border-gray-200 rounded px-2 py-1 text-xs text-gray-800 outline-none focus:border-gray-400"
                  />
                  <button
                    onClick={fetchFromSite}
                    disabled={!urlFromText(siteUrl) || busy}
                    data-image-picker-site-go
                    style={{ color: '#ffffff' }}
                    className="w-full mt-1.5 rounded px-2 py-1 text-xs bg-gray-900 disabled:opacity-40"
                  >
                    {busy ? t('pipFetching') : t('pipFetch')}
                  </button>
                  {error && <div style={{ color: '#b45309' }} className="mt-1.5 text-[11px] leading-snug">{error}</div>}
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
