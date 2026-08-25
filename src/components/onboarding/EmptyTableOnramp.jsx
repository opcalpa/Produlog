import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useSyncStore from '../../store/useSyncStore';
import { useT } from '../../i18n/useI18n';

// empty-table-onramp — when the data table is genuinely empty (0 rows), re-offer
// the quick-start doors inline, for ANY user (not just first-run). A table with
// nothing in it is exactly the moment someone needs a way in; an onramp is
// trivial to dismiss, so the upside (help) beats the downside.
//
// State-DERIVED, not the one-time `produlog-onboarding-done` flag: a returning
// user who clears their table gets the doors back. Guardrail: additive, writes
// only via existing public actions (CSV import dialog / navigation) — the manual
// mode is untouched. It complements SampleStarterCard (which owns the richer
// "start from an example" door on pristine accounts) rather than duplicating it:
// a fresh account boots holding sample rows (length > 0) so this stays hidden
// there and only appears once the table is truly emptied.
//
// GOTCHA (why the `synced` gate): before cloud sync resolves, a synced-but-not-
// yet-hydrated table reads as 0 rows for a beat. Waiting for useSyncStore.synced
// stops the onramp from flashing during load.
export default function EmptyTableOnramp({ onImportCsv, onImportUrl }) {
  const t = useT();
  const navigate = useNavigate();
  const rows = useTableStore((s) => s.rows);
  const synced = useSyncStore((s) => s.synced);
  const brandName = useProfileStore((s) => s.brandName);
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  const [dismissed, setDismissed] = useState(false);

  if (isGuest || !synced || dismissed || rows.length !== 0) return null;

  const title = brandName ? t('emptyOnrampTitleBrand', brandName) : t('emptyOnrampTitle');

  const doorBtn = (primary) => ({
    height: 34,
    padding: '0 16px',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    background: primary ? 'var(--accent, #b6ff3a)' : 'var(--bg-3, #1c1c20)',
    color: primary ? 'var(--accent-fg, #0b0b0c)' : 'var(--fg, #eaeaef)',
    border: primary ? 'none' : '1px solid var(--rule-2, #2a2a2e)',
  });

  return (
    <div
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
        onClick={() => setDismissed(true)}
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
      <div style={{ padding: '16px 18px 14px' }}>
        <div className="pl-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--fg)' }}>
          {title}
        </div>
        <div style={{ fontSize: 13, color: 'var(--fg-2)', marginTop: 5, lineHeight: 1.55, maxWidth: 560 }}>
          {t('emptyOnrampBody')}
        </div>

        {/* Butiks-adressen är PRIMÄR dörren. Den kräver ingen fil, ingen
            export och ingen Excel-vana — och den tar med bilderna, vilket en
            CSV nästan aldrig gör. CSV blir sekundär för den som redan har en. */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <button onClick={() => onImportUrl?.()} style={doorBtn(true)}>
            {t('emptyOnrampImportUrl')} →
          </button>
          <button onClick={() => onImportCsv?.()} style={doorBtn(false)}>
            {t('emptyOnrampImport')}
          </button>
          <button onClick={() => navigate('/images')} style={doorBtn(false)}>
            {t('emptyOnrampImages')}
          </button>
        </div>
      </div>
    </div>
  );
}
