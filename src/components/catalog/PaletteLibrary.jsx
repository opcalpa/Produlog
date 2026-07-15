import { useState } from 'react';
import { CURATED_PALETTES } from '../../data/palettes';
import { mapPaletteToTemplate, paletteStrategyOf } from '../../lib/paletteMapping';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { CHROME_HEAD } from './panelControls';

// Curated palettes you can try on the current template in one click. Same smart,
// contrast-guarded engine as "Apply brand colors" — the only difference is the
// colours come from our curated set instead of the user's own. Lets you run
// through 6–7 combinations on one template and keep the one you like; revert to
// the template's own colours anytime.
export default function PaletteLibrary({ documentStyles, onDocumentStyleChange }) {
  const [activeId, setActiveId] = useState(null);
  const currentTemplate = CATALOG_TEMPLATES.find((t) => t.id === documentStyles?.templateId) || null;
  // The active mapping strategy (Fas 2) — shown so the user sees WHY palettes
  // land the way they do on THIS template. Reads the same descriptor an agent would.
  const strategy = paletteStrategyOf(currentTemplate?.styles || documentStyles || {});

  const applyPalette = (p) => {
    const anchors = currentTemplate?.styles || documentStyles || {};
    const { patch } = mapPaletteToTemplate(p.colors, anchors);
    if (Object.keys(patch).length) { onDocumentStyleChange(patch); setActiveId(p.id); }
  };

  const revert = () => {
    if (!currentTemplate) return;
    onDocumentStyleChange(mapTemplateToDocumentStyles(currentTemplate));
    setActiveId(null);
  };

  return (
    <div>
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 6px' }}>Palette Library</div>
      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 6px' }}>
        Try a curated palette on this template — click to preview, contrast-safe. Revert anytime.
      </p>
      {/* How this template maps a palette (Fas 2 strategy) — the "why" behind
          the result, straight from the shared strategy descriptor. */}
      <div
        className="pl-mono"
        title={strategy.desc}
        style={{ fontSize: 9, color: 'var(--fg-3)', margin: '0 0 8px', padding: '5px 7px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', lineHeight: 1.5 }}
      >
        <span style={{ color: 'var(--accent)' }}>Mappning: {strategy.label}</span>
        <span style={{ color: 'var(--fg-4)' }}> — {strategy.desc}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {currentTemplate && (
          <button
            onClick={revert}
            title="Restore the template's original colours"
            className="pl-mono pl-caps"
            style={{ gridColumn: '1 / -1', fontSize: 9, padding: '6px 8px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px dashed var(--rule-2)' }}
          >
            Template default
          </button>
        )}
        {CURATED_PALETTES.map((p) => {
          const active = activeId === p.id;
          return (
            <button
              key={p.id}
              onClick={() => applyPalette(p)}
              title={`Apply ${p.name}`}
              style={{
                display: 'flex', flexDirection: 'column', gap: 4, padding: 6, cursor: 'pointer',
                background: 'var(--bg-3)', textAlign: 'left',
                border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
              }}
            >
              <span style={{ display: 'flex', height: 16, borderRadius: 2, overflow: 'hidden' }}>
                {p.colors.map((c, i) => <span key={i} style={{ flex: 1, background: c }} />)}
              </span>
              <span className="pl-mono" style={{ fontSize: 9, color: active ? 'var(--accent)' : 'var(--fg-2)' }}>{p.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
