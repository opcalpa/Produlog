import { createPortal } from 'react-dom';
import { MiniCatalogPreview, dsToPreviewStyles } from './templatePreview';

// Per-template detail view (target: surfaces/template-detail.html, round-2).
// Preview + system inspection + a SINGLE, undoable "Apply" — no Try / Replace /
// Duplicate (the apply path snapshots for undo and fires the "applied · undo"
// toast). Rendered as a modal rather than a route to keep it additive.

function titleCase(v) {
  if (v == null || v === '') return '—';
  return String(v).replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function Spec({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 11, color: 'var(--fg-2)', padding: '5px 0', borderBottom: '1px solid var(--rule)' }}>
      <span>{label}</span>
      <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{value}</span>
    </div>
  );
}

export default function TemplateDetailModal({ template, isUser = false, onApply, onClose }) {
  const raw = template.styles || {};
  const preview = isUser ? dsToPreviewStyles(raw) : raw;

  const headingFont = preview.headingFont || preview.fontFamily || 'serif';
  const bodyFont = preview.fontFamily || 'sans-serif';
  const swatches = [
    ['Paper', preview.catalogBgColor || preview.bgColor],
    ['Heading', preview.headingColor],
    ['Body', preview.color],
    ['Accent', preview.accentColor],
    ['Rule', preview.tableBorderColor],
  ].filter(([, c]) => !!c);

  const sectionHeader = { fontFamily: 'var(--mono)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', marginBottom: 10 };

  return createPortal(
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 1050 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)' }} />
      <div
        role="dialog"
        aria-label={`Template: ${template.name}`}
        style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 880, maxWidth: '94vw', maxHeight: '88vh', display: 'flex', flexDirection: 'column',
          background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 100px rgba(0,0,0,0.6)', color: 'var(--fg)',
        }}
      >
        {/* head */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderBottom: '1px solid var(--rule)', flexShrink: 0 }}>
          <button onClick={onClose} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>← Templates</button>
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>/ {isUser ? 'Your templates' : titleCase(template.category || 'built-in')} / {template.name}</span>
          <span style={{ flex: 1 }} />
          <button onClick={onClose} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>Cancel</button>
          <button onClick={onApply} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10 }}>Apply template →</button>
        </div>

        {/* body */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', minHeight: 0, flex: 1 }}>
          {/* LEFT — hero + preview */}
          <div style={{ padding: '26px 30px', overflow: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 6, flexWrap: 'wrap' }}>
              <div className="pl-display" style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em' }}>{template.name}</div>
              {!isUser && <span className="pl-chip">{titleCase(template.category || 'template')}</span>}
              {isUser && <span className="pl-chip" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>Your template</span>}
            </div>
            {template.description && (
              <div style={{ fontSize: 13, color: 'var(--fg-2)', lineHeight: 1.5, maxWidth: 520, marginBottom: 24 }}>{template.description}</div>
            )}
            {/* big preview on dark, like a page on the canvas */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 4px' }}>
              <div style={{ width: 300, boxShadow: '0 20px 50px rgba(0,0,0,0.45)', border: '1px solid var(--rule)' }}>
                <MiniCatalogPreview styles={preview} />
              </div>
            </div>
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', textAlign: 'center', marginTop: 10 }}>
              live preview · your data flows into this layout when applied
            </div>
          </div>

          {/* RIGHT — system inspection */}
          <div style={{ background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', padding: '22px 18px', overflow: 'auto' }}>
            <div style={sectionHeader}>Typography</div>
            <div style={{ fontFamily: `"${headingFont}", serif`, fontSize: 28, lineHeight: 1, marginBottom: 4 }}>{template.name}</div>
            <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>Heading · {headingFont}</div>
            <div style={{ fontFamily: `"${bodyFont}", sans-serif`, fontSize: 12, marginBottom: 2 }}>Stonewashed linen, heavyweight</div>
            <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 22 }}>Body · {bodyFont}</div>

            <div style={sectionHeader}>Color</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 22 }}>
              {swatches.map(([name, c]) => (
                <div key={name} title={`${name} · ${c}`} style={{ width: 26, height: 26, background: c, border: '1px solid var(--rule-2)' }} />
              ))}
            </div>

            <div style={sectionHeader}>Settings</div>
            <div style={{ marginBottom: 20 }}>
              <Spec label="Layout" value={titleCase(raw.layout)} />
              {raw.cardsPerRow != null && <Spec label="Cards per row" value={raw.cardsPerRow} />}
              <Spec label="Category header" value={titleCase(raw.categoryHeaderStyle)} />
              <Spec label="Border style" value={titleCase(raw.tableBorderStyle)} />
              {raw.productImageRatio && <Spec label="Image ratio" value={raw.productImageRatio} />}
            </div>

            <div style={sectionHeader}>Apply</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button onClick={onApply} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10, justifyContent: 'center' }}>Apply template</button>
              <button onClick={onClose} className="pl-btn pl-btn-line pl-btn-caps" style={{ fontSize: 10, justifyContent: 'center' }}>Cancel</button>
            </div>
            <div className="pl-mono" style={{ fontSize: 9, lineHeight: 1.6, marginTop: 12, color: 'var(--fg-4)' }}>
              Applying replaces the current catalog's design (your data stays). A single, undoable action — ⌘Z reverts.
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
