import { useEffect, useState } from 'react';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import useUserTemplatesStore from '../../store/useUserTemplatesStore';
import SaveAsTemplateModal from './SaveAsTemplateModal';

/* Collect all unique Google Fonts used by templates and preload them */
const SYSTEM_FONTS = new Set([
  'Arial', 'Georgia', 'Times New Roman', 'Courier New',
  'Verdana', 'Helvetica', 'Helvetica Neue', 'Trebuchet MS', 'Impact',
]);

function preloadTemplateFonts() {
  const fonts = new Set();
  CATALOG_TEMPLATES.forEach((t) => {
    const s = t.styles;
    [s.fontFamily, s.headingFont, s.nameFontFamily, s.priceFontFamily, s.descFontFamily].forEach(
      (f) => f && !SYSTEM_FONTS.has(f) && fonts.add(f),
    );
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

function isDarkColor(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

// User templates store the converted documentStyles shape, but MiniCatalogPreview
// expects the CATALOG_TEMPLATES "styles" shape. Adapt for the thumbnail.
function dsToPreviewStyles(ds = {}) {
  return {
    bgColor: ds.catalogBgColor || ds.bgColor || '#ffffff',
    catalogBgColor: ds.catalogBgColor || ds.bgColor || '#ffffff',
    headingFont: ds.headerFontFamily || ds.fontFamily || 'serif',
    headingColor: ds.headerColor || ds.groupHeaderColor || ds.cellColor || '#1a1a1a',
    accentColor: ds.groupHeaderBg || ds.accentColor || ds.headerColor || '#1a1a1a',
    fontFamily: ds.fontFamily || 'sans-serif',
    tableHeaderBg: ds.headerBg || ds.catalogBgColor || '#ffffff',
    tableHeaderColor: ds.headerColor || '#666666',
    tableStripeBg: ds.tableStripeBg || ds.catalogBgColor || '#ffffff',
    tableBorderColor: ds.borderColor || '#e5e5e5',
    tableBorderStyle: ds.tableBorderStyle || 'cells',
    color: ds.cellColor || '#333333',
    nameFontFamily: ds.nameFontFamily, nameFontWeight: ds.nameFontWeight, nameColor: ds.nameColor,
    priceFontFamily: ds.priceFontFamily, priceFontWeight: ds.priceFontWeight, priceColor: ds.priceColor,
    productNameTransform: ds.productNameTransform,
    productImageRatio: ds.productImageRatio,
    rowGap: ds.rowGap,
  };
}

function MiniCatalogPreview({ styles: s }) {
  const isDark = isDarkColor(s.bgColor);
  const imgBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const imgIcon = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)';
  const noBorders = s.tableBorderStyle === 'none';
  const borderVal = noBorders ? 'none' : `0.5px solid ${s.tableBorderColor}`;
  const nameFont = s.nameFontFamily || s.fontFamily;
  const priceFont = s.priceFontFamily || s.fontFamily;
  const nameWeight = s.nameFontWeight || '600';
  const priceWeight = s.priceFontWeight || '400';
  const nameColor = s.nameColor || s.color;
  const priceColor = s.priceColor || s.color;
  const nameTransform = s.productNameTransform && s.productNameTransform !== 'none' ? s.productNameTransform : 'none';
  const gap = s.rowGap ? `${Math.max(1, Math.round(s.rowGap / 6))}px` : '2px';

  return (
    <div className="w-full relative overflow-hidden" style={{ backgroundColor: s.catalogBgColor || s.bgColor, aspectRatio: '3 / 4', padding: '10px 9px 8px' }}>
      <div style={{ fontFamily: `"${s.headingFont}", serif`, fontSize: '11px', fontWeight: 700, color: s.headingColor, letterSpacing: s.headingFont === 'Bebas Neue' ? '1.5px' : '-0.01em', lineHeight: 1.1, marginBottom: '6px', textTransform: s.headingFont === 'Bebas Neue' ? 'uppercase' : 'none' }}>
        Collection
      </div>
      <div style={{ height: '1.5px', width: '18px', backgroundColor: s.accentColor, marginBottom: '6px', borderRadius: '1px' }} />
      {!noBorders && (
        <div className="flex items-center gap-1" style={{ backgroundColor: s.tableHeaderBg, border: borderVal, borderRadius: '1.5px', padding: '2px 3px', marginBottom: gap }}>
          <div style={{ width: '8px' }} />
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, letterSpacing: '0.04em', textTransform: 'uppercase', flex: 1 }}>Product</div>
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, letterSpacing: '0.04em', textTransform: 'uppercase', width: '22px', textAlign: 'right' }}>Price</div>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-1" style={{ backgroundColor: i % 2 === 1 ? s.tableStripeBg : 'transparent', borderLeft: noBorders ? 'none' : borderVal, borderRight: noBorders ? 'none' : borderVal, borderBottom: noBorders ? 'none' : borderVal, padding: '2.5px 3px' }}>
            <div style={{ width: s.productImageRatio === '3:4' ? '7px' : '8px', height: s.productImageRatio === '3:4' ? '9px' : '8px', backgroundColor: imgBg, borderRadius: '1px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '4px', height: '3px', borderRadius: '0.5px', backgroundColor: imgIcon }} />
            </div>
            <div style={{ fontFamily: `"${nameFont}", sans-serif`, fontSize: '5px', fontWeight: nameWeight, color: nameColor, textTransform: nameTransform, flex: 1, lineHeight: 1.2 }}>
              {['Silk Blazer', 'Linen Trouser', 'Knit Sweater'][i]}
            </div>
            <div style={{ fontFamily: `"${priceFont}", sans-serif`, fontSize: '5px', fontWeight: priceWeight, color: priceColor, opacity: 0.8, width: '22px', textAlign: 'right', fontFeatureSettings: '"tnum"' }}>
              {['€890', '€420', '€340'][i]}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 right-0" style={{ height: '2.5px', backgroundColor: s.accentColor, opacity: 0.8 }} />
    </div>
  );
}

// One template card — Direction B chrome (dark/mono/acid), warm-paper preview inside.
function TemplateCard({ tpl, isActive, previewStyles, onApply, onDelete }) {
  return (
    <div
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        border: '1px solid ' + (isActive ? 'var(--accent)' : 'var(--rule)'),
        boxShadow: isActive ? '0 0 0 1px var(--accent), 0 8px 22px -10px rgba(0,0,0,0.5)' : 'none',
        background: 'var(--bg-2)', cursor: 'pointer', transition: 'border-color 0.12s',
      }}
    >
      <button onClick={() => onApply(tpl)} style={{ display: 'block', border: 0, padding: 0, background: 'none', cursor: 'pointer', textAlign: 'left' }}>
        <MiniCatalogPreview styles={previewStyles} />
      </button>
      <div style={{ padding: '7px 9px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.1, color: isActive ? 'var(--accent)' : 'var(--fg)' }}>{tpl.name}</span>
          {isActive && (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{ color: 'var(--accent)', flexShrink: 0 }}>
              <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
        {tpl.description && (
          <span style={{ fontSize: 10, color: 'var(--fg-3)', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{tpl.description}</span>
        )}
      </div>
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(tpl); }}
          title="Delete template"
          className="pl-mono"
          style={{ position: 'absolute', top: 5, right: 5, width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, lineHeight: 1, color: 'var(--fg-2)', background: 'rgba(10,10,12,0.7)', border: '1px solid var(--rule-2)', cursor: 'pointer' }}
        >✕</button>
      )}
    </div>
  );
}

export default function TemplatePickerPanel({ onApply, documentStyles }) {
  // Active template is the one whose ID is stored in documentStyles, so the
  // "Current" marker survives reloads, route changes, and remounts.
  const activeId = documentStyles?.templateId || null;
  const userTemplates = useUserTemplatesStore((s) => s.templates);
  const hydrate = useUserTemplatesStore((s) => s.hydrate);
  const removeTemplate = useUserTemplatesStore((s) => s.removeTemplate);
  const [showSave, setShowSave] = useState(false);

  useEffect(() => {
    preloadTemplateFonts();
    hydrate();
  }, [hydrate]);

  function applyBuiltIn(t) {
    const mapped = mapTemplateToDocumentStyles(t);
    onApply({ ...mapped, templateId: t.id });
  }
  function applyUser(t) {
    // User templates already hold the documentStyles shape — apply directly.
    onApply({ ...t.styles, templateId: t.id });
  }
  function handleDelete(t) {
    if (typeof window !== 'undefined' && !window.confirm(`Delete template "${t.name}"?`)) return;
    removeTemplate(t.id);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {userTemplates.length > 0 && (
        <div>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Your templates</div>
          <div className="grid grid-cols-2" style={{ gap: 8 }}>
            {userTemplates.map((t) => (
              <TemplateCard key={t.id} tpl={t} isActive={activeId === t.id} previewStyles={dsToPreviewStyles(t.styles)} onApply={applyUser} onDelete={handleDelete} />
            ))}
          </div>
        </div>
      )}

      <div>
        {userTemplates.length > 0 && (
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Built-in</div>
        )}
        <div className="grid grid-cols-2" style={{ gap: 8 }}>
          {CATALOG_TEMPLATES.map((t) => (
            <TemplateCard key={t.id} tpl={t} isActive={activeId === t.id} previewStyles={t.styles} onApply={applyBuiltIn} />
          ))}
        </div>
      </div>

      <button onClick={() => setShowSave(true)} className="pl-btn pl-btn-line" style={{ width: '100%', justifyContent: 'center', gap: 7, fontSize: 11 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" />
        </svg>
        Save current as template
      </button>

      {showSave && (
        <SaveAsTemplateModal documentStyles={documentStyles} onClose={() => setShowSave(false)} />
      )}
    </div>
  );
}
