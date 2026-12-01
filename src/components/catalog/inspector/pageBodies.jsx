/* Page-chrome + divider body panels for the catalog Inspector. Extracted
   verbatim from EditorInspector.jsx — no behaviour change. */

import useCatalogPageStore from '../../../store/useCatalogPageStore';
import { useT } from '../../../i18n/useI18n';
import ColorField from '../ColorField';
import CoverDivider, { DIVIDER_VARIANTS, normalizeDividerVariant } from '../CoverDivider';
import LayoutPanel from '../LayoutPanel';
import DocumentStylePanel from '../DocumentStylePanel';
import {
  ROW, LABEL, FIELD, CHROME_HEAD,
  ChromeSlider, ChromeToggle, ChromeSeg, ChromeColor, ChromeText, HintMark,
} from '../panelControls';
import { headerRuleInk } from '../CategoryHeader';
import { CardTextGroup } from './elementBodies';
import PagePartsList from './PagePartsList';
import { setPart } from '../../../lib/pageParts';

// "Page" object — clicking empty page area. One home for every page-wide
// spacing field: edge margin + the gaps between products + category spacing.
export function PageBody({ onSnapshot, layoutProps }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* Delar på sidan först: det man letar efter när något försvunnit
            (kort find-the-setting-anywhere). */}
        <PagePartsList scope="product" />
        {/* Kort catalog-text-size-global: all product texts larger or smaller at once, the
            same group (and keys) as a product text's "Alla", reachable without first
            selecting a card. Works in cards AND table. */}
        <CardTextGroup
          scope="global"
          ds={ds}
          ov={{}}
          setDs={(patch) => setDocumentStyle(patch)}
          setOv={() => {}}
          onSnapshot={onSnapshot}
          clearBoth={() => { onSnapshot?.(); setDocumentStyle({ cardTextScale: null, cardTextUniform: null }); }}
        />
        {/* Layout — moved here from the old left "Layout" panel. Clicking a
            product page is now the one place to set catalog-wide product
            presentation: grid mode, lifestyle image, colour swatches, grouping.
            LayoutPanel's own sections are now collapsible StyleGroups (its first
            group is labelled "Layout"), so no separate static header here. */}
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

        <div style={{ textAlign: 'right', marginTop: 10 }}>
          <HintMark text={t('inspHelpProductPages')} />
        </div>
      </div>
    </div>
  );
}

const alignOpts = (t) => [
  { value: 'left', label: '◧', title: t('alignLeft') },
  { value: 'center', label: '▣', title: t('alignCenter') },
  { value: 'right', label: '◨', title: t('alignRight') },
];

