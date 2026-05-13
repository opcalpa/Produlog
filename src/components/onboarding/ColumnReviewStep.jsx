import { useState, useMemo } from 'react';
import { useT } from '../../i18n/useI18n';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS } from '../../utils/imageAnalyzer';

// Review step shown after CSV parse. User confirms the auto-detected
// column types before we commit them to the table store.
//
// Props:
//   headers:     the parsed header objects (name, id)
//   rows:        parsed rows (for preview values)
//   suggestions: parallel array of { type, imageRole?, categoryLevel?, confidence, reason }
//   onConfirm:   (finalHeaders) => void  — called with the user-approved headers
//   onCancel:    () => void              — back out of review

function sampleValue(rows, colIndex) {
  for (const row of rows) {
    const v = row?.cells?.[colIndex];
    if (v && String(v).trim()) return String(v).trim();
  }
  return '';
}

function ConfidenceBadge({ level }) {
  const styles = {
    high:   'bg-emerald-50 text-emerald-700',
    medium: 'bg-amber-50 text-amber-700',
    low:    'bg-gray-100 text-gray-500',
  };
  return (
    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${styles[level] || styles.low}`}>
      {level}
    </span>
  );
}

export default function ColumnReviewStep({ headers, rows, suggestions, onConfirm, onCancel }) {
  const t = useT();
  const [decisions, setDecisions] = useState(() => suggestions.map((s) => ({ ...s })));

  const counts = useMemo(() => {
    const out = { text: 0, 'image-library': 0, category: 0 };
    for (const d of decisions) out[d.type] = (out[d.type] || 0) + 1;
    return out;
  }, [decisions]);

  function setDecision(i, patch) {
    setDecisions((prev) => prev.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  }

  function handleConfirm() {
    const finalHeaders = headers.map((h, i) => {
      const d = decisions[i];
      const next = { id: h.id, name: h.name, type: d.type };
      if (d.type === 'image-library' && d.imageRole) next.imageRole = d.imageRole;
      if (d.type === 'category' && d.categoryLevel) next.categoryLevel = d.categoryLevel;
      if (d.type === 'price') next.currency = d.currency || 'kr';
      return next;
    });
    onConfirm(finalHeaders);
  }

  return (
    <div className="w-full max-w-3xl mx-auto animate-fade-in">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('reviewColumnsTitle')}</h2>
        <p className="text-gray-500 text-sm">{t('reviewColumnsDesc')}</p>
      </div>

      <div className="flex items-center gap-2 mb-4 text-xs text-gray-500">
        <span>{headers.length} {t('reviewColumnsTotal')}</span>
        <span className="text-gray-300">·</span>
        <span>{counts.text} text</span>
        <span className="text-gray-300">·</span>
        <span>{counts['image-library']} {t('reviewColumnsImages')}</span>
        <span className="text-gray-300">·</span>
        <span>{counts.category} {t('reviewColumnsCategories')}</span>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="max-h-[50vh] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500">
                <th className="px-4 py-2 font-semibold">{t('reviewColumnName')}</th>
                <th className="px-4 py-2 font-semibold">{t('reviewColumnSample')}</th>
                <th className="px-4 py-2 font-semibold">{t('reviewColumnType')}</th>
                <th className="px-4 py-2 font-semibold">{t('reviewColumnDetail')}</th>
              </tr>
            </thead>
            <tbody>
              {headers.map((h, i) => {
                const d = decisions[i];
                const sample = sampleValue(rows, i);
                return (
                  <tr key={h.id} className="border-t border-gray-100">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-gray-900 truncate max-w-[160px]">{h.name}</div>
                      <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                        <ConfidenceBadge level={d.confidence} />
                        <span className="truncate">{d.reason}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-gray-500 text-xs max-w-[180px] truncate" title={sample}>
                      {sample || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        value={d.type}
                        onChange={(e) => {
                          const type = e.target.value;
                          const patch = { type };
                          if (type === 'image-library' && !d.imageRole) patch.imageRole = 'main';
                          if (type === 'category' && !d.categoryLevel) patch.categoryLevel = 1;
                          if (type === 'price' && !d.currency) patch.currency = 'kr';
                          setDecision(i, patch);
                        }}
                        className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
                      >
                        <option value="text">{t('columnTypeText')}</option>
                        <option value="image-library">{t('columnTypeImage')}</option>
                        <option value="category">{t('columnTypeCategory')}</option>
                        <option value="price">{t('columnTypePrice')}</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5">
                      {d.type === 'image-library' && (
                        <select
                          value={d.imageRole || 'main'}
                          onChange={(e) => setDecision(i, { imageRole: e.target.value })}
                          className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
                        >
                          {IMAGE_ROLE_GROUPS.map((g) => (
                            <optgroup key={g.key} label={t(g.labelKey)}>
                              {g.roles.map((role) => (
                                <option key={role} value={role}>
                                  {t(IMAGE_ROLES[role].labelKey)}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      )}
                      {d.type === 'category' && (
                        <select
                          value={d.categoryLevel || 1}
                          onChange={(e) => setDecision(i, { categoryLevel: parseInt(e.target.value, 10) })}
                          className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
                        >
                          {[1, 2, 3, 4, 5].map((lvl) => (
                            <option key={lvl} value={lvl}>{t('reviewLevelPrefix')} {lvl}</option>
                          ))}
                        </select>
                      )}
                      {d.type === 'price' && (
                        <select
                          value={d.currency || 'kr'}
                          onChange={(e) => setDecision(i, { currency: e.target.value })}
                          className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
                        >
                          <option value="kr">kr (SEK/NOK/DKK)</option>
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                          <option value="GBP">GBP</option>
                          <option value="$">$</option>
                          <option value="€">€</option>
                          <option value="£">£</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between mt-6">
        <button
          onClick={onCancel}
          className="px-4 py-2 text-sm text-gray-500 hover:text-gray-900"
        >
          {t('cancel')}
        </button>
        <button
          onClick={handleConfirm}
          className="px-5 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-black transition-colors"
        >
          {t('reviewConfirm')}
        </button>
      </div>
    </div>
  );
}
