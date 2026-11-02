import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { readOneImage } from '../../lib/imageUpload';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { resizeImage } from '../../lib/resizeImage';
import { urlFromText } from '../../lib/classifyDrop';
import { useT } from '../../i18n/useI18n';

const PAGE_IMAGE_MAX_EDGE = 2400;

// Compact image picker for cover / special-page hero images. A single swatch
// button opens a menu: choose from the image library, upload from scratch, or
// remove. Shared by the left page panel and the right Inspector (CoverBody),
// so the affordance is identical wherever a cover image is set.
// Bredden rymmer den LÄNGSTA raden utan radbrytning. Mätt 2026-09-03: vid 176
// px bröt "Klistra in en bildadress…" över två rader, vilket får en meny med
// fyra jämnbreda val att se ostädad ut. Svenskan är längre än engelskan här,
// så måttet tas efter den.
//
// 🔑 OMMÄTT 2026-09-04 när raderna blev mono (se ROW nedan): mono är bredare per
// tecken än appens sans, och den nya sidmarginalen äter 8 px till. Måttet är
// taget i DOM:en på de riktiga strängarna, aldrig uträknat ur teckenantal
// ([reference_measure_dont_derive]). JetBrains Mono 11 px + 0.01em:
// "Klistra in en bildadress…" och "Hämta från min webbplats…" = 168 px text
// → 221 px rad med padding (16+16), ikon (13) och gap (8). 240 ger 19 px luft
// och håller kvar när en översättning växer några tecken.
const MENU_W = 240;

