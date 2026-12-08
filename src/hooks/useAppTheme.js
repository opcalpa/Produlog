import { useEffect, useMemo } from 'react';
import useUiPrefsStore from '../store/useUiPrefsStore';
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';

function parseHex(hex) {
  const c = (hex || '#ffffff').replace('#', '');
  if (c.length < 6) return [255, 255, 255];
  return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
}
function relLuminance(hex) {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(a, b) {
  const L1 = relLuminance(a);
  const L2 = relLuminance(b);
  const [hi, lo] = L1 > L2 ? [L1, L2] : [L2, L1];
  return (hi + 0.05) / (lo + 0.05);
}
function isLightColor(hex) {
  return relLuminance(hex) > 0.5;
}
/** Return `text` if it has adequate contrast against `bg`, otherwise force safe black/white. */
function ensureTextContrast(text, bg, min = 4.5) {
  return contrastRatio(text, bg) >= min ? text : (isLightColor(bg) ? '#111111' : '#ffffff');
}
/** Return `border` if it's visibly distinct from `bg`, otherwise return a safer tone. */
function ensureBorderContrast(border, bg, min = 1.35) {
  if (contrastRatio(border, bg) >= min) return border;
  return isLightColor(bg) ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.22)';
}

/**
 * Maps a catalog template to app-wide CSS variables and applies them to <html>.
 * Returns the active theme object (or null for default).
 */
export default function useAppTheme() {
  const themeId = useUiPrefsStore((s) => s.appThemeId);
  const customThemeStyles = useUiPrefsStore((s) => s.customThemeStyles);
  const savedCustomThemes = useUiPrefsStore((s) => s.savedCustomThemes);
  const appColorMode = useUiPrefsStore((s) => s.appColorMode);

  // Apply light/dark mode to <html> via data-color-mode (separate from
  // data-theme so the two features compose). Direction-B vars (--bg, --fg,
  // --rule, ...) flip in produlog-system.css. 'system' resolves from the OS
  // prefers-color-scheme and re-resolves live when the OS switches.
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    const apply = () => {
      const resolved = appColorMode === 'system' ? (mq?.matches ? 'light' : 'dark') : appColorMode;
      // index.html målar första bilden med en inline-färg; härifrån tar attributet över.
      root.style.removeProperty('background');
      root.style.removeProperty('color-scheme');
      if (resolved === 'light') {
        root.setAttribute('data-color-mode', 'light');
      } else {
        root.removeAttribute('data-color-mode');
      }
    };
    apply();
    if (appColorMode === 'system' && mq?.addEventListener) {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [appColorMode]);

  const theme = useMemo(() => {
    if (!themeId) return null;
    if (themeId === '__custom__') {
      return customThemeStyles ? { id: '__custom__', name: 'Custom', styles: customThemeStyles } : null;
    }
    if (themeId.startsWith('custom_')) {
      const saved = (savedCustomThemes || []).find((t) => t.id === themeId);
      return saved ? { id: saved.id, name: saved.name, styles: saved.styles } : null;
    }
    return CATALOG_TEMPLATES.find((t) => t.id === themeId) || null;
  }, [themeId, customThemeStyles, savedCustomThemes]);

  useEffect(() => {
    const root = document.documentElement;

    if (!theme) {
      // Remove all theme variables → fall back to Tailwind defaults
      root.removeAttribute('data-theme');
      root.style.removeProperty('--app-bg');
      root.style.removeProperty('--app-text');
      root.style.removeProperty('--app-muted');
      root.style.removeProperty('--app-heading-font');
      root.style.removeProperty('--app-body-font');
      root.style.removeProperty('--app-border');
      root.style.removeProperty('--app-surface');
      root.style.removeProperty('--app-header-bg');
      root.style.removeProperty('--app-header-text');
      root.style.removeProperty('--app-accent');
      return;
    }

    const s = theme.styles;

    const isDarkBg = !isLightColor(s.bgColor);
    const isDarkHeaderBg = !isLightColor(s.tableHeaderBg);

    // Guarantee minimum WCAG AA contrast regardless of theme choices
    const bodyText = ensureTextContrast(s.color, s.bgColor);
    const headerPreferred = isDarkHeaderBg ? s.tableHeaderColor : s.color;
    const headerText = ensureTextContrast(headerPreferred, s.tableHeaderBg);
    const borderColor = ensureBorderContrast(s.tableBorderColor, s.bgColor);

    root.setAttribute('data-theme', theme.id);
    root.style.setProperty('--app-bg', s.bgColor);
    root.style.setProperty('--app-text', bodyText);
    root.style.setProperty('--app-muted', isDarkBg ? '#a1a1aa' : '#6b7280');
    root.style.setProperty('--app-heading-font', `'${s.headingFont}', Georgia, serif`);
    root.style.setProperty('--app-body-font', `'${s.fontFamily}', system-ui, sans-serif`);
    root.style.setProperty('--app-border', borderColor);
    root.style.setProperty('--app-surface', isDarkBg ? '#18181b' : s.bgColor);
    root.style.setProperty('--app-header-bg', s.tableHeaderBg);
    root.style.setProperty('--app-header-text', headerText);
    root.style.setProperty('--app-accent', s.accentColor);
  }, [theme]);

  return theme;
}

export function getAppThemes() {
  return CATALOG_TEMPLATES;
}
