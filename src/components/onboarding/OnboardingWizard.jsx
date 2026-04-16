import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/useI18n';
import useProfileStore from '../../store/useProfileStore';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { parseCSV } from '../../utils/csv';
import { inferColumnTypes } from '../../utils/inferColumnTypes';
import { mirrorCsvImagesToLibrary } from '../../utils/mirrorCsvImages';
import ColumnReviewStep from './ColumnReviewStep';

const TOTAL_STEPS = 3;

/* Mini catalog preview for onboarding template cards */
function MiniOnboardingPreview({ styles: s }) {
  const isDark = (hex) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  };
  const dark = isDark(s.bgColor);
  const imgBg = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const br = s.imageStyle === 'rounded' ? '3px' : '1px';

  return (
    <div
      className="w-full aspect-[3/4] rounded-lg mb-2 shadow-sm overflow-hidden relative"
      style={{ backgroundColor: s.bgColor, padding: '8px 7px 6px' }}
    >
      <div
        style={{
          fontFamily: `"${s.headingFont}", serif`,
          fontSize: '9px',
          fontWeight: 700,
          color: s.headingColor,
          letterSpacing: s.headingFont === 'Bebas Neue' || s.headingFont === 'Archivo Black' ? '1px' : '-0.01em',
          textTransform: s.headingFont === 'Bebas Neue' || s.headingFont === 'Archivo Black' ? 'uppercase' : 'none',
          lineHeight: 1.1,
          marginBottom: '4px',
        }}
      >
        Collection
      </div>
      <div style={{ height: '1px', width: '14px', backgroundColor: s.accentColor, marginBottom: '4px' }} />
      <div
        style={{
          backgroundColor: s.tableHeaderBg,
          border: `0.5px solid ${s.tableBorderColor}`,
          borderRadius: '1px',
          padding: '1.5px 3px',
          marginBottom: '1px',
        }}
      >
        <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '4px', fontWeight: 600, color: s.tableHeaderColor, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Product
        </div>
      </div>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="flex items-center gap-1"
          style={{
            backgroundColor: i % 2 === 1 ? s.tableStripeBg : 'transparent',
            borderLeft: `0.5px solid ${s.tableBorderColor}`,
            borderRight: `0.5px solid ${s.tableBorderColor}`,
            borderBottom: `0.5px solid ${s.tableBorderColor}`,
            padding: '2px 3px',
          }}
        >
          <div style={{ width: '6px', height: '6px', backgroundColor: imgBg, borderRadius: br, flexShrink: 0 }} />
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '4px', color: s.color }}>
            {['Silk Blazer', 'Linen Trouser'][i]}
          </div>
        </div>
      ))}
      <div className="absolute bottom-0 left-0 right-0" style={{ height: '2px', backgroundColor: s.accentColor, opacity: 0.8 }} />
    </div>
  );
}

/* ──────────────────────────────────────────────── Step indicators ── */
function StepDots({ current }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <div
          key={i}
          className={`h-2 rounded-full transition-all duration-500 ${
            i === current ? 'w-8 bg-indigo-500' : i < current ? 'w-2 bg-indigo-300' : 'w-2 bg-gray-300'
          }`}
        />
      ))}
    </div>
  );
}

