/* Page-chrome + divider body panels for the catalog Inspector. Extracted
   verbatim from EditorInspector.jsx — no behaviour change. */

import useCatalogPageStore from '../../../store/useCatalogPageStore';
import ColorField from '../ColorField';
import CoverDivider, { DIVIDER_VARIANTS, normalizeDividerVariant } from '../CoverDivider';
import LayoutPanel from '../LayoutPanel';
import DocumentStylePanel from '../DocumentStylePanel';
import {
  ROW, LABEL, FIELD, CHROME_HEAD,
  ChromeSlider, ChromeToggle, ChromeSeg, ChromeColor, ChromeText,
} from '../panelControls';

// "Page" object — clicking empty page area. One home for every page-wide
// spacing field: edge margin + the gaps between products + category spacing.
export function PageBody({ onSnapshot, layoutProps }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* Layout — moved here from the old left "Layout" panel. Clicking a
            product page is now the one place to set catalog-wide product
            presentation: grid mode, lifestyle image, colour swatches, grouping.
            Same LayoutPanel component (panelControls primitives) → zero drift. */}
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Layout</div>
        <LayoutPanel
          documentStyles={ds}
          onDocumentStyleChange={set}
          categoryColumns={layoutProps?.categoryColumns || []}
          groupBy={layoutProps?.groupBy}
          onGroupByChange={layoutProps?.onGroupByChange}
        />

        {/* Product styling (Fas 2) — image treatment, spacing & table colours
            for product pages, moved out of the left "Typography" panel. Catalog-
            wide base fonts + page bg stay in the left "Global" home (cascade
            root); these are the product-surface overrides. */}
        <div style={{ marginTop: 8 }}>
          <DocumentStylePanel scope="product" documentStyles={ds} onDocumentStyleChange={set} />
        </div>

        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 12, lineHeight: 1.5 }}>
          Catalog-wide product pages. Base fonts & page background live in the left Global menu; click a single product image to size just that one.
        </div>
      </div>
    </div>
  );
}

const ALIGN_OPTS = [
  { value: 'left', label: '◧', title: 'Left' },
  { value: 'center', label: '▣', title: 'Center' },
  { value: 'right', label: '◨', title: 'Right' },
];

