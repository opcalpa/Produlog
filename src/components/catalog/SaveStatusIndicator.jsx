/* App-bar save-status badge — Direction B.
   Reuses the existing .pl-dot indicator (acid base / good / warn / bad).
   Hidden for guests (nothing persists) and before the first write, so it
   never claims "Saved" when no save has happened. The blinking base dot is
   kept only for the active "saving" state; settled states are static. */

import useSaveStatus from '../../hooks/useSaveStatus';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { useT } from '../../i18n/useI18n';

// '' = base .pl-dot (acid, blinking). Settled states pick a static color.
const DOT_VARIANT = { saving: '', saved: 'good', error: 'bad', offline: 'warn' };

export default function SaveStatusIndicator() {
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  const { state, lastSavedAt } = useSaveStatus();
  const t = useT();

  if (isGuest || state === 'idle') return null;

  const label = {
    saving: t('saveSaving'),
    saved: t('saveSaved'),
    error: t('saveError'),
    offline: t('saveOffline'),
  }[state];

  const dotClass = `pl-dot${DOT_VARIANT[state] ? ' ' + DOT_VARIANT[state] : ''}`;
  const title = lastSavedAt
    ? t('saveLastSaved', new Date(lastSavedAt).toLocaleTimeString())
    : '';

  return (
    <span
      className="pl-mono pl-caps pl-tt"
      data-tt={title || undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 9,
        color: state === 'error' ? 'var(--bad)' : 'var(--fg-3)',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        marginRight: 4,
      }}
    >
      <span
        className={dotClass}
        style={state === 'saving' ? undefined : { animation: 'none' }}
      />
      {label}
    </span>
  );
}