function ProgressBar({ current }) {
  const pct = ((current + 1) / TOTAL_STEPS) * 100;
  return (
    <div className="absolute top-0 left-0 right-0 h-1 bg-gray-200">
      <div
        className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-700 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────── Step 1: Brand ── */
function StepBrand({ t }) {
  const { companyName, brandName, brandLogo, setField, setBrandLogo } = useProfileStore();
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleLogo = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => setBrandLogo(e.target.result);
    reader.readAsDataURL(file);
  }, [setBrandLogo]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleLogo(file);
  }, [handleLogo]);

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto animate-fade-in">
      {/* Icon */}
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mb-6 shadow-lg shadow-indigo-200">
        <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5a17.92 17.92 0 0 1-8.716-2.247m0 0A8.966 8.966 0 0 1 3 12c0-1.264.26-2.467.732-3.559" />
        </svg>
      </div>

      <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-2">
        {t('onboardingStep1Title')}
      </h2>
      <p className="text-gray-500 text-center mb-8">{t('onboardingStep1Desc')}</p>

      <div className="w-full space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('companyName')}</label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setField('companyName', e.target.value)}
            placeholder={t('onboardingCompanyPlaceholder')}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all text-gray-900 bg-white"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('brandName')}</label>
          <input
            type="text"
            value={brandName}
            onChange={(e) => setField('brandName', e.target.value)}
            placeholder={t('onboardingBrandPlaceholder')}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all text-gray-900 bg-white"
          />
        </div>

        {/* Logo upload */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('brandLogo')} <span className="text-gray-400 font-normal">({t('onboardingOptional')})</span>
          </label>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current?.click()}
            className={`relative w-full h-32 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all ${
              dragOver ? 'border-indigo-400 bg-indigo-50' : 'border-gray-200 hover:border-gray-300 bg-gray-50'
            }`}
          >
            {brandLogo ? (
              <img src={brandLogo} alt="Logo" className="h-20 object-contain" />
            ) : (
              <>
                <svg className="w-8 h-8 text-gray-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                </svg>
                <span className="text-sm text-gray-500">{t('onboardingDropLogo')}</span>
              </>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleLogo(e.target.files?.[0])} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────── Step 2: Products ── */
function StepProducts({ t, onComplete }) {
  const fileRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState(false);
  const [pendingImport, setPendingImport] = useState(null); // { headers, rows, suggestions }

  const handleCSV = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const { headers, rows } = parseCSV(ev.target.result);
      if (headers.length) {
        const suggestions = inferColumnTypes(headers, rows);
        setPendingImport({ headers, rows, suggestions });
      }
      setImporting(false);
    };
    reader.readAsText(file);
  }, []);

  const handleReviewConfirm = useCallback((finalHeaders) => {
    if (!pendingImport) return;
    useTableStore.getState().importData(finalHeaders, pendingImport.rows);
    try {
      mirrorCsvImagesToLibrary(finalHeaders, pendingImport.rows);
    } catch (err) {
      console.warn('[mirrorCsvImages] failed:', err?.message);
    }
    setPendingImport(null);
    setImportDone(true);
  }, [pendingImport]);

  const handleReviewCancel = useCallback(() => {
    setPendingImport(null);
  }, []);

  const handleScratch = useCallback(() => {
    const headers = [
      { id: 'ob_1', name: 'Name', type: 'text' },
      { id: 'ob_2', name: 'Price', type: 'text' },
      { id: 'ob_3', name: 'SKU', type: 'text' },
    ];
    const rows = [{ id: 'ob_row_1', cells: ['', '', ''] }];
    useTableStore.getState().importData(headers, rows);
    onComplete();
  }, [onComplete]);

  if (pendingImport) {
    return (
      <ColumnReviewStep
        headers={pendingImport.headers}
        rows={pendingImport.rows}
        suggestions={pendingImport.suggestions}
        onConfirm={handleReviewConfirm}
        onCancel={handleReviewCancel}
      />
    );
  }

  return (
    <div className="flex flex-col items-center w-full max-w-lg mx-auto animate-fade-in">
      {/* Icon */}
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center mb-6 shadow-lg shadow-emerald-200">
        <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
        </svg>
      </div>

      <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-2">
        {t('onboardingStep2Title')}
      </h2>
      <p className="text-gray-500 text-center mb-8">{t('onboardingStep2Desc')}</p>

      {importDone ? (
        <div className="w-full p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
          <svg className="w-12 h-12 text-emerald-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
          </svg>
          <p className="text-lg font-semibold text-emerald-700">{t('onboardingImportSuccess')}</p>
        </div>
      ) : (
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Import CSV card */}
          <button
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="group relative p-6 rounded-2xl border-2 border-gray-200 hover:border-indigo-400 bg-white hover:bg-indigo-50/30 transition-all text-left cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-indigo-100 group-hover:bg-indigo-200 flex items-center justify-center mb-4 transition-colors">
              <svg className="w-6 h-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">{t('importCsv')}</h3>
            <p className="text-sm text-gray-500">{t('onboardingImportDesc')}</p>
            {importing && (
              <div className="absolute inset-0 rounded-2xl bg-white/80 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </button>

          {/* Start from scratch card */}
          <button
            onClick={handleScratch}
            className="group p-6 rounded-2xl border-2 border-gray-200 hover:border-emerald-400 bg-white hover:bg-emerald-50/30 transition-all text-left cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-100 group-hover:bg-emerald-200 flex items-center justify-center mb-4 transition-colors">
              <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">{t('onboardingStartScratch')}</h3>
            <p className="text-sm text-gray-500">{t('onboardingScratchDesc')}</p>
          </button>
        </div>
      )}

      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCSV} />
    </div>
  );
}

