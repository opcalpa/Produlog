import { useState, useMemo, useEffect } from 'react';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import { templateApplyPatch } from '../../lib/applyTemplate';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { resolveTemplateCardFields } from '../../lib/templateCardFields';
import DesignInspector from './DesignInspector';
import TemplateDetailModal from './TemplateDetailModal';
import { TemplateCoverPreview, TemplateDnaStrip, sampleProductsFromTable } from './templatePreview';

// Full-page, pre-editor "New catalog" gallery (B5). Target:
// surfaces/templates.html. The in-editor TemplatePickerPanel only
// switches styles mid-edit; this is the up-front "start from a layout"
// flow. Uses the real CATALOG_TEMPLATES (7) — no fabricated catalog —
// and the same apply path the picker uses (setDocumentStyle of the
// mapped styles), then drops into the editor.

// Style taxonomy for the filter rail. Categorising existing, already-
// designed templates (not inventing premium visuals — that gate is
// about new template aesthetics, not a filter facet).
const STYLE_OF = {
  'nordic-minimal': 'minimal',
  'aesop-clean': 'minimal',
  'tokyo-precision': 'industrial',
  'rayon-pro': 'industrial',
  'editorial-red': 'editorial',
  'luxury-noir': 'editorial',
  'warm-sand': 'modern',
};
const CATEGORIES = [
  { id: 'all', label: 'All templates' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'modern', label: 'Modern' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'industrial', label: 'Industrial' },
];

