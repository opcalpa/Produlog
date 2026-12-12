import { useState } from 'react';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useSyncStore from '../../store/useSyncStore';
import { urlFromText } from '../../lib/classifyDrop';
import { emptyOnrampVisible } from '../../lib/firstViewRules';
import { useT } from '../../i18n/useI18n';
import { SELECT_ALL_ON_FOCUS } from '../../lib/selectOnFocus';

// empty-table-onramp — the FIRST screen of an empty brand, and the surface the
// `paste-shop-url` capability (capabilities.js, slot EMPTY_TABLE) actually
// lands on. When the data table is genuinely empty (0 rows), offer the way in.
//
// 🔑 EN DÖRR, INTE TOLV (wow-empty-state-single-door, 2026-09-02).
//
// Mätt på ett nytt varumärke: den här vyn bar 12 konkurrerande handlingar, och
// kalkylark-importen syntes på TRE ställen samtidigt. Fyra system staplades i
// TablePage (denna · SampleStarterCard · ActivationChecklist · TryThisCard),
// var och en med en individuellt KORREKT visningsvakt — ingen granskade summan.
// Två röster motsade dessutom varandra: "Everything here is optional" ovanför
// "0 of 3 done — Do it ×3".
//
// Linsen som gäller: en yta som syns före första WOW:et måste förtjäna sin
// plats; djup är inte plotter, men djup som trängs med första intrycket är det.
// Den skär i SYNLIGHET och ORDNING, aldrig i existens — alla dörrar som fanns
// finns kvar, tre av dem som textlänkar. (Skyddsräcke 1: manuella läget intakt.)
//
// Butiks-adressen är den enda handling som levererar hela WOW:et på under en
// minut — sedan 2026-09-01 med omslag, kapitel, logga och namn (afterImport.js).
// Därför är den ett INLINE FÄLT, inte en knapp som öppnar en dialog: samma gest
// som /demo-väljaren och landningssidan redan leder med.
//
// State-DERIVED, not the one-time `produlog-onboarding-done` flag: a returning
// user who clears their table gets the door back.
//
// GOTCHA (why the `synced` gate): before cloud sync resolves, a synced-but-not-
// yet-hydrated table reads as 0 rows for a beat. Waiting for useSyncStore.synced
// stops the onramp from flashing during load.

/**
 * Onrampens synlighetsregel som HOOK. Den styr mer än sig själv — TablePage
 * måste veta om onrampen äger tomvyn för att kunna tysta syskonen
 * (SampleStarterCard) och tabellens eget tomläge — så `dismissed` bor hos
 * anroparen. Själva predikatet bor i `lib/firstViewRules` (rent, unit-testat,
 * tillsammans med lucklistans regel: WOW-grinden granskar SUMMAN, och då ska
 * summans regler gå att läsa på ett ställe).
 */
export function useEmptyOnrampVisible(dismissed = false) {
  const rows = useTableStore((s) => s.rows);
  const synced = useSyncStore((s) => s.synced);
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  return emptyOnrampVisible({ isGuest, synced, dismissed, rowCount: rows.length });
}

export default function EmptyTableOnramp({
  visible,
  onDismiss,
  onImportUrl,
  onImportCsv,
  onStartSample,
  onAddByHand,
}) {
  const t = useT();
  const brandName = useProfileStore((s) => s.brandName);
  const [url, setUrl] = useState('');

  if (!visible) return null;

  const parsed = urlFromText(url);
  const go = () => { if (parsed) onImportUrl?.(parsed); };

  const title = brandName ? t('emptyOnrampTitleBrand', brandName) : t('emptyOnrampTitle');

  // De tre alternativen är TEXT, inte knappar. Det är hela poängen: de finns
  // kvar för den som söker dem, utan att konkurrera med den handling som
  // faktiskt ger ett resultat att bli imponerad av.
  const link = {
    background: 'none',
    border: 0,
    padding: 0,
    font: 'inherit',
    fontSize: 12,
    color: 'var(--fg-3, #8a8a92)',
    textDecoration: 'underline',
    textUnderlineOffset: 3,
    cursor: 'pointer',
  };

  return (
    <div
      data-empty-onramp
      style={{
        position: 'relative',
        margin: '16px 16px 8px',
        border: '1px solid var(--rule-2, #2a2a2e)',
        borderRadius: 12,
        background: 'var(--bg-2, #141416)',
        overflow: 'hidden',
      }}
    >
      <button
        onClick={() => onDismiss?.()}
        aria-label={t('emptyOnrampDismiss')}
        title={t('emptyOnrampDismiss')}
        style={{
          position: 'absolute', top: 10, right: 12, width: 24, height: 24,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: 'var(--fg-3, #8a8a92)', fontSize: 16, lineHeight: 1,
        }}
      >
        ×
      </button>
      <div style={{ padding: '20px 18px 18px' }}>
        <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>
          {title}
        </div>
        <div style={{ fontSize: 13, color: 'var(--fg-2)', marginTop: 6, lineHeight: 1.55, maxWidth: 560 }}>
          {t('emptyOnrampBody')}
        </div>

        <label
          htmlFor="empty-onramp-url"
          className="pl-mono pl-caps"
          style={{ display: 'block', fontSize: 10, color: 'var(--fg-3)', margin: '18px 0 8px' }}
        >
          {t('emptyOnrampFieldLabel')}
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxWidth: 560 }}>
          <input
            {...SELECT_ALL_ON_FOCUS}
            id="empty-onramp-url"
            data-empty-onramp-url
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
            placeholder={t('obStorePlaceholder')}
            // Samma mobilregler som onboardingens och /demo-väljarens fält:
            // URL-tangentbord utan att versalisera eller rättstava en domän.
            // INTE type="url" — det kräver ett schema, och vi ber om "tekla.com".
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="pl-mono"
            style={{
              flex: '1 1 240px', minWidth: 0, height: 42, padding: '0 13px', fontSize: 13,
              background: 'var(--bg-3, #1c1c20)', border: '1px solid var(--rule-2, #2a2a2e)',
              color: 'var(--fg)', borderRadius: 8, outline: 'none',
            }}
          />
          <button
            onClick={go}
            disabled={!parsed}
            data-empty-onramp-go
            style={{
              height: 42, padding: '0 18px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: 0,
              cursor: parsed ? 'pointer' : 'default', opacity: parsed ? 1 : 0.45,
              background: 'var(--accent, #b6ff3a)', color: 'var(--accent-fg, #0b0b0c)',
            }}
          >
            {t('emptyOnrampGo')} →
          </button>
        </div>

        <div style={{ marginTop: 14, fontSize: 12, color: 'var(--fg-3, #8a8a92)', lineHeight: 1.7 }}>
          {t('emptyOnrampAltLead')}{' '}
          <button type="button" data-empty-onramp-alt="csv" onClick={() => onImportCsv?.()} style={link}>
            {t('emptyOnrampAltCsv')}
          </button>
          {' · '}
          <button type="button" data-empty-onramp-alt="sample" onClick={() => onStartSample?.()} style={link}>
            {t('emptyOnrampAltSample')}
          </button>
          {' · '}
          <button type="button" data-empty-onramp-alt="manual" onClick={() => onAddByHand?.()} style={link}>
            {t('emptyOnrampAltManual')}
          </button>
        </div>
      </div>
    </div>
  );
}