/* ─────────────────────────────────────────────── Step 3: Template ── */
function StepTemplate({ t, onSelectTemplate }) {
  const [selected, setSelected] = useState(null);

  return (
    <div className="flex flex-col items-center w-full max-w-2xl mx-auto animate-fade-in">
      {/* Icon */}
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center mb-6 shadow-lg shadow-amber-200">
        <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
        </svg>
      </div>

      <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-2">
        {t('onboardingStep3Title')}
      </h2>
      <p className="text-gray-500 text-center mb-8">{t('onboardingStep3Desc')}</p>

      <div className="w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {CATALOG_TEMPLATES.map((tmpl) => (
          <button
            key={tmpl.id}
            onClick={() => { setSelected(tmpl.id); onSelectTemplate(tmpl); }}
            className={`group flex flex-col items-center rounded-2xl border-2 p-3 transition-all cursor-pointer ${
              selected === tmpl.id
                ? 'border-indigo-500 ring-2 ring-indigo-200 bg-indigo-50'
                : 'border-gray-200 hover:border-gray-300 bg-white'
            }`}
          >
            <MiniOnboardingPreview styles={tmpl.styles} />
            <span className="text-xs font-medium text-gray-700 text-center leading-tight">{tmpl.name}</span>
            <span className="text-[10px] text-gray-400 text-center leading-tight mt-0.5">{tmpl.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────── Main Wizard ── */
export default function OnboardingWizard({ onComplete }) {
  const t = useT();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  const finish = useCallback(() => {
    localStorage.setItem('produlog-onboarding-done', '1');
    onComplete();
  }, [onComplete]);

  const next = useCallback(() => {
    if (step < TOTAL_STEPS - 1) setStep((s) => s + 1);
    else finish();
  }, [step, finish]);

  const back = useCallback(() => {
    if (step > 0) setStep((s) => s - 1);
  }, [step]);

  const handleSelectTemplate = useCallback((tmpl) => {
    const docStyles = mapTemplateToDocumentStyles(tmpl);
    useCatalogPageStore.setState({
      documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...docStyles },
    });
    // Small delay so user sees the selection, then finish and navigate
    setTimeout(() => {
      finish();
      navigate('/catalog');
    }, 400);
  }, [finish, navigate]);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-white">
      <ProgressBar current={step} />

      {/* Decorative background gradient */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-full blur-3xl opacity-60" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gradient-to-tr from-emerald-100 to-teal-100 rounded-full blur-3xl opacity-60" />
      </div>

      {/* Content area */}
      <div className="relative flex-1 flex flex-col items-center justify-center px-6 py-8 overflow-y-auto">
        {step === 0 && <StepBrand t={t} />}
        {step === 1 && <StepProducts t={t} onComplete={next} />}
        {step === 2 && <StepTemplate t={t} onSelectTemplate={handleSelectTemplate} />}
      </div>

      {/* Footer */}
      <div className="relative flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-white/80 backdrop-blur-sm">
        <div>
          {step > 0 ? (
            <button
              onClick={back}
              className="px-5 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 rounded-xl hover:bg-gray-100 transition-colors"
            >
              {t('back')}
            </button>
          ) : (
            <div />
          )}
        </div>

        <StepDots current={step} />

        <div className="flex items-center gap-3">
          {step > 0 && (
            <button
              onClick={step === TOTAL_STEPS - 1 ? finish : next}
              className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
            >
              {t('skip')}
            </button>
          )}
          {step < TOTAL_STEPS - 1 && (
            <button
              onClick={next}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 shadow-md shadow-indigo-200 transition-all active:scale-[0.98]"
            >
              {t('onboardingNext')}
            </button>
          )}
          {step === TOTAL_STEPS - 1 && (
            <button
              onClick={finish}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 shadow-md shadow-indigo-200 transition-all active:scale-[0.98]"
            >
              {t('onboardingFinish')}
            </button>
          )}
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.5s ease-out both;
        }
      `}</style>
    </div>
  );
}
