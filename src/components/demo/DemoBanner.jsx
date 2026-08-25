import { useT } from '../../i18n/useI18n';
import { BRAND_INDEX } from '../../data/demoSeeds';
import useGuestModal from '../../store/useGuestModal';

export default function DemoBanner() {
  const t = useT();

  let current = '';
  try { current = sessionStorage.getItem('produlog-demo-brand') || ''; } catch { /* ignore */ }

  // Switch demo brand: persist the pick and reload so DemoPage's bootstrap
  // re-hydrates the stores from the chosen seed (same path as the picker).
  function switchBrand(id) {
    if (!id || id === current) return;
    try { sessionStorage.setItem('produlog-demo-brand', id); } catch { /* ignore */ }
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
        {BRAND_INDEX.length > 1 && (
          <label className="hidden sm:flex items-center gap-1.5">
            <span className="hidden sm:inline pl-mono pl-caps" style={{ fontSize: 9, color: '#8a8a80' }}>{t('demoBrandLabel')}</span>
            <select
              value={current}
              onChange={(e) => switchBrand(e.target.value)}
              aria-label={t('demoBrandLabel')}
              className="pl-mono outline-none cursor-pointer"
              style={{ background: 'transparent', color: '#fafaf7', fontSize: 11, padding: '3px 8px', border: '1px solid #3a3a33' }}
            >
              {!current && <option value="" disabled className="text-gray-900">…</option>}
              {BRAND_INDEX.map((b) => (
                <option key={b.id} value={b.id} className="text-gray-900">{b.label}</option>
              ))}
            </select>
          </label>
        )}
        {/* 🔑 COWORK-FYND (blocker, 2026-08-25): knappen navigerade till "/" —
            marknadsstartsidan. Gästen som just byggt en katalog och klickade
            "registrera dig för att spara" LANDADE PÅ LANDNINGSSIDAN, katalogen
            borta, ingen modal. Det är motsatsen till vad knappen lovar.
            Registreringsmodalen (GuestSignupModal) monteras i DemoPage, så
            den finns under oss — öppna den, med katalogen kvar i bakgrunden. */}
        <button
          onClick={() => useGuestModal.getState().show({ reason: 'save' })}
          className="pl-mono pl-caps"
          style={{ background: LIME, color: '#111110', padding: '5px 12px', fontSize: 10, fontWeight: 700, border: 0, cursor: 'pointer', letterSpacing: '0.06em' }}
        >
          {t('signUpToSave')}
        </button>
      </div>
    </div>
  );
}
