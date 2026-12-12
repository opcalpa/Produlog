import { useMemo } from 'react';
import { create } from 'zustand';
import { translations } from './translations';

const STORAGE_KEY = 'produlog-lang';

function getInitialLang() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && translations[stored]) return stored;
  } catch {}
  // Auto-detect from browser
  // Node 20 (CI, enhetstester) har ingen navigator; tabellstoren läser språket vid import.
  const browserLang = typeof navigator !== 'undefined' ? navigator.language?.slice(0, 2) : undefined;
  if (browserLang === 'sv') return 'sv';
  return 'en';
}

/**
 * `<html lang>` följer UI-språket. index.html säger "en", och utan detta läste
 * skärmläsare svensk text med engelskt uttal (kort cowork-html-lang-static).
 */
export function syncHtmlLang(lang, doc = typeof document !== 'undefined' ? document : undefined) {
  if (doc?.documentElement && lang) doc.documentElement.lang = lang;
}

const useI18nStore = create((set) => ({
  lang: getInitialLang(),
  setLang(lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    syncHtmlLang(lang);
    set({ lang });
  },
}));

syncHtmlLang(useI18nStore.getState().lang);

/**
 * Hook for translations.
 * Usage: const t = useT();  t('save') → 'Save' or 'Spara'
 * With params: t('showingXofY', 5, 10) → 'Showing 5 of 10 rows'
 */
// 🔑 SAMMA FUNKTION SÅ LÄNGE SPRÅKET ÄR DETSAMMA. En ny `t` vid varje rendering
// gjorde varje useMemo med `t` i beroendena verkningslös. 2026-12-11 kom `t` in i
// kapitelbygget (CatalogPage, "Övrigt"): varje rendering gav nya rader, nya rader
// startade om sidmätningen, mätningen renderade om sidan. En katalog med kapitel
// mätte om sig i all oändlighet och blev aldrig klar för PDF (design-lint röd).
export function makeT(lang) {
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

/**
 * Nyckeln för ett antal: exakt 1 ger `<key>One` (singularformen, mönstret
 * från assistantTipMissingPricesOne), allt annat ger `key`. "Writing 1 missing
 * descriptions" var den enda texten hon läste medan hon väntade (Cowork F3).
 */
export function countKey(key, n) {
  return n === 1 ? `${key}One` : key;
}

export function useT() {
  const lang = useI18nStore((s) => s.lang);
  return useMemo(() => makeT(lang), [lang]);
}

export function useLang() {
  return useI18nStore((s) => s.lang);
}

export function useSetLang() {
  return useI18nStore((s) => s.setLang);
}

/**
 * Samma översättning utanför React (stores, hjälpare), på språket som gäller
 * just nu. Används där en text skrivs in i datat, t.ex. en ny kolumns namn.
 */
export function tNow(key, ...params) {
  const lang = useI18nStore.getState().lang;
  let str = (translations[lang] || translations.en)[key] ?? translations.en[key] ?? key;
  for (let i = 0; i < params.length; i++) str = str.replace(`{${i}}`, params[i]);
  return str;
}

export default useI18nStore;
