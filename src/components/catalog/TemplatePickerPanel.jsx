import { useEffect, useState, useMemo } from 'react';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import { templateApplyPatch, brandOf } from '../../lib/applyTemplate';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useUserTemplatesStore from '../../store/useUserTemplatesStore';
import SaveAsTemplateModal from './SaveAsTemplateModal';
import TemplateLookToggle from './TemplateLookToggle';
import TemplateDetailModal from './TemplateDetailModal';
import { MiniCatalogPreview, dsToPreviewStyles, templatePreviewStyles, sampleProductsFromTable } from './templatePreview';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import { askConfirm } from '../../lib/ask';

/* Collect all unique Google Fonts used by templates and preload them */
const SYSTEM_FONTS = new Set([
  'Arial', 'Georgia', 'Times New Roman', 'Courier New',
  'Verdana', 'Helvetica', 'Helvetica Neue', 'Trebuchet MS', 'Impact',
]);

// A user template is "full" (whole-catalog) when it carries a catalog snapshot.
const isFull = (t) => t.kind === 'full' || !!t.catalog;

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

// One template card — Direction B chrome (dark/mono/acid), warm-paper preview inside.
function TemplateCard({ tpl, isActive, previewStyles, badge, onApply, onDetails, onDelete, products }) {
  return (
    <div
      className="group"
      // Testets fäste. Etiketten är copy och kan bli en hover-titel i morgon —
      // det var precis så smoke-sviten blev röd 2026-08-27.
      data-template-card={tpl.id}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        border: '1px solid ' + (isActive ? 'var(--accent)' : 'var(--rule)'),
        boxShadow: isActive ? '0 0 0 1px var(--accent), 0 8px 22px -10px rgba(0,0,0,0.5)' : 'none',
        background: 'var(--bg-2)', cursor: 'pointer', transition: 'border-color 0.12s',
      }}
    >
      {/* First click opens the enlarged detail view (Apply lives there) — same
          as the gallery, so the review view is easy to reach. Falls back to a
          direct apply if no detail handler is wired. */}
      <button onClick={() => (onDetails ? onDetails(tpl) : onApply(tpl))} style={{ display: 'block', border: 0, padding: 0, background: 'none', cursor: 'pointer', textAlign: 'left' }}>
        <MiniCatalogPreview styles={previewStyles} products={products} />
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
      {/* full-catalog badge (bottom-left of preview) */}
      {badge && (
        <span className="pl-mono pl-caps" style={{ position: 'absolute', top: 5, left: 5, fontSize: 8, letterSpacing: 1, padding: '1px 5px', background: 'var(--accent)', color: 'var(--bg)', fontWeight: 600 }}>{badge}</span>
      )}
      {/* details (top-left, hover) — nudged right when a badge occupies the corner */}
      {onDetails && (
        <button
          onClick={(e) => { e.stopPropagation(); onDetails(tpl); }}
          title="View details"
          className="pl-mono opacity-0 group-hover:opacity-100"
          style={{ position: 'absolute', top: 5, left: badge ? 44 : 5, width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-2)', background: 'rgba(10,10,12,0.7)', border: '1px solid var(--rule-2)', cursor: 'pointer', transition: 'opacity 0.12s' }}
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
          </svg>
        </button>
      )}
      {/* delete (top-right) — user templates only */}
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

export default function TemplatePickerPanel({ onApply, onApplyFull, onOpenSaveTemplate, documentStyles }) {
  const tr = useT(); // `t` is the template inside the handlers below
  const tableHeaders = useTableStore((s) => s.headers);
  const tableRows = useTableStore((s) => s.rows);
  // Real products so every thumbnail previews YOUR catalog (memo: rows are stable refs).
  const products = useMemo(() => sampleProductsFromTable(tableHeaders, tableRows, 3), [tableHeaders, tableRows]);
  // Active template is the one whose ID is stored in documentStyles, so the
  // "Current" marker survives reloads, route changes, and remounts.
  const activeId = documentStyles?.templateId || null;
  const userTemplates = useUserTemplatesStore((s) => s.templates);
  const hydrate = useUserTemplatesStore((s) => s.hydrate);
  const removeTemplate = useUserTemplatesStore((s) => s.removeTemplate);
  const [showSave, setShowSave] = useState(false); // local fallback when no lifted opener
  const [detail, setDetail] = useState(null); // { tpl, isUser }

  useEffect(() => {
    preloadTemplateFonts();
    hydrate();
  }, [hydrate]);

  const fullTemplates = userTemplates.filter(isFull);
  const styleTemplates = userTemplates.filter((t) => !isFull(t));

  function applyBuiltIn(t) {
    // Samma regel som galleriet: mallen ger formen, varumärket behåller sin
    // identitet (källboken vet vilka fält som ägs). Tom källbok = som förut.
    const profile = useProfileStore.getState();
    const { patch } = templateApplyPatch(t, {
      brand: brandOf(profile),
      current: useCatalogPageStore.getState().documentStyles,
    });
    onApply({ ...patch, templateId: t.id });
  }
  function applyUser(t) {
    if (isFull(t)) {
      // Whole-catalog template — restore pages/order/overrides/style/size.
      onApplyFull?.(t);
    } else {
      // Style theme — already holds the documentStyles shape; merge directly.
      onApply({ ...t.styles, templateId: t.id });
    }
  }
  async function handleDelete(t) {
    if (!(await askConfirm({ title: tr('deleteTemplateConfirm', t.name), confirmLabel: tr('askDelete'), danger: true }))) return;
    removeTemplate(t.id);
  }
  function openSave() {
    if (onOpenSaveTemplate) onOpenSaveTemplate();
    else setShowSave(true);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <TemplateLookToggle />
      {fullTemplates.length > 0 && (
        <div>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Custom templates</div>
          <div className="grid grid-cols-2" style={{ gap: 8 }}>
            {fullTemplates.map((t) => (
              <TemplateCard key={t.id} tpl={t} isActive={activeId === t.id} previewStyles={dsToPreviewStyles(t.styles || t.catalog?.documentStyles)} badge="Full" onApply={applyUser} onDetails={() => setDetail({ tpl: t, isUser: true })} onDelete={handleDelete} products={products} />
            ))}
          </div>
        </div>
      )}

      {styleTemplates.length > 0 && (
        <div>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Your style themes</div>
          <div className="grid grid-cols-2" style={{ gap: 8 }}>
            {styleTemplates.map((t) => (
              <TemplateCard key={t.id} tpl={t} isActive={activeId === t.id} previewStyles={dsToPreviewStyles(t.styles)} onApply={applyUser} onDetails={() => setDetail({ tpl: t, isUser: true })} onDelete={handleDelete} products={products} />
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
            <TemplateCard key={t.id} tpl={t} isActive={activeId === t.id} previewStyles={templatePreviewStyles(t)} onApply={applyBuiltIn} onDetails={() => setDetail({ tpl: t, isUser: false })} products={products} />
          ))}
        </div>
      </div>

      <button onClick={openSave} className="pl-btn pl-btn-line" style={{ width: '100%', justifyContent: 'center', gap: 7, fontSize: 11 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" />
        </svg>
        Save current as template
      </button>

      {showSave && (
        <SaveAsTemplateModal documentStyles={documentStyles} onClose={() => setShowSave(false)} />
      )}
      {detail && (() => {
        // Flip through the SAME group (built-in vs your templates) with the
        // modal's arrows / ←→ keys, wrapping around.
        const list = detail.isUser ? userTemplates : CATALOG_TEMPLATES;
        const idx = list.findIndex((x) => x.id === detail.tpl.id);
        const go = (d) => { if (idx >= 0 && list.length > 1) setDetail({ tpl: list[(idx + d + list.length) % list.length], isUser: detail.isUser }); };
        return (
          <TemplateDetailModal
            template={detail.tpl}
            isUser={detail.isUser}
            products={products}
            onApply={() => { (detail.isUser ? applyUser : applyBuiltIn)(detail.tpl); setDetail(null); }}
            onClose={() => setDetail(null)}
            onPrev={list.length > 1 ? () => go(-1) : undefined}
            onNext={list.length > 1 ? () => go(1) : undefined}
          />
        );
      })()}
    </div>
  );
}
