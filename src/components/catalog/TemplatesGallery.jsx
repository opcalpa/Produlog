import { useState, useMemo, useEffect } from 'react';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import DesignInspector from './DesignInspector';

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

function CoverPreview({ t }) {
  const s = t.styles || {};
  const paper = s.catalogBgColor || s.bgColor || '#ffffff';
  const ink = s.headingColor || '#1a1a1a';
  const accent = s.accentColor || '#1a1a1a';
  const headFont = s.headingFont || s.fontFamily || 'serif';
  return (
    <div style={{ position: 'absolute', inset: 0, background: paper, color: ink, padding: '18px 16px', display: 'flex', flexDirection: 'column' }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 8, letterSpacing: '0.16em', opacity: 0.55, textTransform: 'uppercase' }}>Collection 2026</span>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: `'${headFont}', serif`, fontSize: 30, fontWeight: 500, lineHeight: 0.95, letterSpacing: '-0.03em' }}>{t.name}</div>
      <div style={{ fontSize: 9, fontWeight: 300, marginTop: 8, color: accent, lineHeight: 1.4 }}>{t.description}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 7, opacity: 0.4, letterSpacing: '0.15em', textTransform: 'uppercase' }}>{t.name}</span>
        <span style={{ width: 18, height: 18, background: accent }} />
      </div>
    </div>
  );
}

export default function TemplatesGallery({ workspaceName, onUseTemplate, onBlank, onCancel }) {
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('popular');
  const [applying, setApplying] = useState(null);
  const [showInspector, setShowInspector] = useState(false);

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
  }, [cat, sort]);

  function use(t) {
    setApplying(t.id);
    setDocumentStyle(mapTemplateToDocumentStyles(t));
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
                <div key={t.id} style={{ cursor: 'pointer' }}>
                  <div style={{ aspectRatio: '3 / 4', position: 'relative', overflow: 'hidden', border: '1px solid var(--rule)', boxShadow: '0 14px 30px -10px rgba(0,0,0,0.45)', marginBottom: 12 }}>
                    <CoverPreview t={t} />
                    <button
                      onClick={() => use(t)}
                      disabled={applying === t.id}
                      className="pl-mono pl-caps"
                      style={{ position: 'absolute', bottom: 12, left: 12, right: 12, fontSize: 10, padding: '9px 10px', background: 'var(--accent)', color: 'var(--bg)', border: 0, fontWeight: 600, cursor: 'pointer' }}
                    >
                      {applying === t.id ? 'Opening…' : 'Use this →'}
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <span className="pl-display" style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>{t.name}</span>
                    <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{STYLE_OF[t.id]}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 2, lineHeight: 1.4 }}>{t.description}</div>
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
    </div>
  );
}
