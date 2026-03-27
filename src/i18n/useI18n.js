import { create } from 'zustand';
import { translations } from './translations';

const STORAGE_KEY = 'produlog-lang';

function getInitialLang() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && translations[stored]) return stored;
  } catch {}
  // Auto-detect from browser
  const browserLang = navigator.language?.slice(0, 2);
  if (browserLang === 'sv') return 'sv';
  return 'en';
}

const useI18nStore = create((set) => ({
  lang: getInitialLang(),
  setLang(lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    set({ lang });
  },
}));

/**
 * Hook for translations.
 * Usage: const t = useT();  t('save') → 'Save' or 'Spara'
 * With params: t('showingXofY', 5, 10) → 'Showing 5 of 10 rows'
 */
export function useT() {
  const lang = useI18nStore((s) => s.lang);
  const strings = translations[lang] || translations.en;
  const fallback = translations.en;

  return function t(key, ...params) {
    let str = strings[key] ?? fallback[key] ?? key;
    // Replace {0}, {1}, etc. with params
    for (let i = 0; i < params.length; i++) {
      str = str.replace(`{${i}}`, params[i]);
    }
    return str;
  };
}

export function useLang() {
  return useI18nStore((s) => s.lang);
}

export function useSetLang() {
  return useI18nStore((s) => s.setLang);
}

export default useI18nStore;
