import { useState, useRef, useCallback } from 'react';
import { useT } from '../../i18n/useI18n';
import { supabase } from '../../lib/supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

/* ── Real AI analysis — Claude vision via the analyze-design edge function.
   The API key stays server-side. The function runs with verify_jwt on, so
   we send the signed-in user's session token (a real JWT). Design Inspector
   is a logged-in-only feature; unauthenticated/demo sees a clear prompt. ── */
async function analyzeDesign(imageSrc) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('LOGIN_REQUIRED');
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/analyze-design`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ imageBase64: imageSrc }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`analyze-design ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  if (data.error) throw new Error(data.error);

  const raw = (data.content || '').replace(/```json\n?|\n?```/g, '').trim();
  const r = JSON.parse(raw);

  // Adapt to the shape the component renders.
  return {
    colors: {
      bg: r.bgColor,
      text: r.textColor,
      accent: r.accentColor,
      heading: r.headingColor,
    },
    fontFamily: r.bodyFont,
    headingFont: r.headingFont,
    fontSize: 11,
    headingSize: 28,
    spacing: r.spacing || 'normal',
    description: r.description || '',
  };
}

/* ── Color swatch ── */
function Swatch({ color, label }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="w-7 h-7 rounded-lg border border-gray-200 shadow-sm flex-shrink-0"
        style={{ backgroundColor: color }}
      />
      <div className="flex flex-col min-w-0">
        <span className="text-[10px] text-gray-400 uppercase tracking-wide">{label}</span>
        <span className="text-xs font-mono text-gray-600">{color}</span>
      </div>
    </div>
  );
}

/* ── Main component ── */
export default function DesignInspector({ onApply, onClose }) {
  const t = useT();
  const [imagePreview, setImagePreview] = useState(null);
  const [urlInput, setUrlInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  const handleFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target.result);
      setResult(null);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleUrl = useCallback(() => {
    if (!urlInput.trim()) return;
    setImagePreview(urlInput.trim());
    setResult(null);
  }, [urlInput]);

  const handleAnalyze = useCallback(async () => {
    if (!imagePreview) return;
    setAnalyzing(true);
    setError('');
    try {
      const res = await analyzeDesign(imagePreview);
      setResult(res);
    } catch (e) {
      setError(e?.message === 'LOGIN_REQUIRED' ? t('designLoginRequired') : t('designAnalyzeFailed'));
    } finally {
      setAnalyzing(false);
    }
  }, [imagePreview, t]);

  const handleApply = useCallback(() => {
    if (!result) return;
    const pageMargin = { compact: 14, normal: 20, relaxed: 28 }[result.spacing] ?? 20;
    onApply({
      fontFamily: result.fontFamily,
      fontSize: result.fontSize,
      cellColor: result.colors.text,
      headerFontFamily: result.headingFont,
      headerFontSize: Math.min(result.headingSize, 24),
      headerBg: result.colors.accent,
      headerColor: result.colors.heading,
      borderColor: result.colors.accent + '44',
      groupHeaderBg: result.colors.accent,
      groupHeaderColor: result.colors.heading,
      // Make the extracted palette actually take effect on the page +
      // per-role text, not just the table header.
      catalogBgColor: result.colors.bg,
      nameColor: result.colors.heading,
      nameFontFamily: result.headingFont,
      priceColor: result.colors.accent,
      descColor: result.colors.text,
      pageMargin,
    });
    onClose();
  }, [result, onApply, onClose]);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-[480px] max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-gray-800">{t('designInspector')}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Drop zone / Preview */}
          {!imagePreview ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dragOver
                  ? 'border-violet-400 bg-violet-50'
                  : 'border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-gray-100'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-200 flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                </svg>
              </div>
              <p className="text-sm text-gray-500 font-medium">{t('uploadScreenshot')}</p>
              <p className="text-[11px] text-gray-400 mt-1">PNG, JPG, WebP</p>
            </div>
          ) : (
            <div className="relative group">
              <img
                src={imagePreview}
                alt="Design preview"
                className="w-full rounded-xl border border-gray-200 object-cover max-h-48"
              />
              <button
                onClick={() => { setImagePreview(null); setResult(null); setUrlInput(''); }}
                className="absolute top-2 right-2 w-7 h-7 bg-black/50 rounded-lg flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* URL input */}
          {!imagePreview && (
            <div className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleUrl()}
                placeholder="https://example.com/design.png"
                className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
              <button
                onClick={handleUrl}
                disabled={!urlInput.trim()}
                className="px-3 py-2 text-sm font-medium rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 transition-colors"
              >
                Load
              </button>
            </div>
          )}

          {/* Analyze button */}
          {imagePreview && !result && (
            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className="w-full py-3 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-600 hover:to-fuchsia-600 disabled:opacity-70 transition-all flex items-center justify-center gap-2"
            >
              {analyzing ? (
                <>
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  {t('analyzing')}
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />
                  </svg>
                  {t('analyzeDesign')}
                </>
              )}
            </button>
          )}

          {error && (
            <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
              {error}
            </div>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
              {/* Colors */}
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2.5">{t('detectedColors')}</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <Swatch color={result.colors.bg} label="Background" />
                  <Swatch color={result.colors.text} label="Text" />
                  <Swatch color={result.colors.accent} label="Accent" />
                  <Swatch color={result.colors.heading} label="Heading" />
                </div>
              </div>

              {/* Fonts */}
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">{t('detectedFonts')}</h3>
                <div className="flex flex-col gap-1.5">
                  <div className="bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-100">
                    <span className="text-[10px] text-gray-400 block mb-0.5">Body</span>
                    <span className="text-sm text-gray-700" style={{ fontFamily: result.fontFamily }}>
                      {result.fontFamily} &mdash; {result.fontSize}pt
                    </span>
                  </div>
                  <div className="bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-100">
                    <span className="text-[10px] text-gray-400 block mb-0.5">Heading</span>
                    <span className="text-base font-semibold text-gray-700" style={{ fontFamily: result.headingFont }}>
                      {result.headingFont} &mdash; {result.headingSize}pt
                    </span>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{t('designDescription')}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{result.description}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {result && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/50">
            <button
              onClick={handleApply}
              className="w-full py-2.5 rounded-xl font-medium text-sm text-white bg-gray-900 hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {t('applyAsTemplate')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
