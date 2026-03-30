import { useState, useEffect } from 'react';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';

/* Collect all unique Google Fonts used by templates and preload them */
const SYSTEM_FONTS = new Set([
  'Arial', 'Georgia', 'Times New Roman', 'Courier New',
  'Verdana', 'Helvetica', 'Helvetica Neue', 'Trebuchet MS', 'Impact',
]);

function preloadTemplateFonts() {
  const fonts = new Set();
  CATALOG_TEMPLATES.forEach((t) => {
    if (!SYSTEM_FONTS.has(t.styles.fontFamily)) fonts.add(t.styles.fontFamily);
    if (!SYSTEM_FONTS.has(t.styles.headingFont)) fonts.add(t.styles.headingFont);
  });
  if (fonts.size === 0) return;
  const families = [...fonts]
    .map((f) => `family=${f.replace(/ /g, '+')}:wght@300;400;500;600;700;800;900`)
    .join('&');
  const id = 'template-picker-fonts';
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
}

/* Mini catalog page preview — renders actual fonts, colors, layout */
function MiniCatalogPreview({ styles: s }) {
  const isDark = isDarkColor(s.bgColor);
  const imgBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const imgIcon = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)';
  const borderRadius = s.imageStyle === 'rounded' ? '3px' : '1px';

  return (
    <div
      className="w-full relative overflow-hidden"
      style={{
        backgroundColor: s.bgColor,
        aspectRatio: '3 / 4',
        padding: '10px 9px 8px',
      }}
    >
      {/* Heading */}
      <div
        style={{
          fontFamily: `"${s.headingFont}", serif`,
          fontSize: '11px',
          fontWeight: 700,
          color: s.headingColor,
          letterSpacing: s.headingFont === 'Bebas Neue' ? '1.5px' : s.headingFont === 'Archivo Black' ? '0.5px' : '-0.01em',
          lineHeight: 1.1,
          marginBottom: '6px',
          textTransform: s.headingFont === 'Bebas Neue' || s.headingFont === 'Archivo Black' ? 'uppercase' : 'none',
        }}
      >
        Collection
      </div>

      {/* Thin accent line */}
      <div
        style={{
          height: '1.5px',
          width: '18px',
          backgroundColor: s.accentColor,
          marginBottom: '6px',
          borderRadius: '1px',
        }}
      />

      {/* Table header row */}
      <div
        className="flex items-center gap-1"
        style={{
          backgroundColor: s.tableHeaderBg,
          border: `0.5px solid ${s.tableBorderColor}`,
          borderRadius: '1.5px',
          padding: '2px 3px',
          marginBottom: '2px',
        }}
      >
        <div style={{ width: '8px' }} />
        <div
          style={{
            fontFamily: `"${s.fontFamily}", sans-serif`,
            fontSize: '5px',
            fontWeight: 600,
            color: s.tableHeaderColor,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            flex: 1,
          }}
        >
          Product
        </div>
        <div
          style={{
            fontFamily: `"${s.fontFamily}", sans-serif`,
            fontSize: '5px',
            fontWeight: 600,
            color: s.tableHeaderColor,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            width: '22px',
            textAlign: 'right',
          }}
        >
          Price
        </div>
      </div>

      {/* Product rows */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-1"
          style={{
            backgroundColor: i % 2 === 1 ? s.tableStripeBg : 'transparent',
            borderLeft: `0.5px solid ${s.tableBorderColor}`,
            borderRight: `0.5px solid ${s.tableBorderColor}`,
            borderBottom: `0.5px solid ${s.tableBorderColor}`,
            padding: '2.5px 3px',
          }}
        >
          {/* Mini image placeholder */}
          <div
            style={{
              width: '8px',
              height: '8px',
              backgroundColor: imgBg,
              borderRadius,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '4px',
                height: '3px',
                borderRadius: '0.5px',
                backgroundColor: imgIcon,
              }}
            />
          </div>
          {/* Product name */}
          <div
            style={{
              fontFamily: `"${s.fontFamily}", sans-serif`,
              fontSize: '5px',
              color: s.color,
              flex: 1,
              lineHeight: 1.2,
            }}
          >
            {['Silk Blazer', 'Linen Trouser', 'Knit Sweater'][i]}
          </div>
          {/* Price */}
          <div
            style={{
              fontFamily: `"${s.fontFamily}", sans-serif`,
              fontSize: '5px',
              color: s.color,
              opacity: 0.7,
              width: '22px',
              textAlign: 'right',
            }}
          >
            {['€890', '€420', '€340'][i]}
          </div>
        </div>
      ))}

      {/* Bottom brand accent bar */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: '2.5px',
          backgroundColor: s.accentColor,
          opacity: 0.8,
        }}
      />
    </div>
  );
}

function isDarkColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

export default function TemplatePickerPanel({ onApply, documentStyles }) {
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    preloadTemplateFonts();
  }, []);

  function handleApply(template) {
    setActiveId(template.id);
    const mapped = mapTemplateToDocumentStyles(template);
    onApply(mapped);
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {CATALOG_TEMPLATES.map((t) => {
        const isActive = activeId === t.id;
        return (
          <button
            key={t.id}
            onClick={() => handleApply(t)}
            className={`group relative flex flex-col rounded-xl overflow-hidden text-left transition-all duration-200 ${
              isActive
                ? 'ring-2 ring-indigo-500 shadow-lg scale-[1.02]'
                : 'ring-1 ring-gray-200 hover:ring-gray-300 hover:shadow-md'
            }`}
            style={{ transformOrigin: 'center' }}
          >
            {/* Rich mini catalog preview */}
            <MiniCatalogPreview styles={t.styles} />

            {/* Template info */}
            <div className="px-2.5 py-2 bg-white flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[11px] font-semibold leading-tight ${
                    isActive ? 'text-indigo-700' : 'text-gray-800'
                  }`}
                >
                  {t.name}
                </span>
                {isActive && (
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-indigo-500 flex-shrink-0"
                  >
                    <path
                      d="M20 6L9 17l-5-5"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
              <span className="text-[10px] text-gray-400 leading-snug line-clamp-2">
                {t.description}
              </span>
            </div>

            {/* Hover overlay */}
            <div className="absolute inset-0 bg-indigo-500/0 group-hover:bg-indigo-500/[0.03] transition-colors pointer-events-none rounded-xl" />
          </button>
        );
      })}
    </div>
  );
}
