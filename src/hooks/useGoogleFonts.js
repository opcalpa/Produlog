import { useEffect } from 'react';

export const FONT_WEIGHTS = [
  { value: 100, label: 'Thin' },
  { value: 200, label: 'Extra Light' },
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semi Bold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra Bold' },
  { value: 900, label: 'Black' },
];

export const FONT_LIST = [
  // System fonts
  { name: 'Arial', value: 'Arial', isSystem: true },
  { name: 'Georgia', value: 'Georgia', isSystem: true },
  { name: 'Times New Roman', value: 'Times New Roman', isSystem: true },
  { name: 'Courier New', value: 'Courier New', isSystem: true },
  { name: 'Verdana', value: 'Verdana', isSystem: true },
  { name: 'Helvetica', value: 'Helvetica', isSystem: true },
  { name: 'Trebuchet MS', value: 'Trebuchet MS', isSystem: true },
  { name: 'Impact', value: 'Impact', isSystem: true },

  // Google Fonts — Sans-serif
  { name: 'Inter', value: 'Inter', isSystem: false, category: 'sans-serif' },
  { name: 'Roboto', value: 'Roboto', isSystem: false, category: 'sans-serif' },
  { name: 'Open Sans', value: 'Open Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Lato', value: 'Lato', isSystem: false, category: 'sans-serif' },
  { name: 'Montserrat', value: 'Montserrat', isSystem: false, category: 'sans-serif' },
  { name: 'Poppins', value: 'Poppins', isSystem: false, category: 'sans-serif' },
  { name: 'Raleway', value: 'Raleway', isSystem: false, category: 'sans-serif' },
  { name: 'Nunito', value: 'Nunito', isSystem: false, category: 'sans-serif' },
  { name: 'Work Sans', value: 'Work Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Rubik', value: 'Rubik', isSystem: false, category: 'sans-serif' },
  { name: 'Outfit', value: 'Outfit', isSystem: false, category: 'sans-serif' },
  // Jost sätts av Luxury Noir — se noteringen vid Cormorant nedan.
  { name: 'Jost', value: 'Jost', isSystem: false, category: 'sans-serif' },
  { name: 'Manrope', value: 'Manrope', isSystem: false, category: 'sans-serif' },
  { name: 'DM Sans', value: 'DM Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Nunito Sans', value: 'Nunito Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Quicksand', value: 'Quicksand', isSystem: false, category: 'sans-serif' },
  { name: 'Karla', value: 'Karla', isSystem: false, category: 'sans-serif' },
  { name: 'Cabin', value: 'Cabin', isSystem: false, category: 'sans-serif' },
  { name: 'Barlow', value: 'Barlow', isSystem: false, category: 'sans-serif' },
  { name: 'Barlow Condensed', value: 'Barlow Condensed', isSystem: false, category: 'sans-serif' },
  { name: 'Josefin Sans', value: 'Josefin Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Mulish', value: 'Mulish', isSystem: false, category: 'sans-serif' },
  { name: 'Figtree', value: 'Figtree', isSystem: false, category: 'sans-serif' },
  { name: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Space Grotesk', value: 'Space Grotesk', isSystem: false, category: 'sans-serif' },
  { name: 'Sora', value: 'Sora', isSystem: false, category: 'sans-serif' },
  { name: 'Albert Sans', value: 'Albert Sans', isSystem: false, category: 'sans-serif' },
  { name: 'Lexend', value: 'Lexend', isSystem: false, category: 'sans-serif' },

  // Google Fonts — Serif
  { name: 'Playfair Display', value: 'Playfair Display', isSystem: false, category: 'serif' },
  { name: 'Merriweather', value: 'Merriweather', isSystem: false, category: 'serif' },
  { name: 'Lora', value: 'Lora', isSystem: false, category: 'serif' },
  { name: 'PT Serif', value: 'PT Serif', isSystem: false, category: 'serif' },
  { name: 'Libre Baskerville', value: 'Libre Baskerville', isSystem: false, category: 'serif' },
  { name: 'Crimson Text', value: 'Crimson Text', isSystem: false, category: 'serif' },
  { name: 'Cormorant Garamond', value: 'Cormorant Garamond', isSystem: false, category: 'serif' },
  // Cormorant och IBM Plex Serif SÄTTS av Luxury Noir respektive Tokyo Precision
  // men saknades i listan. Fonten laddades (buildGoogleFontsUrl bygger URL:en av
  // vilken familj som helst) — men den syntes inte i FontPicker, så en användare
  // som ändrade rubriktypsnittet i de mallarna kunde inte välja TILLBAKA mallens
  // eget. En ändring utan väg tillbaka. (Cormorant Garamond ovan är en ANNAN
  // familj än Cormorant — därför båda.)
  { name: 'Cormorant', value: 'Cormorant', isSystem: false, category: 'serif' },
  { name: 'IBM Plex Serif', value: 'IBM Plex Serif', isSystem: false, category: 'serif' },
  { name: 'EB Garamond', value: 'EB Garamond', isSystem: false, category: 'serif' },
  { name: 'Bitter', value: 'Bitter', isSystem: false, category: 'serif' },
  { name: 'Source Serif 4', value: 'Source Serif 4', isSystem: false, category: 'serif' },
  { name: 'DM Serif Display', value: 'DM Serif Display', isSystem: false, category: 'serif' },
  { name: 'Noto Serif', value: 'Noto Serif', isSystem: false, category: 'serif' },
  { name: 'Vollkorn', value: 'Vollkorn', isSystem: false, category: 'serif' },
  { name: 'Fraunces', value: 'Fraunces', isSystem: false, category: 'serif' },
  { name: 'Spectral', value: 'Spectral', isSystem: false, category: 'serif' },

  // Google Fonts — Display / Decorative
  { name: 'Oswald', value: 'Oswald', isSystem: false, category: 'display' },
  { name: 'Bebas Neue', value: 'Bebas Neue', isSystem: false, category: 'display' },
  { name: 'Archivo', value: 'Archivo', isSystem: false, category: 'display' },
  { name: 'Archivo Black', value: 'Archivo Black', isSystem: false, category: 'display' },
  { name: 'Anton', value: 'Anton', isSystem: false, category: 'display' },
  { name: 'Abril Fatface', value: 'Abril Fatface', isSystem: false, category: 'display' },
  { name: 'Righteous', value: 'Righteous', isSystem: false, category: 'display' },
  { name: 'Titan One', value: 'Titan One', isSystem: false, category: 'display' },
  { name: 'Fredoka', value: 'Fredoka', isSystem: false, category: 'display' },
  { name: 'Comfortaa', value: 'Comfortaa', isSystem: false, category: 'display' },
  { name: 'Paytone One', value: 'Paytone One', isSystem: false, category: 'display' },
  { name: 'Secular One', value: 'Secular One', isSystem: false, category: 'display' },

  // Google Fonts — Handwriting / Script
  { name: 'Dancing Script', value: 'Dancing Script', isSystem: false, category: 'handwriting' },
  { name: 'Pacifico', value: 'Pacifico', isSystem: false, category: 'handwriting' },
  { name: 'Caveat', value: 'Caveat', isSystem: false, category: 'handwriting' },
  { name: 'Satisfy', value: 'Satisfy', isSystem: false, category: 'handwriting' },
  { name: 'Great Vibes', value: 'Great Vibes', isSystem: false, category: 'handwriting' },
  { name: 'Lobster', value: 'Lobster', isSystem: false, category: 'handwriting' },
  { name: 'Sacramento', value: 'Sacramento', isSystem: false, category: 'handwriting' },
  { name: 'Kalam', value: 'Kalam', isSystem: false, category: 'handwriting' },

  // Google Fonts — Monospace
  { name: 'Roboto Mono', value: 'Roboto Mono', isSystem: false, category: 'monospace' },
  { name: 'Source Code Pro', value: 'Source Code Pro', isSystem: false, category: 'monospace' },
  { name: 'Fira Code', value: 'Fira Code', isSystem: false, category: 'monospace' },
  { name: 'JetBrains Mono', value: 'JetBrains Mono', isSystem: false, category: 'monospace' },
  { name: 'IBM Plex Mono', value: 'IBM Plex Mono', isSystem: false, category: 'monospace' },
  { name: 'Space Mono', value: 'Space Mono', isSystem: false, category: 'monospace' },
];

const SYSTEM_FONTS = new Set(
  FONT_LIST.filter((f) => f.isSystem).map((f) => f.value)
);

function buildGoogleFontsUrl(fontNames) {
  const googleFonts = fontNames.filter((f) => !SYSTEM_FONTS.has(f));
  if (googleFonts.length === 0) return null;
  const families = googleFonts
    .map((f) => `family=${f.replace(/ /g, '+')}:wght@100;200;300;400;500;600;700;800;900`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

// Preload all Google Fonts for dropdown previews
let _preloaded = false;
export function preloadAllFonts() {
  if (_preloaded) return;
  _preloaded = true;
  const googleFonts = FONT_LIST.filter((f) => !f.isSystem);
  const families = googleFonts
    .map((f) => `family=${f.value.replace(/ /g, '+')}:wght@100;200;300;400;500;600;700;800;900`)
    .join('&');
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
}

export default function useGoogleFonts(fontNames) {
  // Depend on the URL STRING, never on the array's identity.
  //
  // The old version keyed the effect on `fontNames` and kept a `prevUrlRef`
  // "nothing changed" short-circuit. Those two combined into a silent killer:
  // CatalogPage rebuilds this array on every render whose `specialPages`
  // changed, so the effect re-ran constantly — the CLEANUP removed the
  // stylesheet, and the body then hit `url === prevUrlRef.current` and returned
  // early WITHOUT putting it back. The catalog's font was requested once, then
  // unloaded for good, and every page fell back to the browser's default serif.
  //
  // Measured before the fix (MutationObserver on <head>, swiss-index fixture):
  // "ADD …family=Archivo…" immediately followed by "REMOVE …", zero Archivo
  // FontFace objects, and the rendered text measuring pixel-identical to serif.
  // A URL-string dep makes the "unchanged" case a no-op by definition, so the
  // short-circuit that caused the bug is no longer needed at all.
  const url = buildGoogleFontsUrl(fontNames);

  useEffect(() => {
    if (!url) return undefined;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    document.head.appendChild(link);
    return () => link.remove();
  }, [url]);
}
