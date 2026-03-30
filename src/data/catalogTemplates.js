/**
 * Catalog Templates — Art Director Approved
 *
 * Design principles:
 * - Typography hierarchy: clear contrast between heading and body
 * - Font pairing: serif + sans-serif or complementary weights
 * - Color restraint: max 2-3 colors, purposeful use
 * - Whitespace as design element
 * - Grid consistency
 */

export const CATALOG_TEMPLATES = [
  // 1. SCANDINAVIAN MINIMAL — Acne Studios, COS, Arket
  {
    id: 'scandi-minimal',
    name: 'Scandinavian',
    description: 'Clean lines, generous whitespace, understated elegance',
    styles: {
      fontFamily: 'Inter',
      headingFont: 'Inter',
      fontSize: 9,
      headingSize: 11,
      color: '#3d3d3d',
      headingColor: '#1a1a1a',
      bgColor: '#ffffff',
      accentColor: '#1a1a1a',
      tableBorderColor: '#e8e8e6',
      tableHeaderBg: '#ffffff',
      tableHeaderColor: '#999999',
      tableStripeBg: '#ffffff',
      spacing: 'relaxed',
      imageStyle: 'square',
    },
  },

  // 2. EDITORIAL LUXURY — Celine, The Row, Bottega
  {
    id: 'editorial-luxury',
    name: 'Editorial',
    description: 'Serif typography, high contrast, fashion-forward',
    styles: {
      fontFamily: 'Cormorant Garamond',
      headingFont: 'Playfair Display',
      fontSize: 10,
      headingSize: 16,
      color: '#2c2c2c',
      headingColor: '#111111',
      bgColor: '#fffdf8',
      accentColor: '#8a7d6b',
      tableBorderColor: '#e0dbd3',
      tableHeaderBg: '#fffdf8',
      tableHeaderColor: '#8a7d6b',
      tableStripeBg: '#fffdf8',
      spacing: 'relaxed',
      imageStyle: 'square',
    },
  },

  // 3. SWISS GRID — Functional, structured, Helvetica-driven
  {
    id: 'swiss-grid',
    name: 'Swiss Grid',
    description: 'Structured precision, strong hierarchy, no decoration',
    styles: {
      fontFamily: 'Helvetica Neue',
      headingFont: 'Helvetica Neue',
      fontSize: 9,
      headingSize: 11,
      color: '#333333',
      headingColor: '#000000',
      bgColor: '#ffffff',
      accentColor: '#ff0000',
      tableBorderColor: '#cccccc',
      tableHeaderBg: '#000000',
      tableHeaderColor: '#ffffff',
      tableStripeBg: '#f8f8f8',
      spacing: 'normal',
      imageStyle: 'square',
    },
  },

  // 4. WARM ORGANIC — Aesop, Le Labo, Byredo
  {
    id: 'warm-organic',
    name: 'Organic',
    description: 'Warm earth tones, natural feel, artisanal quality',
    styles: {
      fontFamily: 'Libre Baskerville',
      headingFont: 'EB Garamond',
      fontSize: 9,
      headingSize: 14,
      color: '#4a3f35',
      headingColor: '#2d2418',
      bgColor: '#f6f1eb',
      accentColor: '#8b6f4e',
      tableBorderColor: '#d9cfc2',
      tableHeaderBg: '#f6f1eb',
      tableHeaderColor: '#8b6f4e',
      tableStripeBg: '#f0e9df',
      spacing: 'relaxed',
      imageStyle: 'square',
    },
  },

  // 5. DARK STUDIO — Luxury tech, Tom Ford, Saint Laurent
  {
    id: 'dark-studio',
    name: 'Dark Studio',
    description: 'Dark backdrop, gold accents, cinematic presence',
    styles: {
      fontFamily: 'Inter',
      headingFont: 'Bebas Neue',
      fontSize: 9,
      headingSize: 16,
      color: '#a0a0a0',
      headingColor: '#c9a96e',
      bgColor: '#1a1a1a',
      accentColor: '#c9a96e',
      tableBorderColor: '#2a2a2a',
      tableHeaderBg: '#111111',
      tableHeaderColor: '#c9a96e',
      tableStripeBg: '#1f1f1f',
      spacing: 'normal',
      imageStyle: 'square',
    },
  },

  // 6. SOFT CONTEMPORARY — Glossier, Goop, Kinfolk
  {
    id: 'soft-contemporary',
    name: 'Soft',
    description: 'Blush tones, rounded edges, approachable luxury',
    styles: {
      fontFamily: 'DM Sans',
      headingFont: 'Quicksand',
      fontSize: 9,
      headingSize: 13,
      color: '#5c5047',
      headingColor: '#2d2621',
      bgColor: '#faf8f6',
      accentColor: '#c4907c',
      tableBorderColor: '#ebe3db',
      tableHeaderBg: '#f3ece6',
      tableHeaderColor: '#8b7d73',
      tableStripeBg: '#faf8f6',
      spacing: 'relaxed',
      imageStyle: 'rounded',
    },
  },

  // 7. MONOCHROME BOLD — Rick Owens, Comme des Garçons
  {
    id: 'monochrome-bold',
    name: 'Monochrome',
    description: 'Pure black and white, maximum impact, zero distraction',
    styles: {
      fontFamily: 'Space Grotesk',
      headingFont: 'Archivo Black',
      fontSize: 8,
      headingSize: 14,
      color: '#000000',
      headingColor: '#000000',
      bgColor: '#ffffff',
      accentColor: '#000000',
      tableBorderColor: '#000000',
      tableHeaderBg: '#000000',
      tableHeaderColor: '#ffffff',
      tableStripeBg: '#ffffff',
      spacing: 'compact',
      imageStyle: 'square',
    },
  },

  // 8. COASTAL BLUE — Marine-inspired, clean, fresh
  {
    id: 'coastal-blue',
    name: 'Coastal',
    description: 'Ocean blue palette, breezy typography, natural light',
    styles: {
      fontFamily: 'Lora',
      headingFont: 'Playfair Display',
      fontSize: 9,
      headingSize: 13,
      color: '#3d4f5f',
      headingColor: '#1a3044',
      bgColor: '#f8fbfd',
      accentColor: '#2c6e8a',
      tableBorderColor: '#d4e2ec',
      tableHeaderBg: '#2c6e8a',
      tableHeaderColor: '#ffffff',
      tableStripeBg: '#f0f6fa',
      spacing: 'normal',
      imageStyle: 'square',
    },
  },

  // 9. TERRACOTTA — Mediterranean, warm, architectural
  {
    id: 'terracotta',
    name: 'Terracotta',
    description: 'Warm clay tones, Mediterranean warmth, tactile quality',
    styles: {
      fontFamily: 'DM Sans',
      headingFont: 'DM Serif Display',
      fontSize: 9,
      headingSize: 14,
      color: '#5a4438',
      headingColor: '#3d261a',
      bgColor: '#faf5f0',
      accentColor: '#c4704a',
      tableBorderColor: '#e0d0c0',
      tableHeaderBg: '#c4704a',
      tableHeaderColor: '#ffffff',
      tableStripeBg: '#f5ede5',
      spacing: 'normal',
      imageStyle: 'square',
    },
  },

  // 10. FOREST GREEN — Sustainable, premium, nature
  {
    id: 'forest-green',
    name: 'Forest',
    description: 'Deep greens, natural tones, sustainable luxury feel',
    styles: {
      fontFamily: 'Source Serif 4',
      headingFont: 'Fraunces',
      fontSize: 9,
      headingSize: 14,
      color: '#3a4a3a',
      headingColor: '#1a2e1a',
      bgColor: '#f5f7f4',
      accentColor: '#2d5a3d',
      tableBorderColor: '#c8d4c0',
      tableHeaderBg: '#2d5a3d',
      tableHeaderColor: '#f0f5ee',
      tableStripeBg: '#eef2ec',
      spacing: 'normal',
      imageStyle: 'square',
    },
  },
];

/**
 * Maps a catalog template's styles to the documentStyles keys used by the store.
 */
export function mapTemplateToDocumentStyles(template) {
  const s = template.styles;

  const spacingMap = { compact: 14, normal: 20, relaxed: 28 };
  const pageMargin = spacingMap[s.spacing] ?? 20;

  return {
    fontFamily: s.fontFamily,
    fontSize: s.fontSize,
    headerFontFamily: s.headingFont,
    headerFontSize: s.headingSize,
    headerBold: true,
    headerBg: s.tableHeaderBg,
    headerColor: s.tableHeaderColor,
    cellColor: s.color,
    borderColor: s.tableBorderColor,
    groupHeaderBg: s.accentColor,
    groupHeaderColor: s.bgColor === '#ffffff' || s.bgColor === '#fffdf8' || s.bgColor === '#f8fbfd' ? '#ffffff' : s.headingColor,
    pageMargin,
  };
}
