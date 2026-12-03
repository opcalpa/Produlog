import { useState } from 'react';
import { createPortal } from 'react-dom';
import useUserTemplatesStore from '../../store/useUserTemplatesStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';

// "Save current look as a template" — target: surfaces/save-as-template.html.
// Captures the catalog's current documentStyles (optionally a subset, per the
// include toggles) into a reusable user template. setDocumentStyle merges on
// apply, so a partial capture never breaks a catalog — missing keys keep
// whatever the target catalog already has.

const TYPO_KEYS = [
  'fontFamily', 'fontSize', 'headerFontFamily', 'headerFontSize', 'headerBold',
  'nameFontFamily', 'nameFontSize', 'nameFontWeight', 'nameColor',
  'productNameTransform', 'productNameSpacing',
  'priceFontFamily', 'priceFontSize', 'priceFontWeight', 'priceColor', 'priceLetterSpacing',
  'descFontFamily', 'descFontSize', 'descFontWeight', 'descFontStyle', 'descColor', 'descOpacity',
  // Kortets textgrupp: skalan och uniform-läget ÄR användarens betoning, så en
  // sparad mall ska bära dem — annars tappas de i samma sekund mallen används.
  'cardTextScale', 'cardTextUniform',
];
const COLOR_KEYS = [
  'headerBg', 'headerColor', 'cellColor', 'borderColor',
  'groupHeaderBg', 'groupHeaderColor', 'catalogBgColor', 'accentColor', 'imageBgMode',
];
const LAYOUT_KEYS = [
  'layout', 'cardsPerRow', 'rowGap', 'columnGap', 'sectionSpacing', 'productImageRatio',
  'heroFullBleed', 'cardDensity', 'categoryHeaderStyle', 'tableBorderStyle', 'pageMargin',
  'imageShadow', 'imageStyle', 'cardEyebrow', 'cardRule', 'featuredMode', 'spacing',
  'cardFillColor', 'cardBorderColor', 'cardRadius', 'cardPadding',
];
const GROUPED = new Set([...TYPO_KEYS, ...COLOR_KEYS, ...LAYOUT_KEYS]);

const CATEGORIES = ['Editorial', 'Modern', 'Minimal', 'Industrial', 'Custom'];

function captureStyles(documentStyles, inc) {
  const snap = { ...(documentStyles || {}) };
  delete snap.templateId; // a saved template is its own thing, not a clone marker
  const keep = new Set(Object.keys(snap));
  if (!inc.typography) TYPO_KEYS.forEach((k) => keep.delete(k));
  if (!inc.colors) COLOR_KEYS.forEach((k) => keep.delete(k));
  if (!inc.layout) LAYOUT_KEYS.forEach((k) => keep.delete(k));
  // "Master elements & cover" = everything that isn't typography/colors/layout
  if (!inc.master) Object.keys(snap).forEach((k) => { if (!GROUPED.has(k)) keep.delete(k); });
  const out = {};
  keep.forEach((k) => { out[k] = snap[k]; });
  return out;
}

function Toggle({ on, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      className={'pl-toggle' + (on ? ' on' : '')}
      aria-pressed={on}
      style={{ opacity: disabled ? 0.4 : 1, cursor: disabled ? 'default' : 'pointer', border: 0, background: 'none', padding: 0 }}
    />
  );
}