// Raderna talar app-chromets typsnitt, inte brödtextens. Calle 2026-09-04:
// menyn stod i sans mitt bland `pl-mono`-etiketter (LOGO · Lägg till en logotyp)
// och läste som en främmande popover. Mindre grad + större sidmarginal ger
// texten luft ut mot kanten — samma rytm som inspektorns egna rader.
// EN konstant, inte fyra kopior: raderna får aldrig drifta isär (det var precis
// vad kortet `image-picker-one-shell` städade bort).
//
// 🔑 TYPSNITT OCH MARGINAL MÅSTE SÄTTAS INLINE — KLASSERNA LJUGER HÄR.
// `produlog-system.css:162-163` sätter `font: inherit` och `padding: 0` på
// `.pl-root button:not([class*="pl-btn"])`, specificitet (0,2,1). Både `px-4`
// och `pl-mono` är (0,1,0) och FÖRLORAR. MÄTT i DOM:en 2026-09-04: med
// `className="… pl-mono px-4 py-2"` gav computed style `padding-left: 0px` och
// `font-family: Inter Tight` — alltså hade menyn aldrig haft någon sidmarginal
// alls, inte ens den `px-3` som stått i koden sedan den skrevs. Det var därför
// texten låg emot kanten; graden var bara halva historien.
// Samma fälla som färgbuggen några rader ned i den här filen, tredje gången i
// samma komponent: [reference_disconnected_control] — en kontroll som finns men
// inte når fram. Inline vinner över allt och kan inte förlora igen.
const ROW = 'pl-picker-row w-full text-left flex items-center gap-2';
const TYPE = {
  fontFamily: 'var(--mono)',
  fontFeatureSettings: "'ss02', 'cv03'",
  fontSize: 11,
  letterSpacing: '0.01em',
};
const ROW_FS = { ...TYPE, padding: '8px 16px' };
// Fälten (klistra in adress · hämta från sajten) står redan i en `px-4`-låda —
// en DIV, som reset-regeln inte rör. De behöver bara sin egen tajta insida, och
// samma inline-typografi: `input`/`button` träffas båda av `font: inherit`.
const FIELD = { ...TYPE, padding: '5px 8px' };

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

  // 🔑 KLÄM I HÖJDLED OCKSÅ — kommentaren ovan sa "clamp to the viewport" men
  // koden klämde bara i sidled. Det gick obemärkt så länge raderna var 17 px
  // höga; med luftigare rader (33 px) och ett öppet adressfält blev menyn 182 px
  // och sköt ut under fönsterkanten. Loggrutan sitter LÅNGT NED i inspektorn, så
  // det är precis där det händer: e2e föll på "element is outside of the
  // viewport" när HÄMTA-knappen skulle klickas (2026-09-04) — en knapp
  // användaren inte heller hade kunnat nå.
  //
  // Höjden går inte att veta i `openMenu` (menyn är inte renderad än) och den
  // ÄNDRAS medan menyn är öppen: adressfältet, hämtfältet och felraden växer
  // den. Därför mäts den efter varje sådan förändring, i en layout-effekt så
  // flytten sker före målning och aldrig syns som ett hopp.
  useLayoutEffect(() => {
    if (!menuOpen) return;
    const menu = menuRef.current;
    const btn = btnRef.current;
    if (!menu || !btn) return;
    const h = menu.getBoundingClientRect().height;
    const b = btn.getBoundingClientRect();
    const below = b.bottom + 4;
    let top = below;
    if (below + h > window.innerHeight - 8) {
      // Vänd uppåt när det finns plats ovanför knappen — det är den lugna
      // rörelsen. Ryms den inte där heller, lägg den mot underkanten.
      const above = b.top - h - 4;
      top = above >= 8 ? above : Math.max(8, window.innerHeight - h - 8);
    }
    setMenuPos((p) => (Math.abs(p.top - top) > 0.5 ? { ...p, top } : p));
  }, [menuOpen, urlOpen, fetchOpen, error, busy]);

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
      // Utan prop: 2400 px (en helsidesbild i PDF:en tappar inte skärpa),
      // men aldrig en rå kamerafil i dokumentet, och över 25 MB nekas med en notis.
      if (maxSize) { onChange(await resizeImage(file, maxSize)); return; }
      const src = await readOneImage(file, PAGE_IMAGE_MAX_EDGE);
      if (src) onChange(src);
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
          <button onClick={() => { setLibraryOpen(true); setMenuOpen(false); }} data-image-picker-action="library" className={ROW} style={ROW_FS}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            {t('pipFromLibrary')}
          </button>
          <button onClick={() => { uploadFromScratch(); setMenuOpen(false); }} data-image-picker-action="upload" className={ROW} style={ROW_FS}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            {t('pipUpload')}
          </button>
          {!urlOpen ? (
            <button onClick={() => { setUrlOpen(true); setError(''); }} data-image-picker-action="url" className={ROW} style={ROW_FS}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
              {t('pipPasteUrl')}
            </button>
          ) : (
            <div className="px-4 py-2">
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
                className="w-full outline-none"
                style={{ ...FIELD, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
              />
              <button
                onClick={submitPastedUrl}
                disabled={!pastedUrl.trim()}
                data-image-picker-url-go
                style={{ ...FIELD, background: 'var(--accent)', color: 'var(--bg)' }}
                className="w-full mt-1.5 disabled:opacity-40"
              >
                {t('pipSet')}
              </button>
            </div>
          )}
          {value && (
            <button onClick={() => { onClear(); setMenuOpen(false); }} data-image-picker-action="remove" style={{ ...ROW_FS, color: 'var(--danger, #f87171)' }} className={ROW}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
              {t('pipRemove')}
            </button>
          )}
          {onFetchFromSite && (
            <div className="mt-1 pt-1" style={{ borderTop: '1px solid var(--rule)' }}>
              {!fetchOpen ? (
                <button onClick={() => setFetchOpen(true)} data-image-picker-action="site" className={ROW} style={ROW_FS}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20a15.3 15.3 0 0 1 0-20" /></svg>
                  {t('pipFromSite')}
                </button>
              ) : (
                <div className="px-4 py-2">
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
                    className="w-full outline-none"
                    style={{ ...FIELD, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
                  />
                  <button
                    onClick={fetchFromSite}
                    disabled={!urlFromText(siteUrl) || busy}
                    data-image-picker-site-go
                    style={{ ...FIELD, background: 'var(--accent)', color: 'var(--bg)' }}
                    className="w-full mt-1.5 disabled:opacity-40"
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
