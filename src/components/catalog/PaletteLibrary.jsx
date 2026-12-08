import { useState } from 'react';
import { CURATED_PALETTES } from '../../data/palettes';
import { mapPaletteToTemplate, paletteStrategyOf } from '../../lib/paletteMapping';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { CHROME_HEAD } from './panelControls';
import useProfileStore from '../../store/useProfileStore';
import { fieldOfPaletteName } from '../../lib/brandSources';
import { followBrandColours } from '../../lib/followBrand';
import { takeUndoSnapshot } from '../../lib/undoBus';
import { useT } from '../../i18n/useI18n';

// Curated palettes you can try on the current template in one click. Same smart,
// contrast-guarded engine as "Apply brand colors" — the only difference is the
// colours come from our curated set instead of the user's own. Lets you run
// through 6–7 combinations on one template and keep the one you like; revert to
// the template's own colours anytime.
export default function PaletteLibrary({ documentStyles, onDocumentStyleChange }) {
  const t = useT();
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

  // "Gör till mina färger": paletten blir varumärkets (det är bara där den ändrar varumärket).
  const active = CURATED_PALETTES.find((p) => p.id === activeId) || null;
  const makeMine = () => {
    if (!active) return;
    takeUndoSnapshot();
    const ps = useProfileStore.getState();
    const names = (ps.brandColors || []).map((c) => c.name);
    ps.setBrandColors(active.colors.map((hex, i) => ({ name: names[i] || `Color ${i + 1}`, hex })));
    for (const c of ps.brandColors || []) { const f = fieldOfPaletteName(c.name); if (f) ps.claimBrandField(f); }
    followBrandColours();
  };

  const revert = () => {
    if (!currentTemplate) return;
    onDocumentStyleChange(mapTemplateToDocumentStyles(currentTemplate));
    setActiveId(null);
  };

  return (
    <div>
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 6px' }} data-palette-library-title>{t('plTryTitle')}</div>
      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 6px' }}>{t('plTryHint')}</p>
      {/* How this template maps a palette (Fas 2 strategy) — the "why" behind
          the result, straight from the shared strategy descriptor. */}
      <div
        className="pl-mono"
        title={t(`plStratDesc_${strategy.key}`) || strategy.desc}
        style={{ fontSize: 9, color: 'var(--fg-3)', margin: '0 0 8px', padding: '5px 7px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', lineHeight: 1.5 }}
      >
        <span style={{ color: 'var(--accent)' }}>{t('plMapping')}: {t(`plStrat_${strategy.key}`) || strategy.label}</span>
        <span style={{ color: 'var(--fg-4)' }}> — {t(`plStratDesc_${strategy.key}`) || strategy.desc}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {currentTemplate && (
          <button
            onClick={revert}
            title={t('plTemplateDefaultTitle')}
            className="pl-mono pl-caps"
            style={{ gridColumn: '1 / -1', fontSize: 9, padding: '6px 8px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px dashed var(--rule-2)' }}
          >
            {t('elTemplateDefault')}
          </button>
        )}
        {CURATED_PALETTES.map((p) => {
          const active = activeId === p.id;
          return (
            <button
              key={p.id}
              onClick={() => applyPalette(p)}
              title={t('plTryOne', p.name)}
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
      {active && (
        <button type="button" onClick={makeMine} data-palette-make-mine className="pl-mono pl-caps w-full"
          style={{ marginTop: 6, fontSize: 9, padding: '6px 8px', cursor: 'pointer', background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)' }}>
          {t('plMakeMine', active.name)}
        </button>
      )}
    </div>
  );
}
