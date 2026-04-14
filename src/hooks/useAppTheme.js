import { useEffect, useMemo } from 'react';
import useUiPrefsStore from '../store/useUiPrefsStore';
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';

function isLightColor(hex) {
  const c = (hex || '#fff').replace('#', '');
  if (c.length < 6) return true;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

/**
 * Maps a catalog template to app-wide CSS variables and applies them to <html>.
 * Returns the active theme object (or null for default).
 */
export default function useAppTheme() {
  const themeId = useUiPrefsStore((s) => s.appThemeId);
  const customThemeStyles = useUiPrefsStore((s) => s.customThemeStyles);
  const savedCustomThemes = useUiPrefsStore((s) => s.savedCustomThemes);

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

    // Auto-detect header text color: light text only on dark header backgrounds
    const headerText = isDarkHeaderBg ? s.tableHeaderColor : s.color;

    root.setAttribute('data-theme', theme.id);
    root.style.setProperty('--app-bg', s.bgColor);
    root.style.setProperty('--app-text', s.color);
    root.style.setProperty('--app-muted', isDarkBg ? '#71717a' : '#9ca3af');
    root.style.setProperty('--app-heading-font', `'${s.headingFont}', Georgia, serif`);
    root.style.setProperty('--app-body-font', `'${s.fontFamily}', system-ui, sans-serif`);
    root.style.setProperty('--app-border', s.tableBorderColor);
    root.style.setProperty('--app-surface', isDarkBg ? '#18181b' : s.bgColor);
    root.style.setProperty('--app-header-bg', s.tableHeaderBg);
    root.style.setProperty('--app-header-text', headerText);
    root.style.setProperty('--app-accent', s.accentColor);
  }, [theme]);

  return theme;
}

/** Returns curated list of themes suitable as app skins */
export function getAppThemes() {
  // Only include templates that work well as full-app skins
  const skinReady = [
    'scandi-minimal', 'swiss-grid', 'dark-studio', 'monochrome-bold',
    'slate-dark', 'midnight-luxe', 'vogue', 'soft-contemporary',
    'terracotta', 'maison', 'heritage', 'forest-green',
    'editorial-luxury', 'coastal-blue', 'rose-gold',
  ];
  return CATALOG_TEMPLATES.filter((t) => skinReady.includes(t.id));
}