export function PageHeaderBody({ onSnapshot }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <ChromeToggle label="Show" on={!!ds.showHeader} onChange={(v) => set({ showHeader: v })} />
        <ChromeToggle label="Logo" on={!!ds.headerLogoEnabled} onChange={(v) => set({ headerLogoEnabled: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Content</div>
        <ChromeText label="Text" value={ds.headerContent} placeholder="Header text…"
          onChange={(v) => set({ headerContent: v })} />
        <ChromeSeg label="Align" value={ds.headerLayout || 'center'}
          options={[...ALIGN_OPTS, { value: 'space-between', label: '⇿', title: 'Space between' }]}
          onChange={(v) => set({ headerLayout: v })} />
        <ChromeColor label="Text color" value={ds.pageHeaderColor || ds.pageElementColor || '#9ca3af'}
          onChange={(v) => set({ pageHeaderColor: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Rule</div>
        <ChromeToggle label="Line" on={ds.headerRule !== false} onChange={(v) => set({ headerRule: v })} />
        {ds.headerRule !== false && (
          <ChromeColor label="Line color" value={ds.headerRuleColor || '#e5e7eb'}
            onChange={(v) => set({ headerRuleColor: v })} />
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Box</div>
        <ChromeSlider label="Height" value={ds.headerHeight ?? 24} min={12} max={72}
          onChange={(v) => set({ headerHeight: v })} />
        <ChromeSlider label="Offset" value={ds.headerOffset ?? 4} min={0} max={40}
          onChange={(v) => set({ headerOffset: v })} />
      </div>
    </div>
  );
}

export function PageFooterBody({ onSnapshot }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <ChromeToggle label="Show" on={!!ds.showFooter} onChange={(v) => set({ showFooter: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Content</div>
        <ChromeText label="Text" value={ds.footerContent} placeholder="Footer text…"
          onChange={(v) => set({ footerContent: v })} />
        <ChromeSeg label="Align" value={ds.footerLayout || 'center'} options={ALIGN_OPTS}
          onChange={(v) => set({ footerLayout: v })} />
        <ChromeColor label="Text color" value={ds.pageFooterColor || ds.pageElementColor || '#9ca3af'}
          onChange={(v) => set({ pageFooterColor: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Rule</div>
        <ChromeToggle label="Line" on={ds.footerRule !== false} onChange={(v) => set({ footerRule: v })} />
        {ds.footerRule !== false && (
          <ChromeColor label="Line color" value={ds.footerRuleColor || '#e5e7eb'}
            onChange={(v) => set({ footerRuleColor: v })} />
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Box</div>
        <ChromeSlider label="Height" value={ds.footerHeight ?? 24} min={12} max={72}
          onChange={(v) => set({ footerHeight: v })} />
        <ChromeSlider label="Offset" value={ds.footerOffset ?? 4} min={0} max={40}
          onChange={(v) => set({ footerOffset: v })} />
      </div>
    </div>
  );
}

export function PageNumberBody({ onSnapshot }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <ChromeToggle label="Show" on={!!ds.showPageNumbers} onChange={(v) => set({ showPageNumbers: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Placement</div>
        <ChromeSeg label="Position" value={ds.pageNumberPosition || 'bottom-center'}
          options={[
            { value: 'bottom-left', label: '◧', title: 'Left' },
            { value: 'bottom-center', label: '▣', title: 'Center' },
            { value: 'bottom-right', label: '◨', title: 'Right' },
          ]}
          onChange={(v) => set({ pageNumberPosition: v })} />
        <ChromeSeg label="Format" value={ds.pageNumberFormat || 'plain'}
          options={[
            { value: 'plain', label: '1' },
            { value: 'dash', label: '—1—' },
            { value: 'of-total', label: '1/5' },
          ]}
          onChange={(v) => set({ pageNumberFormat: v })} />
        <ChromeSlider label="Offset" value={ds.pageNumberOffset ?? 8} min={0} max={40}
          onChange={(v) => set({ pageNumberOffset: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Style</div>
        <ChromeColor label="Text color" value={ds.pageNumberColor || ds.pageElementColor || '#9ca3af'}
          onChange={(v) => set({ pageNumberColor: v })} />
      </div>
    </div>
  );
}

// Format controls for the Divider — now a SHARED object type (like Title).
// GLOBAL scope writes documentStyles.divider{Color,Thickness,Length} → every
// divider in the catalog. OVERRIDE ("Just this") writes the rule keys onto the
// selected divider's override entry. Legacy per-page values still render as a
// fallback (resolveDividerStyle) so older catalogs are unaffected. Presence
// (show/hide) stays per-page — that's a page choice, not the type's style.
const DIVIDER_DEFAULTS = { color: '#cbd5e1', thickness: 2, length: 54 };
export function DividerBody({ single, scope, onSnapshot }) {
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const isOverride = scope === 'override';
  const ov = overrides[single.id]?.overrides || {};

  // Effective values shown for the active scope. Global = catalog style (post
  // template fallback); override = the just-this value on top of global.
  const gColor = ds.dividerColor ?? DIVIDER_DEFAULTS.color;
  const gThickness = ds.dividerThickness ?? DIVIDER_DEFAULTS.thickness;
  const gLength = ds.dividerLength ?? DIVIDER_DEFAULTS.length;
  const color = isOverride ? (ov.ruleColor ?? gColor) : gColor;
  const thickness = isOverride ? (ov.ruleThickness ?? gThickness) : gThickness;
  const length = isOverride ? (ov.ruleWidth ?? gLength) : gLength;

  const set = (patch) => {
    onSnapshot?.();
    if (isOverride) {
      // Map the global key names to the rule-* override keys the renderers read.
      const o = {};
      if ('dividerColor' in patch) o.ruleColor = patch.dividerColor;
      if ('dividerThickness' in patch) o.ruleThickness = patch.dividerThickness;
      if ('dividerLength' in patch) o.ruleWidth = patch.dividerLength;
      setOverride(single.id, 'coverDivider', o);
    } else {
      setDocumentStyle(patch);
    }
  };

  return (
    <div style={{ padding: '14px 16px' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Divider</div>
      {/* Form picker — the divider is a form object: pick its character
          (line / tapered / dot / dashed…). Catalog-wide (renderers read
          ds.coverAccent). Swatches preview the real form in the current
          divider colour on a paper chip so the choice is honest. */}
      <div style={{ marginBottom: 14 }}>
        <span style={{ ...LABEL, display: 'block', marginBottom: 8 }}>FORM</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {DIVIDER_VARIANTS.map((v) => {
            const active = normalizeDividerVariant(ds.coverAccent) === v.id;
            return (
              <button
                key={v.id}
                type="button"
                title={v.label}
                onClick={() => { onSnapshot?.(); setDocumentStyle({ coverAccent: v.id }); }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  height: 34, padding: '0 8px', cursor: 'pointer', borderRadius: 3,
                  background: '#efe9df',
                  border: '1.5px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                  outline: active ? '1px solid var(--accent)' : 'none',
                }}
              >
                <CoverDivider variant={v.id} color={color} thickness={2} length={38} />
              </button>
            );
          })}
        </div>
      </div>
      <div style={ROW}>
        <span style={LABEL}>COLOR</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <ColorField value={color} onChange={(hex) => set({ dividerColor: hex })} title="Divider color" />
          <input type="text" value={color} onChange={(e) => set({ dividerColor: e.target.value })} style={FIELD} />
        </div>
      </div>
      <div style={ROW}>
        <span style={LABEL}>THICKNESS</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={1} max={8} value={thickness} onChange={(e) => set({ dividerThickness: Number(e.target.value) })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 28, textAlign: 'right' }}>{thickness}px</span>
        </div>
      </div>
      <div style={ROW}>
        <span style={LABEL}>LENGTH</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={16} max={800} value={Math.min(length, 800)} onChange={(e) => set({ dividerLength: Number(e.target.value) })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 32, textAlign: 'right' }}>{length}px</span>
        </div>
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 4, lineHeight: 1.5 }}>
        {isOverride
          ? 'Colour, thickness & length override just this one; the form is catalog-wide.'
          : 'One divider form & style across the whole catalog. Forms scale with thickness.'}
      </div>
    </div>
  );
}
