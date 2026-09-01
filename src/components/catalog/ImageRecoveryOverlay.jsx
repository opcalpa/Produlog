import useImageFailures, { failureCount, isSystemic, SYSTEMIC } from '../../store/useImageFailures';
import { useT } from '../../i18n/useI18n';

// "Försök igen" — vägen tillbaka när bilderna inte gick att ladda.
//
// Calles idé (2026-09-01), ordagrant: "ifall ett stort problem från min egna
// rapporterade upplevelse var att jag bara missade något så enkelt som en sid
// refresh, så kanske vi ska bygga in en sådan knapp som visas i mitten på
// sidan, klassisk refresh ikon som svagt blurrar resten av bakgrunden".
//
// Byggd, med EN skärpning: den visas bara när felet är SYSTEMISKT (≥3 bilder,
// se useImageFailures). Skälet är mätt, inte principiellt — en handlares feed
// innehåller nästan alltid någon enstaka död bild-URL, och en helskärmsruta för
// EN trasig bild hade varit precis den sortens larm som lär användaren att
// stänga rutor utan att läsa dem. Calles eget fall var alla bilderna på en
// gång; det är det fallet den här rutan är till för.
//
// Den täcker canvasen men blockerar inte arbetet: Esc och × stänger, och den
// kommer inte tillbaka förrän NYA fel inträffar. En ruta man inte kan bli av
// med är värre än tystnaden den ersatte.
export default function ImageRecoveryOverlay({ dismissed, onDismiss }) {
  const t = useT();
  const failed = useImageFailures((s) => s.failed);
  const retry = useImageFailures((s) => s.retry);
  const state = { failed };
  const n = failureCount(state);

  if (dismissed || !isSystemic(state)) return null;

  return (
    <div
      role="status"
      onKeyDown={(e) => { if (e.key === 'Escape') onDismiss?.(); }}
      style={{
        position: 'absolute', inset: 0, zIndex: 40,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        // Svag oskärpa — sidan ska synas igenom, för det är den som är beviset
        // på att bara BILDERNA fattas. En ogenomskinlig ruta hade dolt det.
        backdropFilter: 'blur(3px)',
        background: 'rgba(255,255,255,0.45)',
      }}
    >
      <div
        style={{
          background: 'var(--bg)', border: '1px solid var(--rule-2)',
          boxShadow: '0 30px 70px rgba(0,0,0,0.25)',
          padding: '28px 30px', maxWidth: 340, textAlign: 'center', position: 'relative',
        }}
      >
        <button
          type="button" onClick={onDismiss} aria-label={t('imgFailDismiss')}
          className="pl-mono"
          style={{
            position: 'absolute', top: 8, right: 10, fontSize: 14, lineHeight: 1,
            background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--fg-4)',
          }}
        >×</button>

        <button
          type="button" onClick={retry}
          aria-label={t('imgFailRetry')}
          style={{
            width: 56, height: 56, borderRadius: '50%', cursor: 'pointer',
            border: '1px solid var(--rule-2)', background: 'var(--bg-3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
          }}
        >
          {/* Klassisk refresh-ikon, som Calle bad om. */}
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
        </button>

        {/* Säger vad som HÄNDE, inte vad som försöktes — kvitto-regeln i
            plg-skillen. "Bilderna kunde inte hämtas" är sant och tar bort
            misstanken att katalogen saknar dem. */}
        <div style={{ fontSize: 14, color: 'var(--fg)', lineHeight: 1.5, marginBottom: 6 }}>
          {t('imgFailTitle', n)}
        </div>
        <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', lineHeight: 1.6 }}>
          {t('imgFailBody')}
        </div>

        <button
          type="button" onClick={retry} className="pl-mono pl-caps"
          style={{
            marginTop: 16, width: '100%', padding: '9px 0', fontSize: 10, cursor: 'pointer',
            background: 'var(--accent)', color: 'var(--bg)', border: '1px solid var(--accent)',
          }}
        >
          {t('imgFailRetry')}
        </button>
      </div>
    </div>
  );
}

export { SYSTEMIC };
