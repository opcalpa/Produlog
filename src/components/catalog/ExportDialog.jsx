import { useEffect } from 'react';
import SharePanel from './SharePanel';
import { useT } from '../../i18n/useI18n';

export default function ExportDialog({ onPrint, onClose }) {
  const t = useT();

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{t('export')}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <div className="p-6 space-y-4">
          <button
            onClick={() => { onPrint?.(); onClose(); }}
            className="w-full bg-gray-900 text-white text-[13px] px-4 py-3 rounded-xl hover:bg-gray-800 flex items-center justify-center gap-2 font-medium tracking-wide transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            {t('printOrSavePdf') || 'Print / Save as PDF'}
          </button>

          <div className="text-xs text-gray-500">
            <p className="font-medium mb-1">{t('exportTipsTitle') || 'Tips for best results:'}</p>
            <ul className="space-y-1 text-gray-400">
              <li>• {t('exportTipMargins') || 'Set margins to "None" in print dialog'}</li>
              <li>• {t('exportTipBgGraphics') || 'Enable "Background graphics"'}</li>
              <li>• {t('exportTipSaveAsPdf') || 'Choose "Save as PDF" as destination'}</li>
            </ul>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <SharePanel />
          </div>
        </div>
      </div>
    </div>
  );
}