export default function SaveAsTemplateModal({ documentStyles, size, onClose, onSaved }) {
  const addTemplate = useUserTemplatesStore((s) => s.addTemplate);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Editorial');
  const [scope, setScope] = useState('workspace'); // 'me' | 'workspace'
  const [mode, setMode] = useState('full'); // 'full' (whole catalog) | 'style' (theme only)
  const [inc, setInc] = useState({ typography: true, colors: true, layout: true, master: true });

  function handleSave() {
    const common = {
      name: name.trim() || 'Untitled template',
      description,
      category: (category || 'custom').toLowerCase(),
      scope,
      // Ursprunget följer med ("bygger på Warm Sand"), fast templateId inte gör det.
      basedOn: CATALOG_TEMPLATES.find((x) => x.id === documentStyles?.templateId)?.name || '',
    };
    let tpl;
    if (mode === 'full') {
      // Whole-catalog snapshot: design + structure (never product data). `styles`
      // mirrors documentStyles so the gallery preview/TemplateCard still works.
      const snap = useCatalogPageStore.getState().getCatalogSnapshot();
      // En mall är design, inte urval: ett varumärkes produktfilter (rad-id:n,
      // kategorivärden) betyder inget i ett annat varumärke.
      if (snap?.documentStyles) delete snap.documentStyles.productFilter;
      const catalog = { ...snap, size };
      tpl = addTemplate({ ...common, kind: 'full', catalog, styles: snap.documentStyles, include: null });
    } else {
      const styles = captureStyles(documentStyles, inc);
      tpl = addTemplate({ ...common, kind: 'style', styles, include: inc });
    }
    onSaved?.(tpl);
    onClose?.();
  }

  const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--rule)', fontSize: 12, color: 'var(--fg-2)' };
  const fieldLabel = { fontFamily: 'var(--mono)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', marginBottom: 6 };

  return createPortal(
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 1000 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)' }} />
      <div
        role="dialog"
        aria-label="Save current look as a template"
        style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 720, maxWidth: '92vw', background: 'var(--bg-2)', border: '1px solid var(--rule-2)',
          boxShadow: '0 40px 100px rgba(0,0,0,0.6)', color: 'var(--fg)',
        }}
      >
        {/* head */}
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div>
            <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 4 }}>action</div>
            <div style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 500, letterSpacing: '-0.02em' }}>
              Save current look as a template
            </div>
            <div style={{ fontSize: 12, marginTop: 4, color: 'var(--fg-3)' }}>
              {mode === 'full'
                ? 'Save this catalog’s whole design — pages, layout & style — to reuse on another brand.'
                : 'Your fonts, colors and page-style choices — bottled up. Reusable across catalogs.'}
            </div>
          </div>
          <div style={{ flex: 1 }} />
          <button onClick={onClose} className="pl-btn" style={{ fontSize: 13, color: 'var(--fg-3)', padding: '4px 8px' }}>✕</button>
        </div>

        {/* body */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1px 1fr' }}>
          {/* LEFT — form */}
          <div style={{ padding: 22 }}>
            <div style={{ marginBottom: 16 }}>
              <div style={fieldLabel}>Template name</div>
              <input className="pl-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Maja AW26" style={{ width: '100%' }} />
            </div>
            <div style={{ marginBottom: 16 }}>
              <div style={fieldLabel}>One-line description</div>
              <input className="pl-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Stonewashed linen, italic serif, warm paper" style={{ width: '100%' }} />
            </div>
            <div style={{ marginBottom: 16 }}>
              <div style={fieldLabel}>Category</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {CATEGORIES.map((c) => {
                  const on = category === c;
                  return (
                    <button key={c} type="button" onClick={() => setCategory(c)} className="pl-chip"
                      style={on ? { borderColor: 'var(--accent)', color: 'var(--accent)', background: 'rgba(212,237,31,0.08)' } : undefined}>
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div style={fieldLabel}>Visible to</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[['me', 'Only me'], ['workspace', 'My workspace']].map(([id, label]) => {
                  const on = scope === id;
                  return (
                    <button key={id} type="button" onClick={() => setScope(id)} className="pl-btn pl-btn-line"
                      style={{ flex: 1, justifyContent: 'center', ...(on ? { background: 'var(--bg-3)', borderColor: 'var(--accent)', color: 'var(--accent)' } : {}) }}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--rule)' }} />

          {/* RIGHT — what gets captured */}
          <div style={{ padding: 22 }}>
            <div style={{ ...fieldLabel, marginBottom: 8 }}>What to save</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
              {[['full', 'Whole catalog'], ['style', 'Style theme']].map(([id, label]) => {
                const on = mode === id;
                return (
                  <button key={id} type="button" onClick={() => setMode(id)} className="pl-btn pl-btn-line"
                    style={{ flex: 1, justifyContent: 'center', ...(on ? { background: 'var(--bg-3)', borderColor: 'var(--accent)', color: 'var(--accent)' } : {}) }}>
                    {label}
                  </button>
                );
              })}
            </div>

            {mode === 'full' ? (
              <>
                <div style={{ ...fieldLabel, marginBottom: 10 }}>Includes</div>
                {['Pages & order', 'Cover & special pages', 'Layout & spacing', 'Typography & colors'].map((label) => (
                  <div key={label} style={{ ...row, color: 'var(--fg-2)' }}>
                    <span>{label}</span>
                    <span style={{ color: 'var(--accent)', fontSize: 13 }}>✓</span>
                  </div>
                ))}
                <div className="pl-mono" style={{ fontSize: 9, lineHeight: 1.5, marginTop: 14, color: 'var(--fg-4)' }}>
                  Reuse this whole catalog design on another brand. Product data, your real
                  photos and brand text stay with the catalog — not the template.
                </div>
              </>
            ) : (
              <>
                <div style={{ ...fieldLabel, marginBottom: 10 }}>This style theme will include</div>
                <div style={row}>
                  <span>Typography (3 roles)</span>
                  <Toggle on={inc.typography} onClick={() => setInc((s) => ({ ...s, typography: !s.typography }))} />
                </div>
                <div style={row}>
                  <span>Colors &amp; palette</span>
                  <Toggle on={inc.colors} onClick={() => setInc((s) => ({ ...s, colors: !s.colors }))} />
                </div>
                <div style={row}>
                  <span>Layout &amp; spacing</span>
                  <Toggle on={inc.layout} onClick={() => setInc((s) => ({ ...s, layout: !s.layout }))} />
                </div>
                <div style={{ ...row, borderBottom: 'none' }}>
                  <span>Master elements &amp; cover</span>
                  <Toggle on={inc.master} onClick={() => setInc((s) => ({ ...s, master: !s.master }))} />
                </div>
                <div className="pl-mono" style={{ fontSize: 9, lineHeight: 1.5, marginTop: 14, color: 'var(--fg-4)' }}>
                  Style only — fonts, colors and page-style choices. Product data, photos
                  and copy stay with the catalog.
                </div>
              </>
            )}
          </div>
        </div>

        {/* footer */}
        <div style={{ padding: '16px 22px', borderTop: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg)' }}>
          <div className="pl-mono pl-caps" style={{ flex: 1, fontSize: 9, color: 'var(--fg-3)' }}>
            captured from current catalog
          </div>
          <button onClick={onClose} className="pl-btn pl-btn-line pl-btn-caps" style={{ fontSize: 10 }}>Cancel</button>
          <button onClick={handleSave} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10 }}>Save template</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
