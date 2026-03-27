import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/useI18n';

export default function DemoBanner() {
  const t = useT();
  const navigate = useNavigate();

  return (
    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-2 flex items-center justify-between text-sm flex-shrink-0 z-50">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 bg-yellow-300 rounded-full animate-pulse" />
        <span className="font-medium">{t('demoMode')}</span>
        <span className="hidden sm:inline text-blue-100">&mdash; {t('demoDescription')}</span>
      </div>
      <button
        onClick={() => navigate('/')}
        className="bg-white text-blue-700 px-4 py-1 rounded-full text-xs font-semibold hover:bg-blue-50 transition-colors"
      >
        {t('signUpToSave')}
      </button>
    </div>
  );
}
