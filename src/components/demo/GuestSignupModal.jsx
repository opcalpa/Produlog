import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useGuestModal from '../../store/useGuestModal';
import { useT } from '../../i18n/useI18n';
import { trackActivation, FUNNEL } from '../../lib/activation';
import { hasClaimableGuestWork, claimGuardsActiveSpace } from '../../lib/guestClaim';

// The contextual signup gate. `usePersist` (and guest-gated UI actions like
// table edits) call useGuestModal.show({ reason }) — this renders the modal.
// Without this mounted, the gate fires silently and the user sees nothing,
// which is exactly the "I edit but can't save" confusion in demo mode.
const TITLE_KEY = {
  save: 'guestGateTitleSave',
  createShare: 'guestGateTitleCreateShare',
  upload: 'guestGateTitleUpload',
  // Butiksimportens gästkvot är slut: hon klistrade in en butiksadress, inte
  // en bild. Rubriken "ladda upp bilder" svarade på en fråga hon inte ställt
  // (mätt i prod 2026-09-04, kort guest-quota-modal-says-upload).
  importQuota: 'guestGateTitleImportQuota',
  // Stilmatchningen är en egen anledning: modalen ska upprepa det löftet
  // knappen gav, inte "spara dina ändringar" (som gästen inte bad om).
  styleMatch: 'guestGateTitleStyleMatch',
};

export default function GuestSignupModal() {
  const t = useT();
  const navigate = useNavigate();
  const open = useGuestModal((s) => s.open);
  const reason = useGuestModal((s) => s.reason);
  const payload = useGuestModal((s) => s.payload);
  const dismiss = useGuestModal((s) => s.dismiss);

  // Walking away from the gate is the funnel's biggest unmeasured moment —
  // count it wherever it happens (Escape, backdrop, "not now").
  const close = useCallback(() => {
    trackActivation(FUNNEL.GUEST_GATE, { reason: reason || 'save', action: 'dismiss' });
    dismiss();
  }, [reason, dismiss]);

  useEffect(() => {
    if (!open) return;
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;

  // Read at render time: the guest may have imported since the modal last showed.
  //
  // 🔑 `hasClaimableGuestWork`, INTE `readGuestClaim` (2026-09-04).
  // Markören säger bara att en import HÄNT och hur färsk den är — inte att
  // raderna fortfarande finns. Löftet "dina importerade produkter, färger och
  // logotyp följer med" visades därför även när det inte fanns något kvar att
  // bära över. Att lova och sedan inte hålla är sämre än att tiga: samma regel
  // som `reference_harvest_needs_three_steps` baksida — finns inget, sägs inget.
  const claim = hasClaimableGuestWork();
  // Vilket utrymme står gästen i? Mätt i prod 2026-11-04: en ändring i ett
  // demovarumärke försvinner vid omladdning (demot seedas om), medan den egna
  // butiken ligger kvar 30 dagar. En text för båda lovade fel i demot.
  const ownSpace = claimGuardsActiveSpace();

  const title = t(TITLE_KEY[reason] || 'guestGateTitleSave');

  function goSignup() {
    trackActivation(FUNNEL.GUEST_GATE, { reason: reason || 'save', action: 'signup' });
    dismiss();
    // `?signup=1`: landningssidan öppnar registreringsformuläret direkt. Utan
    // den landade gästen på säljsidan och fick börja leta — i exakt det
    // ögonblick hon sagt ja.
    navigate('/?signup=1');
  }

  // z 240: above every dialog that can open it (the studio's share dialog is 210, ux-rond 2026-11-12b).
  return (
    <div
      className="fixed inset-0 z-[240] flex items-center justify-center p-6"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      role="dialog" data-guest-gate={reason || 'save'}
      onClick={close}
    >
      <div
        className="pl-panel-dark w-full"
        style={{
          maxWidth: 420, background: 'var(--bg-2)', color: 'var(--fg)',
          border: '1px solid var(--rule)', borderRadius: 4, overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* accent rail */}
        <div style={{ height: 4, background: 'var(--accent)' }} />
        <div style={{ padding: '26px 26px 24px' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', letterSpacing: '0.12em', marginBottom: 12 }}>
            § {t('demoMode')}
          </div>
          <h2 className="pl-display" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15, margin: '0 0 10px' }}>
            {title}
          </h2>
          <p style={{ fontSize: 13, fontWeight: 300, lineHeight: 1.55, color: 'var(--fg-2)', margin: '0 0 12px' }}>
            {/* Serverns egen text vinner när den finns (förbrukad kvot läser
                annorlunda än "konto krävs"), samma regel som i feed-rutan. */}
            {payload?.message || t(ownSpace ? 'guestGateBodyOwn' : 'guestGateBody')}
          </p>
          {/* Only shown when there IS something to carry over — a promise we
              can keep, never a generic reassurance (guest-claim-on-signup). */}
          {claim && (
            <p className="pl-mono" style={{ fontSize: 11, lineHeight: 1.5, color: 'var(--accent)', margin: '0 0 22px' }}>
              {t('guestGateCarryOver')}
            </p>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={goSignup}
              className="pl-mono pl-caps"
              style={{
                flex: 1, padding: '11px 14px', fontSize: 11, letterSpacing: '0.08em', cursor: 'pointer',
                background: 'var(--accent)', color: '#0a0a0a', border: 'none', borderRadius: 3, fontWeight: 600,
              }}
            >
              {t('guestGateCta')} →
            </button>
            <button
              onClick={close}
              className="pl-mono pl-caps"
              style={{
                padding: '11px 14px', fontSize: 11, letterSpacing: '0.08em', cursor: 'pointer',
                background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule)', borderRadius: 3,
              }}
            >
              {t('guestGateDismiss')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