export default function TemplatesGallery({ workspaceName, onUseTemplate, onBlank, onCancel }) {
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('popular');
  const [applying, setApplying] = useState(null);
  const [showInspector, setShowInspector] = useState(false);
  const [detail, setDetail] = useState(null);

  // Real products for the card previews — the gallery shows YOUR catalog in
  // seven design systems, not placeholder copy.
  const products = useMemo(() => sampleProductsFromTable(headers, rows, 3), [headers, rows]);

  useEffect(() => {
    // Preload template heading/body fonts so the editor opens styled.
    const fonts = new Set();
    CATALOG_TEMPLATES.forEach((t) => {
      if (t.styles?.fontFamily) fonts.add(t.styles.fontFamily);
      if (t.styles?.headingFont) fonts.add(t.styles.headingFont);
    });
    if (fonts.size === 0) return;
    const href = 'https://fonts.googleapis.com/css2?' +
      [...fonts].map((f) => `family=${f.replace(/ /g, '+')}:wght@300;400;500;600;700`).join('&') +
      '&display=swap';
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  const filtered = useMemo(() => {
    let r = CATALOG_TEMPLATES.slice();
    if (cat !== 'all') r = r.filter((t) => STYLE_OF[t.id] === cat);
    return r;
  }, [cat]);

  function use(t) {
    setApplying(t.id);
    // Mallen bär FORMEN, varumärket sin IDENTITET. Utan detta skrev varje
    // mallbyte över papper, accent och typsnitt — och en användare som just
    // importerat sin butik tappade avläsningen i samma stund hon bläddrade.
    const profile = useProfileStore.getState();
    const { patch } = templateApplyPatch(t, {
      brand: { colors: profile.brandColors, fieldSources: profile.brandFieldSources },
      current: useCatalogPageStore.getState().documentStyles,
    });
    setDocumentStyle(patch);
    // Samma regel som i editorn: mallen skriver sitt fältval in i Product
    // info-kryssrutorna, så panelen förklarar det man ser. Här finns ingen
    // ångra-historik (vi är före editorn), men det är också ett medvetet
    // "börja från den här mallen" — inget att ångra bort.
    const cols = resolveTemplateCardFields(
      t,
      useTableStore.getState().headers,
      useUiPrefsStore.getState().catalogSelectedColumns,
    );
    if (cols) useUiPrefsStore.getState().setPref('catalogSelectedColumns', cols);
    onUseTemplate?.(t);
  }

  return (
    <div className="pl-root" style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Top bar */}
      <div style={{ minHeight: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
          <span style={{ width: 24, height: 24, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700 }}>P</span>
          <div className="pl-mono" style={{ fontSize: 11 }}>
            <div className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>workspace</div>
            <div>{workspaceName || 'Workspace'}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px', flex: 1 }}>
          <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-2)' }}>Catalogs</span>
          <span style={{ color: 'var(--fg-4)' }}>/</span>
          <span className="pl-mono pl-acid" style={{ fontSize: 11 }}>New catalog</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', padding: '0 12px' }}>
          <button onClick={onCancel} className="pl-mono pl-caps" style={{ fontSize: 10, padding: '6px 12px', background: 'transparent', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', cursor: 'pointer' }}>Cancel</button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Filter rail */}
        <aside style={{ width: 230, flexShrink: 0, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', padding: '24px 18px', overflow: 'auto' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 12 }}>Style</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 28 }}>
            {CATEGORIES.map((c) => {
              const n = c.id === 'all' ? CATALOG_TEMPLATES.length : CATALOG_TEMPLATES.filter((t) => STYLE_OF[t.id] === c.id).length;
              const on = cat === c.id;
              return (
                <button key={c.id} onClick={() => setCat(c.id)} style={{ padding: '8px 10px', textAlign: 'left', cursor: 'pointer', border: 0, borderLeft: '2px solid ' + (on ? 'var(--accent)' : 'transparent'), background: on ? 'rgba(212,237,31,0.06)' : 'transparent', color: on ? 'var(--accent)' : 'var(--fg-2)', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {c.label}
                  <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>{n}</span>
                </button>
              );
            })}
          </div>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 12 }}>Quick start</div>
          <button onClick={onBlank} className="pl-mono" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: 10, fontSize: 12, background: 'transparent', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', cursor: 'pointer' }}>
            <span style={{ width: 22, height: 22, background: 'var(--bg-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--rule-2)' }}>+</span>
            Start blank
          </button>
          <button onClick={() => setShowInspector(true)} className="pl-mono" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: 10, marginTop: 8, fontSize: 12, background: 'rgba(212,237,31,0.06)', border: '1px solid var(--accent)', color: 'var(--accent)', cursor: 'pointer' }}>
            <span style={{ width: 22, height: 22, background: 'var(--bg-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--accent)' }}>✦</span>
            Design from inspiration
          </button>
        </aside>

        {/* Main */}
        <main style={{ flex: 1, minWidth: 0, overflow: 'auto' }}>
          <div style={{ padding: '40px 40px 24px', borderBottom: '1px solid var(--rule)' }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 16 }}>§ Templates · {filtered.length} matching</div>
            <h1 className="pl-display" style={{ fontSize: 44, margin: '0 0 14px', fontWeight: 700, letterSpacing: '-0.03em' }}>
              Start with a <span className="pl-acid">layout</span> that already works.
            </h1>
            <p style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.5, margin: '0 0 22px', maxWidth: 620, color: 'var(--fg-2)' }}>
              Each template is a complete catalog system — type, colour, image treatment, page rhythm. Pick one, your data flows in, edit to the pixel later.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>Sort</span>
              <div style={{ display: 'flex' }}>
                {[['popular', 'Popular'], ['name', 'A–Z']].map(([id, label]) => (
                  <button key={id} onClick={() => setSort(id)} className="pl-mono pl-caps" style={{ fontSize: 10, padding: '5px 10px', cursor: 'pointer', border: '1px solid ' + (sort === id ? 'var(--accent)' : 'var(--rule-2)'), background: sort === id ? 'rgba(212,237,31,0.08)' : 'transparent', color: sort === id ? 'var(--accent)' : 'var(--fg-3)' }}>{label}</button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ padding: '24px 40px 80px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(248px, 1fr))', gap: 26 }}>
              {(sort === 'name' ? [...filtered].sort((a, b) => a.name.localeCompare(b.name)) : filtered).map((t) => (
                <div key={t.id}>
                  {/* Cover is the hero — click opens the design-DNA detail view */}
                  <button
                    onClick={() => setDetail(t)}
                    aria-label={`View ${t.name} details`}
                    style={{ all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', aspectRatio: '3 / 4', position: 'relative', overflow: 'hidden', border: '1px solid var(--rule)', boxShadow: '0 14px 30px -10px rgba(0,0,0,0.45)', marginBottom: 12, cursor: 'pointer', transition: 'border-color .15s, transform .15s' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--rule)'; e.currentTarget.style.transform = 'none'; }}
                  >
                    <TemplateCoverPreview template={t} products={products} />
                  </button>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span className="pl-display" style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>{t.name}</span>
                    <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{STYLE_OF[t.id]}</span>
                    <span style={{ flex: 1 }} />
                    <button
                      onClick={() => use(t)}
                      disabled={applying === t.id}
                      className="pl-mono pl-caps"
                      style={{ fontSize: 9.5, padding: '4px 9px', background: 'transparent', border: '1px solid var(--rule-2)', color: 'var(--accent)', cursor: 'pointer', flexShrink: 0 }}
                    >
                      {applying === t.id ? 'Opening…' : 'Use this →'}
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 3, lineHeight: 1.4 }}>{t.description}</div>
                  <TemplateDnaStrip template={t} />
                </div>
              ))}

              {/* Blank */}
              <div style={{ cursor: 'pointer' }} onClick={onBlank}>
                <div style={{ aspectRatio: '3 / 4', background: 'var(--bg-2)', border: '1.5px dashed var(--rule-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 12 }}>
                  <span style={{ width: 46, height: 46, border: '1.5px solid var(--fg-4)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: 'var(--fg-3)' }}>+</span>
                  <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>Start blank</span>
                </div>
                <div className="pl-display" style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>Empty canvas</div>
                <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginTop: 2 }}>Build your own from scratch</div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {showInspector && (
        <DesignInspector
          onApply={(styles) => { setDocumentStyle(styles); onUseTemplate?.(); }}
          onClose={() => setShowInspector(false)}
        />
      )}

      {detail && (() => {
        // Arrows / ←→ keys flip through the currently VISIBLE (filtered + sorted)
        // list, so browsing matches what the gallery shows.
        const visible = sort === 'name' ? [...filtered].sort((a, b) => a.name.localeCompare(b.name)) : filtered;
        const idx = visible.findIndex((x) => x.id === detail.id);
        const go = (d) => { if (idx >= 0 && visible.length > 1) setDetail(visible[(idx + d + visible.length) % visible.length]); };
        return (
          <TemplateDetailModal
            template={detail}
            products={products}
            onApply={() => { use(detail); setDetail(null); }}
            onClose={() => setDetail(null)}
            onPrev={visible.length > 1 ? () => go(-1) : undefined}
            onNext={visible.length > 1 ? () => go(1) : undefined}
          />
        );
      })()}
    </div>
  );
}
