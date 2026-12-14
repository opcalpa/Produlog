import { useState, useEffect } from 'react';
import { useT } from '../../i18n/useI18n';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';

const DISMISS_KEY = 'produlog-catalog-click-to-edit-seen';

// Small one-time tooltip that teaches users about direct-manipulation
// editing in the catalog preview. Shown the first time the user opens
// a catalog with data pages; dismissed forever after first interaction.
// Ett tips åt gången (Calle 2026-12-14, fyra rutor samtidigt vid första
// besöket): föräldern får veta när det syns och tystar sina egna tips så
// länge, och tipset går undan av sig självt när hon gjort det det säger.
export default function ClickToEditNudge({ onVisibleChange }) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const picked = useCatalogSelectionStore((s) => s.selected.length > 0);

  useEffect(() => { onVisibleChange?.(visible); }, [visible, onVisibleChange]);
  useEffect(() => { if (visible && picked) dismiss(); }, [visible, picked]);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY)) return;
    } catch {
      return;
    }
    const timer = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] pointer-events-auto animate-fade-in"
    >
      <div className="flex items-center gap-3 bg-gray-900 text-white rounded-full shadow-xl pl-4 pr-2 py-2 border border-white/10">
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/10 text-white/80 shrink-0">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 11.5l3 3L22 4.5" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        </span>
        <span className="text-[12.5px] font-medium leading-tight">{t('catalogClickTipBody')}</span>
        <button
          onClick={dismiss}
          className="ml-1 w-7 h-7 rounded-full hover:bg-white/10 inline-flex items-center justify-center text-white/60 hover:text-white transition-colors"
          title={t('gotIt')}
          aria-label={t('gotIt')}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
