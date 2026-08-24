import { useState, useEffect } from 'react';
import { analyzeImageBatch } from '../../utils/aiImageAnalyzer';
import { useT } from '../../i18n/useI18n';
import RoleSelect from './RoleSelect';
import { shouldAutoTag } from '../../lib/autoTagged';

function ConfidenceDot({ value, fallback, label }) {
  // En filnamnsgissning har ingen AI-konfidens att visa. Att rita en grön
  // prick på 60% var det som fick heuristiken att se ut som ett omdöme.
  if (fallback) {
    return <span className="text-xs text-gray-400" title={label}>—</span>;
  }
  const color = value >= 0.8 ? 'bg-emerald-500' : value >= 0.5 ? 'bg-amber-400' : 'bg-red-400';
  const pct = Math.round((value || 0) * 100);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${color}`} />
      <span className="text-xs text-gray-500">{pct}%</span>
    </span>
  );
}

export default function AiAnalysisDialog({ images, context, folderName, onApply, onClose, skipAi = false }) {
  const t = useT();
  const [phase, setPhase] = useState(skipAi ? 'loading' : 'analyzing');
  const [progress, setProgress] = useState({ done: 0, total: images.length });
  const [results, setResults] = useState([]);

  // Build product options for SKU dropdown
  const productOptions = context.products || [];
  const categoryOptions = context.categories || [];

  useEffect(() => {
    let cancelled = false;

    async function run() {
      // Build image data — handle both File objects and pre-loaded base64
      const imageData = [];
      for (const item of images) {
        if (item.base64) {
          imageData.push({ base64: item.base64, fileName: item.fileName || item.name, imageId: item.imageId, folderId: item.folderId });
        } else {
          const base64 = await readFileAsBase64(item);
          imageData.push({ base64, fileName: item.name, file: item });
        }
      }

      if (cancelled) return;

      if (skipAi) {
        // Manual mode — show review with empty/default values
        setResults(imageData.map((r) => ({
          fileName: r.fileName,
          base64: r.base64,
          file: r.file,
          imageId: r.imageId || null,
          folderId: r.folderId || null,
          imageRole: '',
          productSku: '',
          productName: '',
          productCategory: '',
          description: '',
          confidence: 0,
          error: null,
        })));
        setPhase('review');
        return;
      }

      const analyzed = await analyzeImageBatch(
        imageData,
        { products: productOptions, categories: categoryOptions, folderName },
        (done, total) => {
          if (!cancelled) setProgress({ done, total });
        }
      );

      if (cancelled) return;

      setResults(analyzed.map((r) => ({
        fileName: r.fileName,
        base64: r.base64,
        file: r.file,
        imageId: r.imageId || null,
        folderId: r.folderId || null,
        imageRole: r.analysis?.imageRole || '',
        productSku: r.analysis?.productSku || '',
        productName: r.analysis?.productName || '',
        productCategory: r.analysis?.productCategory || '',
        description: r.analysis?.description || '',
        confidence: r.analysis?.confidence || 0,
        error: r.error || null,
        // Bär fram att raden kom från filnamnet och inte från AI:n. Fanns i
        // datan hela tiden (_fallback) men lästes av ingen — därför såg
        // filnamnsgissningar ut som AI-analys, med trovärdig konfidens.
        fallback: !!r.analysis?._fallback,
        fallbackReason: r.analysis?._fallbackReason || null,
      })));
      setPhase('review');
    }

    run();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Hur många rader kom från filnamnet, och varför? Skälet styr texten:
  // utloggad och takgräns är åtgärdbara för användaren, "otillgänglig" är det
  // inte — men alla tre måste sägas, annars ljuger vyn.
  const fallbackRows = results.filter((r) => r.fallback);
  const fallbackReason = fallbackRows[0]?.fallbackReason || null;
  const fallbackNotice = !fallbackRows.length ? null : t(
    fallbackReason === 'signed-out' ? 'aiFellBackSignedOut'
      : fallbackReason === 'limit' ? 'aiFellBackLimit'
        : 'aiFellBackUnavailable',
  ).replace('{n}', String(fallbackRows.length)).replace('{total}', String(results.length));

  function updateResult(index, field, value) {
    setResults((prev) => prev.map((r, i) => i === index ? { ...r, [field]: value } : r));
  }

  function handleApply() {
    onApply(results.map((r) => {
      // Only flag as auto-tagged when the AI actually produced an
      // actionable tag with adequate confidence. A low-confidence /
      // empty result must NOT wear the badge, or it lands in the wrong
      // catalog filter bucket while looking trustworthy.
      // Regeln bor i lib/autoTagged.js så den går att testa — den har haft två
      // separata buggar och rör vilken hink bilden hamnar i vid filtrering.
      const autoTagged = shouldAutoTag(r);
      return {
        name: r.fileName,
        src: r.base64,
        imageId: r.imageId || null, // for updating existing images
        folderId: r.folderId || null,
        description: r.description || '',
        tags: {
          roles: r.imageRole ? [r.imageRole] : [],
          skus: r.productSku ? [r.productSku] : [],
          categories: r.productCategory ? [r.productCategory] : [],
          tags: [],
          autoTagged,
        },
      };
    }));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[85vh] flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-violet-500 to-gray-800 flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.58-3.25 3.93" />
                <path d="M8.24 4.47A4 4 0 0 1 12 2" />
                <circle cx="12" cy="12" r="3" />
                <path d="M17.66 17.66A8 8 0 1 1 6.34 6.34" />
                <path d="M12 22a8 8 0 0 0 5.66-2.34" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                {phase === 'analyzing' ? t('aiAnalyzing') : t('aiReview')}
              </h2>
              <p className="text-xs text-gray-400">
                {phase === 'analyzing'
                  ? `${progress.done} / ${progress.total}`
                  : `${results.length} ${t('images').toLowerCase()}`
                }
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Progress phase */}
        {phase === 'analyzing' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 py-16">
            <div className="relative w-16 h-16">
              <svg className="animate-spin w-16 h-16" viewBox="0 0 50 50">
                <circle cx="25" cy="25" r="20" fill="none" stroke="#e0e7ff" strokeWidth="4" />
                <circle cx="25" cy="25" r="20" fill="none" stroke="#6366f1" strokeWidth="4" strokeDasharray={`${(progress.done / progress.total) * 125.6} 125.6`} strokeLinecap="round" transform="rotate(-90 25 25)" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-gray-900">
                {progress.done}/{progress.total}
              </span>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">{t('aiAnalyzing')}</p>
              <p className="text-xs text-gray-400 mt-1">{t('aiPoweredBy')}</p>
            </div>
          </div>
        )}

        {/* Review phase */}
        {phase === 'review' && fallbackNotice && (
          // Ärligt kvitto överst. Utan det såg en helt AI-lös körning exakt ut
          // som en lyckad — samma tabell, samma konfidenssiffror, ingen skillnad.
          <div className="mx-6 mt-4 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs font-medium text-amber-900">{t('aiFellBackTitle')}</p>
            <p className="text-2xs text-amber-800 mt-0.5">{fallbackNotice}</p>
          </div>
        )}
        {phase === 'review' && (
          <div className="flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80 sticky top-0 z-10">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-16" />
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('filename')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('suggestedRole')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('suggestedSku')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('category')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('aiDescription')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-20">{t('aiConfidence')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {results.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                    {/* Thumbnail */}
                    <td className="px-4 py-3">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 flex-shrink-0">
                        <img src={row.base64} alt={row.fileName} className="w-full h-full object-cover" />
                      </div>
                    </td>
                    {/* Filename */}
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-gray-700 truncate block max-w-[140px]" title={row.fileName}>
                        {row.fileName}
                      </span>
                      {row.error && (
                        <span className="text-2xs text-red-500 block mt-0.5">{t('aiAnalysisFailed')}</span>
                      )}
                      {!row.error && row.fallback && (
                        <span className="text-2xs text-amber-600 block mt-0.5">{t('aiFromFilename')}</span>
                      )}
                    </td>
                    {/* Role dropdown */}
                    <td className="px-4 py-3">
                      <RoleSelect
                        value={row.imageRole}
                        onChange={(val) => updateResult(i, 'imageRole', val)}
                        className="text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-gray-400 focus:border-gray-400 outline-none w-full max-w-[130px]"
                      />
                    </td>
                    {/* SKU dropdown */}
                    <td className="px-4 py-3">
                      <select
                        value={row.productSku}
                        onChange={(e) => updateResult(i, 'productSku', e.target.value)}
                        className="text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-gray-400 focus:border-gray-400 outline-none w-full max-w-[130px]"
                      >
                        <option value="">--</option>
                        {productOptions.map((p) => (
                          <option key={p.sku} value={p.sku}>{p.sku}{p.name ? ` — ${p.name}` : ''}</option>
                        ))}
                      </select>
                    </td>
                    {/* Category dropdown */}
                    <td className="px-4 py-3">
                      <select
                        value={row.productCategory}
                        onChange={(e) => updateResult(i, 'productCategory', e.target.value)}
                        className="text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-gray-400 focus:border-gray-400 outline-none w-full max-w-[130px]"
                      >
                        <option value="">--</option>
                        {categoryOptions.map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </td>
                    {/* Description */}
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) => updateResult(i, 'description', e.target.value)}
                        className="text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-gray-400 focus:border-gray-400 outline-none w-full"
                        placeholder="..."
                      />
                    </td>
                    {/* Confidence */}
                    <td className="px-4 py-3">
                      <ConfidenceDot value={row.confidence} fallback={row.fallback} label={t('aiFromFilename')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/50 rounded-b-2xl">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
          >
            {t('aiSkip')}
          </button>
          {phase === 'review' && (
            <button
              onClick={handleApply}
              className="px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-gray-700 to-violet-600 rounded-lg hover:from-gray-800 hover:to-violet-700 shadow-sm transition-all flex items-center gap-2"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {t('aiApplyAll')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function readFileAsBase64(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.readAsDataURL(file);
  });
}
