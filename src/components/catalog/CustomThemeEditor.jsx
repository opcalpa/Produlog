import { useState, useEffect } from 'react';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { FONT_LIST } from '../../hooks/useGoogleFonts';
import { useT } from '../../i18n/useI18n';

const DEFAULT_STYLES = {
  bgColor: '#ffffff',
  color: '#1e293b',
  headingFont: 'Georgia',
  fontFamily: 'Inter',
  tableBorderColor: '#e5e7eb',
  tableHeaderBg: '#f3f4f6',
  tableHeaderColor: '#1e293b',
  accentColor: '#6366f1',
};

function ColorField({ label, value, onChange }) {
  return (
    <label className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-xs text-gray-600 flex-1">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 p-0 rounded border border-gray-200 cursor-pointer"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-20 border border-gray-200 rounded px-2 py-1 text-[11px] font-mono outline-none focus:border-gray-400"
        />
      </div>
    </label>
  );
}

function FontField({ label, value, onChange }) {
  return (
    <label className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-xs text-gray-600 flex-1">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-40 border border-gray-200 rounded px-2 py-1 text-xs outline-none focus:border-gray-400"
        style={{ fontFamily: value }}
      >
        {FONT_LIST.map((f) => (
          <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
            {f.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function CustomThemeEditor({ onClose }) {
  const t = useT();
  const current = useUiPrefsStore((s) => s.customThemeStyles);
  const savedCustomThemes = useUiPrefsStore((s) => s.savedCustomThemes);
  const setPrefs = useUiPrefsStore((s) => s.setPrefs);
  const setPref = useUiPrefsStore((s) => s.setPref);

  const [styles, setStyles] = useState(() => ({ ...DEFAULT_STYLES, ...(current || {}) }));
  const [saveName, setSaveName] = useState('');
  const [showSave, setShowSave] = useState(false);

  // Live preview: apply to store on every change so the entire app updates
  useEffect(() => {
    setPrefs({ customThemeStyles: styles, appThemeId: '__custom__' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styles]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function update(key, value) {
    setStyles((prev) => ({ ...prev, [key]: value }));
  }

  function handleSaveAsTheme() {
    const name = saveName.trim();
    if (!name) return;
    const id = `custom_${Date.now()}`;
    setPrefs({
      savedCustomThemes: [...(savedCustomThemes || []), { id, name, styles: { ...styles } }],
      appThemeId: id,
    });
    setShowSave(false);
    setSaveName('');
    onClose();
  }

  function handleReset() {
    setStyles({ ...DEFAULT_STYLES });
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('customTheme')}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{t('customThemeIntro')}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Typography */}
          <section>
            <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-2">{t('typography')}</div>
            <FontField label={t('headingFont')} value={styles.headingFont} onChange={(v) => update('headingFont', v)} />
            <FontField label={t('bodyFont')} value={styles.fontFamily} onChange={(v) => update('fontFamily', v)} />
          </section>

          {/* Colors */}
          <section>
            <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-2">{t('colors')}</div>
            <ColorField label={t('pageBackground')} value={styles.bgColor} onChange={(v) => update('bgColor', v)} />
            <ColorField label={t('bodyText')} value={styles.color} onChange={(v) => update('color', v)} />
            <ColorField label={t('headerBackground')} value={styles.tableHeaderBg} onChange={(v) => update('tableHeaderBg', v)} />
            <ColorField label={t('headerText')} value={styles.tableHeaderColor} onChange={(v) => update('tableHeaderColor', v)} />
            <ColorField label={t('cellBorder')} value={styles.tableBorderColor} onChange={(v) => update('tableBorderColor', v)} />
            <ColorField label={t('accentColor')} value={styles.accentColor} onChange={(v) => update('accentColor', v)} />
          </section>

          {/* Preview */}
          <section>
            <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-2">{t('preview')}</div>
            <div
              className="rounded-lg p-4 border"
              style={{
                backgroundColor: styles.bgColor,
                color: styles.color,
                borderColor: styles.tableBorderColor,
                fontFamily: styles.fontFamily,
              }}
            >
              <h3 style={{ fontFamily: styles.headingFont, fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
                Product Catalog
              </h3>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 11,
                }}
              >
                <thead>
                  <tr>
                    <th style={{ backgroundColor: styles.tableHeaderBg, color: styles.tableHeaderColor, padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}`, textAlign: 'left' }}>Name</th>
                    <th style={{ backgroundColor: styles.tableHeaderBg, color: styles.tableHeaderColor, padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}`, textAlign: 'left' }}>SKU</th>
                    <th style={{ backgroundColor: styles.tableHeaderBg, color: styles.tableHeaderColor, padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}`, textAlign: 'left' }}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}` }}>Hand Wash 250ml</td>
                    <td style={{ padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}` }}>166058</td>
                    <td style={{ padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}` }}>€24</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}` }}>Body Lotion 300ml</td>
                    <td style={{ padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}` }}>166060</td>
                    <td style={{ padding: '6px 8px', border: `1px solid ${styles.tableBorderColor}` }}>€32</td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-3">
                <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 6, backgroundColor: styles.accentColor, color: '#fff', fontSize: 11, fontWeight: 500 }}>
                  Accent
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-100 flex items-center gap-2 flex-shrink-0 bg-gray-50/50">
          <button
            onClick={handleReset}
            className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1.5 transition-colors"
          >
            {t('reset')}
          </button>
          <div className="flex-1" />
          {showSave ? (
            <>
              <input
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSaveAsTheme(); }}
                placeholder={t('themeName')}
                autoFocus
                className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-gray-400 w-36"
              />
              <button
                onClick={handleSaveAsTheme}
                disabled={!saveName.trim()}
                className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-lg hover:bg-gray-800 font-medium disabled:bg-gray-300"
              >
                {t('save')}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setShowSave(true)}
                className="text-xs border border-gray-200 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50 font-medium"
              >
                {t('saveAsTheme')}
              </button>
              <button
                onClick={onClose}
                className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-lg hover:bg-gray-800 font-medium"
              >
                {t('done')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