export function PageHeaderBody({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <ChromeToggle label={t('s3Show')} on={!!ds.showHeader} onChange={(v) => setPart('header', v, { t })} />
        <ChromeToggle label={t('s3Logo')} on={!!ds.headerLogoEnabled} onChange={(v) => set({ headerLogoEnabled: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Content')}</div>
        <ChromeText label={t('s3Text')} value={ds.headerContent} placeholder={t('pgHeaderText')}
          onChange={(v) => set({ headerContent: v })} />
        <ChromeSeg label={t('s3Align')} value={ds.headerLayout || 'center'}
          options={[...alignOpts(t), { value: 'space-between', label: '⇿', title: t('pgSpaceBetween') }]}
          onChange={(v) => set({ headerLayout: v })} />
        {/* `headerLogoPosition` sattes i catalogDefaults sedan länge men lästes
            ingenstans — en död nyckel (Handarbetsgrinden). Den betyder nu det
            enda den kan betyda när sidhuvudet bär två saker: vilken som står
            först. Visas bara när loggan faktiskt är på, annars styr den inget. */}
        {ds.headerLogoEnabled && (
          <ChromeSeg label={t('s3Logo')} value={ds.headerLogoPosition === 'right' ? 'right' : 'left'}
            options={[
              { value: 'left', label: '◧', title: t('alignLeft') },
              { value: 'right', label: '◨', title: t('alignRight') },
            ]}
            onChange={(v) => set({ headerLogoPosition: v })} />
        )}
        <ChromeColor label={t('s3TextColor')} value={ds.pageHeaderColor || ds.pageElementColor || '#9ca3af'}
          onChange={(v) => set({ pageHeaderColor: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Rule')}</div>
        <ChromeToggle label={t('s3Line')} on={ds.headerRule !== false} onChange={(v) => set({ headerRule: v })} />
        {ds.headerRule !== false && (
          <ChromeColor label={t('pgLineColor')} value={headerRuleInk(ds)}
            onChange={(v) => set({ headerRuleColor: v })} />
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Box')}</div>
        <ChromeSlider label={t('s3Height')} value={ds.headerHeight ?? 24} min={12} max={72}
          onChange={(v) => set({ headerHeight: v })} />
        <ChromeSlider label={t('s3Offset')} value={ds.headerOffset ?? 4} min={0} max={40}
          onChange={(v) => set({ headerOffset: v })} />
      </div>
    </div>
  );
}

export function PageFooterBody({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <ChromeToggle label={t('s3Show')} on={!!ds.showFooter} onChange={(v) => setPart('footer', v, { t })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Content')}</div>
        <ChromeText label={t('s3Text')} value={ds.footerContent} placeholder={t('pgFooterText')}
          onChange={(v) => set({ footerContent: v })} />
        <ChromeSeg label={t('s3Align')} value={ds.footerLayout || 'center'} options={alignOpts(t)}
          onChange={(v) => set({ footerLayout: v })} />
        <ChromeColor label={t('s3TextColor')} value={ds.pageFooterColor || ds.pageElementColor || '#9ca3af'}
          onChange={(v) => set({ pageFooterColor: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Rule')}</div>
        <ChromeToggle label={t('s3Line')} on={ds.footerRule !== false} onChange={(v) => set({ footerRule: v })} />
        {ds.footerRule !== false && (
          <ChromeColor label={t('pgLineColor')} value={ds.footerRuleColor || '#e5e7eb'}
            onChange={(v) => set({ footerRuleColor: v })} />
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Box')}</div>
        <ChromeSlider label={t('s3Height')} value={ds.footerHeight ?? 24} min={12} max={72}
          onChange={(v) => set({ footerHeight: v })} />
        <ChromeSlider label={t('s3Offset')} value={ds.footerOffset ?? 4} min={0} max={40}
          onChange={(v) => set({ footerOffset: v })} />
      </div>
    </div>
  );
}

export function PageNumberBody({ onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const set = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <ChromeToggle label={t('s3Show')} on={!!ds.showPageNumbers} onChange={(v) => setPart('pageNumber', v, { t })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Placement')}</div>
        <ChromeSeg label={t('s3Position')} value={ds.pageNumberPosition || 'bottom-center'}
          options={[
            { value: 'bottom-left', label: '◧', title: t('alignLeft') },
            { value: 'bottom-center', label: '▣', title: t('alignCenter') },
            { value: 'bottom-right', label: '◨', title: t('alignRight') },
          ]}
          onChange={(v) => set({ pageNumberPosition: v })} />
        <ChromeSeg label={t('s3Format')} value={ds.pageNumberFormat || 'plain'}
          options={[
            { value: 'plain', label: '1' },
            { value: 'dash', label: '—1—' },
            { value: 'of-total', label: '1/5' },
          ]}
          onChange={(v) => set({ pageNumberFormat: v })} />
        <ChromeSlider label={t('s3Offset')} value={ds.pageNumberOffset ?? 8} min={0} max={40}
          onChange={(v) => set({ pageNumberOffset: v })} />
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Style')}</div>
        <ChromeColor label={t('s3TextColor')} value={ds.pageNumberColor || ds.pageElementColor || '#9ca3af'}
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
  const t = useT();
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
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('s3Divider')}</div>
      {/* Form picker — the divider is a form object: pick its character
          (line / tapered / dot / dashed…). Catalog-wide (renderers read
          ds.coverAccent). Swatches preview the real form in the current
          divider colour on a paper chip so the choice is honest. */}
      <div style={{ marginBottom: 14 }}>
        <span style={{ ...LABEL, display: 'block', marginBottom: 8 }}>{t('pgFormCaps')}</span>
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
        <span className="pl-mono pl-caps" style={LABEL}>{t('pgColorCaps')}</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <ColorField value={color} onChange={(hex) => set({ dividerColor: hex })} title={t('pgDividerColor')} />
          <input type="text" value={color} onChange={(e) => set({ dividerColor: e.target.value })} style={FIELD} />
        </div>
      </div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('pgThicknessCaps')}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={1} max={8} value={thickness} onChange={(e) => set({ dividerThickness: Number(e.target.value) })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 28, textAlign: 'right' }}>{thickness}px</span>
        </div>
      </div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('pgLengthCaps')}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={16} max={800} value={Math.min(length, 800)} onChange={(e) => set({ dividerLength: Number(e.target.value) })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 32, textAlign: 'right' }}>{length}px</span>
        </div>
      </div>
      <div style={{ textAlign: 'right', marginTop: 2 }}>
        <HintMark text={isOverride ? t('pgDividerOverrideHint') : t('pgDividerGlobalHint')} />
      </div>
    </div>
  );
}

// The small rule under the product name on minimal cards — its own object
// type (role productRule), separate from the cover Divider so their global
// styles don't fight (a 54px cover rule would swallow a 32px card rule).
// GLOBAL writes ds.cardRule{Color,Thickness,Length,Opacity} → every card;
// OVERRIDE writes plain CSS onto the selected rule's override entry.
const CARD_RULE_DEFAULTS = { thickness: 1, length: 32, opacity: 0.4 };
export function CardRuleBody({ single, scope, onSnapshot }) {
  const t = useT();
  const ds = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const isOverride = scope === 'override';
  const ov = overrides[single.id]?.overrides || {};

  const gColor = ds.cardRuleColor || ds.accentColor || '#1a1a1a';
  const gThickness = ds.cardRuleThickness ?? CARD_RULE_DEFAULTS.thickness;
  const gLength = ds.cardRuleLength ?? CARD_RULE_DEFAULTS.length;
  const gOpacity = ds.cardRuleOpacity ?? CARD_RULE_DEFAULTS.opacity;
  const color = isOverride ? (ov.background ?? gColor) : gColor;
  const thickness = isOverride ? (ov.height ?? gThickness) : gThickness;
  const length = isOverride ? (ov.width ?? gLength) : gLength;
  const opacity = isOverride ? (ov.opacity ?? gOpacity) : gOpacity;

  const set = (globalPatch, cssPatch) => {
    onSnapshot?.();
    if (isOverride) setOverride(single.id, 'productRule', cssPatch);
    else setDocumentStyle(globalPatch);
  };

  return (
    <div style={{ padding: '14px 16px' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('roleDivider')}</div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('pgColorCaps')}</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <ColorField value={color} onChange={(hex) => set({ cardRuleColor: hex }, { background: hex })} title={t('pgDividerColor')} />
          <input type="text" value={color} onChange={(e) => set({ cardRuleColor: e.target.value }, { background: e.target.value })} style={FIELD} />
        </div>
      </div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('pgThicknessCaps')}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={1} max={8} value={thickness} onChange={(e) => set({ cardRuleThickness: Number(e.target.value) }, { height: Number(e.target.value) })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 28, textAlign: 'right' }}>{thickness}px</span>
        </div>
      </div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('pgLengthCaps')}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={8} max={200} value={Math.min(length, 200)} onChange={(e) => set({ cardRuleLength: Number(e.target.value) }, { width: Number(e.target.value) })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 32, textAlign: 'right' }}>{length}px</span>
        </div>
      </div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Opacity')}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="range" min={10} max={100} value={Math.round(opacity * 100)} onChange={(e) => set({ cardRuleOpacity: Number(e.target.value) / 100 }, { opacity: Number(e.target.value) / 100 })} style={{ flex: 1 }} />
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 32, textAlign: 'right' }}>{Math.round(opacity * 100)}%</span>
        </div>
      </div>
      <div style={{ textAlign: 'right', marginTop: 2 }}>
        <HintMark text={isOverride ? t('pgDividerOverrideHint') : t('pgDividerGlobalHint')} />
      </div>
    </div>
  );
}
