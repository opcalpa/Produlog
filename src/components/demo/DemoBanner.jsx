import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/useI18n';
import { BRAND_INDEX } from '../../data/demoSeeds';

export default function DemoBanner() {
  const t = useT();
  const navigate = useNavigate();

  let current = '';
  try { current = sessionStorage.getItem('produlog-demo-brand') || ''; } catch { /* ignore */ }

  // Switch demo brand: persist the pick and reload so DemoPage's bootstrap
  // re-hydrates the stores from the chosen seed (same path as the picker).
  function switchBrand(id) {
    if (!id || id === current) return;
    try { sessionStorage.setItem('produlog-demo-brand', id); } catch { /* ignore */ }
    window.location.reload();
  }

  return (
    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-2 flex items-center justify-between text-sm flex-shrink-0 z-50">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 bg-yellow-300 rounded-full animate-pulse flex-shrink-0" />
        <span className="font-medium">{t('demoMode')}</span>
        <span className="hidden md:inline text-blue-100 truncate">&mdash; {t('demoDescription')}</span>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        {BRAND_INDEX.length > 1 && (
          <label className="flex items-center gap-1.5">
            <span className="hidden sm:inline text-blue-100 text-xs">{t('demoBrandLabel')}</span>
            <select
              value={current}
              onChange={(e) => switchBrand(e.target.value)}
              aria-label={t('demoBrandLabel')}
              className="bg-white/15 text-white text-xs rounded-full px-2.5 py-1 border border-white/25 outline-none hover:bg-white/25 transition-colors cursor-pointer"
            >
              {!current && <option value="" disabled className="text-gray-900">…</option>}
              {BRAND_INDEX.map((b) => (
                <option key={b.id} value={b.id} className="text-gray-900">{b.label}</option>
              ))}
            </select>
          </label>
        )}
        <button
          onClick={() => navigate('/')}
          className="bg-white text-blue-700 px-4 py-1 rounded-full text-xs font-semibold hover:bg-blue-50 transition-colors"
        >
          {t('signUpToSave')}
        </button>
      </div>
    </div>
  );
}
