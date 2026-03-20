import { useEffect, useRef } from 'react';

export const FONT_LIST = [
  // System fonts
  { name: 'Arial', value: 'Arial', isSystem: true },
  { name: 'Georgia', value: 'Georgia', isSystem: true },
  { name: 'Times New Roman', value: 'Times New Roman', isSystem: true },
  { name: 'Courier New', value: 'Courier New', isSystem: true },
  { name: 'Verdana', value: 'Verdana', isSystem: true },
  // Google Fonts — Sans-serif
  { name: 'Inter', value: 'Inter', isSystem: false },
  { name: 'Roboto', value: 'Roboto', isSystem: false },
  { name: 'Open Sans', value: 'Open Sans', isSystem: false },
  { name: 'Lato', value: 'Lato', isSystem: false },
  { name: 'Montserrat', value: 'Montserrat', isSystem: false },
  { name: 'Poppins', value: 'Poppins', isSystem: false },
  { name: 'Raleway', value: 'Raleway', isSystem: false },
  { name: 'Nunito', value: 'Nunito', isSystem: false },
  // Google Fonts — Serif
  { name: 'Playfair Display', value: 'Playfair Display', isSystem: false },
  { name: 'Merriweather', value: 'Merriweather', isSystem: false },
  { name: 'Lora', value: 'Lora', isSystem: false },
  { name: 'PT Serif', value: 'PT Serif', isSystem: false },
  // Google Fonts — Monospace
  { name: 'Roboto Mono', value: 'Roboto Mono', isSystem: false },
  { name: 'Source Code Pro', value: 'Source Code Pro', isSystem: false },
  { name: 'Fira Code', value: 'Fira Code', isSystem: false },
  // Google Fonts — Display
  { name: 'Oswald', value: 'Oswald', isSystem: false },
  { name: 'Bebas Neue', value: 'Bebas Neue', isSystem: false },
  { name: 'Archivo', value: 'Archivo', isSystem: false },
];

const SYSTEM_FONTS = new Set(
  FONT_LIST.filter((f) => f.isSystem).map((f) => f.value)
);

function buildGoogleFontsUrl(fontNames) {
  const googleFonts = fontNames.filter((f) => !SYSTEM_FONTS.has(f));
  if (googleFonts.length === 0) return null;
  const families = googleFonts
    .map((f) => `family=${f.replace(/ /g, '+')}:wght@400;700`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

export default function useGoogleFonts(fontNames) {
  const linkRef = useRef(null);
  const prevUrlRef = useRef(null);

  useEffect(() => {
    const url = buildGoogleFontsUrl(fontNames);

    // No change needed
    if (url === prevUrlRef.current) return;
    prevUrlRef.current = url;

    // Remove old link if any
    if (linkRef.current) {
      linkRef.current.remove();
      linkRef.current = null;
    }

    // Nothing to load
    if (!url) return;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    document.head.appendChild(link);
    linkRef.current = link;

    return () => {
      if (linkRef.current) {
        linkRef.current.remove();
        linkRef.current = null;
      }
    };
  }, [fontNames]);
}
