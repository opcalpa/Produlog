import { useState } from 'react';
import { IMAGE_ROLE_GROUPS, IMAGE_ROLES } from '../../utils/imageAnalyzer';
import { useT } from '../../i18n/useI18n';

export default function ImageLibraryGuide() {
  const [open, setOpen] = useState(false);
  const t = useT();

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="w-6 h-6 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-blue-500 hover:border-blue-300 transition-colors"
        title={t('guideTitle')}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-2 z-50 bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 w-[520px] p-5">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-[13px] font-semibold text-gray-900">{t('guideTitle')}</h3>
              <button onClick={() => setOpen(false)} className="text-gray-300 hover:text-gray-500 -mt-1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>

            <p className="text-xs text-gray-500 mb-3" dangerouslySetInnerHTML={{ __html: t('guideIntro') }} />

            {IMAGE_ROLE_GROUPS.filter((g) => g.key !== 'other').map((group) => (
              <div key={group.key} className="mb-3">
                <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold mb-1">{t(group.labelKey)}</div>
                <div className="grid grid-cols-2 gap-2">
                  {group.roles.map((r) => {
                    const info = IMAGE_ROLES[r];
                    if (!info) return null;
                    return (
                      <div key={r} className="bg-gray-50 rounded-lg p-2">
                        <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium inline-block mb-0.5 ${info.color}`}>{t(info.labelKey)}</span>
                        <p className="text-2xs text-gray-400 leading-relaxed">{t(info.descKey)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="text-2xs text-gray-400 flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-gray-100">
              <span>{t('guideTipRightClick')}</span>
              <span>{t('guideTipFilename')}</span>
              <span>{t('guideTipDefaults')}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
