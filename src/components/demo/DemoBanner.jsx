import { useEffect, useReducer, useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { BRAND_INDEX } from '../../data/demoSeeds';
import useGuestModal from '../../store/useGuestModal';
import IngestUndoBar from '../ingest/IngestUndoBar';
import { clearIngestSnapshot } from '../../lib/ingestSnapshot';
import { clearGuestClaim, hasClaimableGuestWork } from '../../lib/guestClaim';
import { trackActivation, FUNNEL } from '../../lib/activation';
import { listGuestBrands, activateGuestBrand, leaveGuestBrand, activeGuestBrand, guestBrandLabel, GUEST_BRANDS_EVENT } from '../../lib/guestBrands';
import { askConfirm } from '../../lib/ask';
import { stashDemoWorkBeforeSwitch, readDemoUndo, applyDemoUndo, clearDemoUndo, DEMO_WORK_SEED_KEY } from '../../lib/demoWork';

// Sentinelvärde, inte ett brand-id: väljaren är den enda menyn en gäst har, och
// "tillbaka till demot" hör hemma bredvid "byt demo" snarare än i en egen knapp
// som konkurrerar med registrera-CTA:n.
const RESTORE = '__restore__';

export default function DemoBanner() {
  const t = useT();

  // Raden efter ett byte av demovarumärke: syns sex sekunder, Ångra tar tillbaka
  // det förra varumärket med ändringarna. Ingen "Säker?"-ruta före bytet.
  const [undo, setUndo] = useState(() => readDemoUndo());
  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => { clearDemoUndo(); setUndo(null); }, 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  // Väljaren läser registret och pekaren direkt vid render. En inläsning som
  // skapar ett eget varumärke utan att ladda om sidan signalerar det här, så
  // väljaren visar butiken i stället för att stå kvar på demot.
  const [, rerender] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    window.addEventListener(GUEST_BRANDS_EVENT, rerender);
    return () => window.removeEventListener(GUEST_BRANDS_EVENT, rerender);
  }, []);

  let current = '';
  try { current = sessionStorage.getItem('produlog-demo-brand') || ''; } catch { /* ignore */ }

  // Gästens EGNA inlästa butiker står i samma meny som demo-varumärkena
  // (kortet `ingest-url-into-own-brand-not-over-demo`). Står gästen på ett eget
  // varumärke är DET det valda värdet — demot ligger kvar, ett klick bort.
  const ownBrands = listGuestBrands();
  const own = activeGuestBrand();
  const selected = own ? own.id : current;

  // 🔑 ÅTERSTÄLLNING VAR OMÖJLIG PÅ SAMMA VARUMÄRKE. Att välja det brand man
  // redan står på var en no-op (`id === current` → return), så en gäst vars
  // URL-inläsning blev dålig kunde bara komma tillbaka till Majas demodata genom
  // att byta till Nordbrenn och tillbaka — vilket ingen hittar. Mätt live i en
  // investerardemo 2026-08-26. Reseeden ligger nu som ett EGET val i samma meny,
  // med en bekräftelse eftersom den kastar det gästen läst in.
  async function switchBrand(id) {
    if (!id) return;
    if (id === selected) return;

    // Ett EGET varumärke: byt utrymme och ladda om. Stores hydrerar från sina
    // nycklar vid modulstart, så omladdningen ÄR bytet — samma väg som ett
    // demobyte redan använder, inte en ny mekanism.
    if (ownBrands.some((b) => b.id === id)) {
      if (activateGuestBrand(id)) window.location.reload();
      return;
    }
    if (id === RESTORE) {
      // Bekräftelsen FÖRST. Ett tidigt `leaveGuestBrand()` här hade kastat
      // gästen ur sin egen butik även när hon svarade Avbryt.
      if (!(await askConfirm({ title: t('demoRestoreConfirm'), confirmLabel: t('askRestoreDemo'), danger: true }))) return;
      trackActivation(FUNNEL.DEMO_RESTORE, { brand: current || null });
      // Reload ÄR reseeden: DemoPage:s bootstrap kör enterGuestMode, och utan
      // gäst-claimen tar den seed-vägen i stället för keepExistingWork-vägen.
      // Snapshotten städas med — det finns inget kvar att ångra tillbaka till.
      if (own) leaveGuestBrand();
      clearGuestClaim();
      clearIngestSnapshot();
      // Stämpeln bort, annars behåller omladdningen gästens arbete (demoWork.js).
      try { localStorage.removeItem(DEMO_WORK_SEED_KEY); } catch { /* ignore */ }
      clearDemoUndo();
      window.location.reload();
      return;
    }
    // Tillbaka till ett demo: lämna det egna utrymmet först, annars hade
    // demoseeden hydrerats IN i den inlästa butikens nycklar och skrivit över
    // den import gästen nyss gjorde.
    if (own) leaveGuestBrand();
    // Det gästen ändrat i förra demovarumärket läggs undan, så bytet går att
    // ångra i raden som visas efter omladdningen (kort demo-says-what-is-kept).
    else if (current) stashDemoWorkBeforeSwitch(current, BRAND_INDEX.find((b) => b.id === current)?.label || current);
    try { sessionStorage.setItem('produlog-demo-brand', id); } catch { /* ignore */ }
    window.location.reload();
  }

  function undoSwitch() {
    const back = applyDemoUndo();
    if (!back) { setUndo(null); return; }
    try { sessionStorage.setItem('produlog-demo-brand', back); } catch { /* ignore */ }
    window.location.reload();
  }

  // Direction B-chrome: konstant mörk list med lime-accent — bannern var
  // appens enda blå/gradient-yta och stack av mot svart/lime-paletten
  // (cowork R6 fynd 3b). Fasta färger (inte vars) så den läser lika i båda
  // färglägena; lime hårdkodas eftersom bakgrunden alltid är mörk här.
  const LIME = '#d4ed1f';
  return (
    <div className="flex items-center justify-between flex-shrink-0 z-50" style={{ background: '#111110', color: '#fafaf7', borderBottom: '1px solid #2a2a24', padding: '6px 14px', fontSize: 12 }}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 rounded-full animate-pulse flex-shrink-0" style={{ background: LIME }} />
        <span className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.08em', color: LIME, fontWeight: 600 }}>{t('demoMode')}</span>
        <span className="hidden md:inline truncate" style={{ color: '#8a8a80' }}>&mdash; {t('demoDescription')}</span>
      </div>
      {/* 🔑 VARUMÄRKESVÄLJAREN DÖLJS PÅ MOBIL. Mätt på iPhone-viewport
          2026-08-25: högergruppen är flex-shrink-0 och blev ~378 px bred på en
          390 px-skärm, så den sköts in ÖVER vänstergruppen — "DEMOLÄGE"
          ritades under dropdownen med 54 px överlapp, och listen svämmade 2 px
          utanför sidan. Det är det FÖRSTA en mobilgäst ser i demon.
          Byta demo-varumärke är en bekvämlighet; att listen ser trasig ut är
          ett förtroendetapp. Väljaren finns kvar från sm och uppåt. */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Ångra-vägen står FÖRE varumärkesväljaren: den är tidskritisk (något
            blev nyss fel) medan väljaren är en bekvämlighet. Döljs på mobil av
            samma skäl som väljaren — högergruppen är flex-shrink-0 och sköts in
            över "DEMOLÄGE" på 390 px. */}
        <span className="hidden sm:flex"><IngestUndoBar dark /></span>
        {undo && (
          <span className="hidden sm:flex items-center gap-2" role="status" data-demo-switch-undo>
            <span style={{ color: '#fafaf7' }}>{t('demoSwitchDropped', undo.label)}</span>
            <button onClick={undoSwitch} className="pl-mono pl-caps" style={{ background: 'transparent', color: LIME, border: '1px solid #3a3a33', padding: '3px 8px', fontSize: 10, cursor: 'pointer' }}>{t('demoSwitchUndo')}</button>
          </span>
        )}
        {(BRAND_INDEX.length > 1 || ownBrands.length > 0) && (
          <label className="hidden sm:flex items-center gap-1.5">
            <span className="hidden sm:inline pl-mono pl-caps" style={{ fontSize: 9, color: '#8a8a80' }}>{t('demoBrandLabel')}</span>
            <select
              value={selected}
              onChange={(e) => switchBrand(e.target.value)}
              aria-label={t('demoBrandLabel')}
              className="pl-mono outline-none cursor-pointer"
              style={{ background: 'transparent', color: '#fafaf7', fontSize: 11, padding: '3px 8px', border: '1px solid #3a3a33' }}
            >
              {!selected && <option value="" disabled className="text-gray-900">…</option>}
              {/* Gästens EGNA butiker först: står de sist läses de som en
                  eftertanke, och det är det enda varumärket som är HENNES. */}
              {ownBrands.length > 0 && (
                <optgroup label={t('demoOwnStoreGroup')} className="text-gray-900">
                  {ownBrands.map((b) => (
                    <option key={b.id} value={b.id} className="text-gray-900">{guestBrandLabel(b, t('demoOwnStore'))}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label={t('demoSampleGroup')} className="text-gray-900">
                {BRAND_INDEX.map((b) => (
                  <option key={b.id} value={b.id} className="text-gray-900">{b.label}</option>
                ))}
              </optgroup>
              {current && <option value={RESTORE} className="text-gray-900">{t('demoRestoreOption')}</option>}
            </select>
          </label>
        )}
        {/* 🔑 COWORK-FYND (blocker, 2026-08-25): knappen navigerade till "/" —
            marknadsstartsidan. Gästen som just byggt en katalog och klickade
            "registrera dig för att spara" LANDADE PÅ LANDNINGSSIDAN, katalogen
            borta, ingen modal. Det är motsatsen till vad knappen lovar.
            Registreringsmodalen (GuestSignupModal) monteras i DemoPage, så
            den finns under oss — öppna den, med katalogen kvar i bakgrunden. */}
        {/* 🔑 KNAPPEN SÄGER VAD SOM STÅR PÅ SPEL (Calle 2026-09-04: "borde
            finnas tydlig Spara knapp på demo när något kört sin").
            "Registrera dig för att spara" är rätt när besökaren bläddrar i
            Majas linne — men fel i det ögonblick hon just byggt en katalog av
            SIN egen butik. Då heter handlingen "Spara min katalog", för det är
            hennes arbete, inte vårt exempel. `hasClaimableGuestWork()` kräver
            både en färsk markör OCH rader på disk, så etiketten kan aldrig lova
            något som inte finns. */}
        <button
          onClick={() => useGuestModal.getState().show({ reason: 'save' })}
          className="pl-mono pl-caps"
          data-demo-save
          style={{ background: LIME, color: '#111110', padding: '5px 12px', fontSize: 10, fontWeight: 700, border: 0, cursor: 'pointer', letterSpacing: '0.06em' }}
        >
          {hasClaimableGuestWork() ? t('saveMyCatalog') : t('signUpToSave')}
        </button>
      </div>
    </div>
  );
}
