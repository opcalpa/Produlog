/* Right-side Inspector — Direction B (Instrument).
   Phase 4 chunk 4.4: selection-aware shell. Reads the parallel
   useCatalogSelection slice + the catalog overrides map. Ships the
   header (role · element-id · has-override badge), the global/override
   scope toggle (default per decision: override-if-exists-else-global),
   and the empty-state DocumentInspector. The actual edit controls
   (text / image / card bodies) are chunks 4.5–4.7 — routed here as
   labelled placeholders so the structure is in place. Built with
   Direction-B inline styles + tokens like EditorAppBar; .pl-root for
   the dark reset. Canonical: design-mode-interactive.html:449-491,
   editor-app.jsx:841-993. */

import { useState, useEffect, useMemo } from 'react';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import ArrangePanel from './ArrangePanel';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import useAutoScrim from '../../hooks/useAutoScrim';
import PageImagePicker from './PageImagePicker';
import ColorField from './ColorField';
import ImageColorControl from './ImageColorControl';
import { templatePresetKey } from '../../lib/coverTreatments';
import FontPicker from './FontPicker';
import LayoutPanel from './LayoutPanel';
import DocumentStylePanel from './DocumentStylePanel';
import {
  ROW, LABEL, FIELD, FONT_TRIGGER, CHROME_HEAD,
  ChromeSlider, ChromeToggle, ChromeSeg, ChromeColor, ChromeText, ChromeSelect,
} from './panelControls';
import { COVER_COMPANY_OBJECTS, COVER_SOCIAL_OBJECTS } from '../../lib/coverObjects';
import { FONT_WEIGHTS, preloadAllFonts } from '../../hooks/useGoogleFonts';
import {
  TEXT_INSPECTOR_ROLES,
  supportedFields,
  effectiveControls,
  globalPatch,
  overridePatch,
} from '../../lib/inspectorTextStyle';
import { hasAnyOverride } from '../../lib/catalogOverrides';
import { pickRenderer } from '../../lib/layoutNormalize';
import TableSurfacePanel from './TableSurfacePanel';
import AccessoryDisplayPanel from './AccessoryDisplayPanel';
import DataRowInspector from '../table/inspectors/DataRowInspector';
import CategoryRowInspector from '../table/inspectors/CategoryRowInspector';
import { deriveCategories } from '../../utils/deriveCategories';

// Pulls the category {type, name} out of a `cat-<type>::<name>` element id.
// Returns null for non-category ids.
function categoryFromElementId(id) {
  const m = /^cat-(cat|sub)::(.+)$/.exec(id || '');
  return m ? { type: m[1], name: m[2] } : null;
}

const ROLE_LABEL = {
  productName: 'Product name',
  productPrice: 'Price',
  productMeta: 'Meta',
  productDesc: 'Description',
  sectionTitle: 'Section title',
  productImage: 'Product image',
  productCard: 'Product card',
  accessoryBlock: 'Accessories',
  seasonTitle: 'Collection title',
  seasonSubtitle: 'Collection subtitle',
  seasonDescription: 'Collection description',
  // Universal special-page text roles (shared across Front/Collection/Brand/
  // Back/TOC). One Description styles every page's body copy at once.
  pageEyebrow: 'Eyebrow',
  pageTitle: 'Title',
  pageDescription: 'Description',
  pageContact: 'Contact',
  pageLogo: 'Logo',
  coverDivider: 'Divider',
  // Free user-added objects (overlay on top of the template).
  freeText: 'Text',
  freeShape: 'Shape',
  freeImage: 'Image',
  // Cover background — clicking the empty area of the Front / Back page selects
  // the cover itself, opening its whole-composition controls (CoverBody).
  cover: 'Cover',
  // Page chrome — document-wide singletons, selectable by clicking the page,
  // its header / footer / page number directly on the canvas.
  page: 'Page',
  pageHeader: 'Page header',
  pageFooter: 'Page footer',
  pageNumber: 'Page number',
};

// Page-chrome roles are document-wide: they have no per-element override scope
// and no Style/Data flip. One source of truth keeps the header gating in sync.
const PAGE_CHROME_ROLES = ['page', 'pageHeader', 'pageFooter', 'pageNumber'];

function roleLabel(role) {
  return ROLE_LABEL[role] || role || 'Element';
}

// Friendly page name for a composed special page (keyed by its page id).
const SPECIAL_PAGE_NAME = {
  page_front: 'Front page',
  page_back: 'Back page',
  page_brand: 'Brand page',
  page_season: 'Collection page',
  page_toc: 'Contents',
};

// Universal, recurring object TYPES — the same Title / Eyebrow / Body / Divider
// / Logo appears on several pages but is ONE style identity (mass-styled via the
// role, overridable per instance with "Just this"). The element id is only the
// ADDRESS; the inspector frames these as "Type · on <page>", never as a
// page-specific object. Keep in sync with the universal page text roles.
const SEMANTIC_PAGE_ROLES = ['pageTitle', 'pageEyebrow', 'pageDescription', 'pageContact', 'coverDivider', 'pageLogo'];

// Free user-added overlay objects — per-element, no global/just-this scope.
const FREE_ROLES = ['freeText', 'freeShape', 'freeImage'];

// Which page a given element id lives on, for the inspector locator line.
// Returns null for ids that aren't on a composed special page (e.g. products).
function pageLocator(id) {
  if (!id) return null;
  if (id.startsWith('front-') || id.startsWith('page_front')) return 'Front page';
  if (id.startsWith('back-') || id.startsWith('page_back')) return 'Back page';
  if (id.startsWith('brand-') || id.startsWith('page_brand')) return 'Brand page';
  if (id.startsWith('season-') || id.startsWith('page_season')) return 'Collection page';
  if (id.startsWith('toc') || id.startsWith('page_toc')) return 'Contents';
  return null;
}

export default function EditorInspector({ onSnapshot, onReplaceImage, width = 280, imageLookup = null, groupBy, categoryColumns, onGroupByChange }) {
  const selected = useCatalogSelectionStore((s) => s.selected);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const clearOverridesForRole = useCatalogPageStore((s) => s.clearOverridesForRole);

  const multi = selected.length > 1;
  // Same-role multi behaves like single (shared edit applied to all in one
  // undo step); mixed-role multi falls back to the count placeholder.
  const sameRole = multi && selected.every((s) => s.role === selected[0].role);
  // 2+ free overlay objects → show Arrange (align / distribute / gap), regardless
  // of whether they share a role.
  const arrangeFree = multi && selected.every((s) => FREE_ROLES.includes(s.role));
  const primary = selected.length === 1 ? selected[0] : (sameRole ? selected[0] : null);
  const siblingIds = sameRole ? selected.slice(1).map((s) => s.id) : [];
  const single = primary; // body components treat the primary as "single"

  const hasOverride = primary
    ? (sameRole
        ? selected.some((s) => hasAnyOverride(overrides[s.id]))
        : hasAnyOverride(overrides[primary.id]))
    : false;

  // Count of sibling elements sharing this role on the canvas → the
  // "All <role>s · N" affordance. Read off the live DOM (renderers tag
  // every instance with data-role); cheap, recomputed per selection.
  const roleCount = useMemo(() => {
    if (!single || typeof document === 'undefined') return 0;
    try {
      return document.querySelectorAll(
        `.pl-design-canvas [data-role="${single.role}"]`
      ).length || 1;
    } catch {
      return 1;
    }
  }, [single]);

  // How many overrides currently target this role → role-bulk reset (4.8).
  const roleOverrideCount = primary
    ? Object.values(overrides).filter((o) => o && o.role === primary.role).length
    : 0;
  const resetRole = () => {
    if (!primary) return;
    onSnapshot?.();
    clearOverridesForRole(primary.role);
  };

  // Scope is per-selection UI state. Decision: default to "override" when
  // the element already has one, else "global".
  const [scope, setScope] = useState('global');
  const singleId = single ? single.id : null;
  useEffect(() => {
    if (singleId) setScope(hasOverride ? 'override' : 'global');
  }, [singleId, hasOverride]);

  // Style | Data flip — when the current selection maps to a real table row
  // (any product role) or a category section, allow flipping the Inspector
  // body into the same vertical "All fields" form that Tables renders.
  // Lets the user edit row/category data without leaving Catalog mode.
  const [mode, setMode] = useState('style');
  const productRoles = ['productName', 'productPrice', 'productMeta', 'productDesc', 'productImage', 'productCard'];
  const isProductSelection = !!(primary && productRoles.includes(primary.role));
  const isCategorySelection = !!(primary && primary.role === 'sectionTitle');
  const dataModeAvailable = isProductSelection || isCategorySelection;
  // Reset to Style if user clicks an element that has no Data view.
  useEffect(() => {
    if (!dataModeAvailable) setMode('style');
  }, [dataModeAvailable]);

  return (
    <div
      className="pl-root"
      style={{ width, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)' }}
    >
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)', background: single || multi ? 'var(--bg-3)' : 'transparent' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>
          {multi && !sameRole ? 'Multi-selection'
            : primary ? (() => {
                // For category headers, label the level (Main / Sub) instead
                // of the technical role "sectionTitle".
                if (primary.role === 'sectionTitle') {
                  const cm = /^cat-(cat|sub)::/.exec(primary.id || '');
                  return 'Selection · ' + (cm && cm[1] === 'sub' ? 'Sub Category' : 'Main Category');
                }
                // The composed special pages select as one "Page".
                if (primary.role === 'cover') return 'Selection · Page';
                // Data/product spread → framed as the catalog-wide product pages.
                if (primary.role === 'page') return 'Selection · Product pages';
                return 'Selection · ' + roleLabel(primary.role) + (sameRole ? ` · ${selected.length}` : '');
              })()
            : 'Inspector'}
        </div>
        {primary ? (
          <div className="pl-mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', marginTop: 2, wordBreak: 'break-all' }}>
            {(() => {
              // Category header → show the friendly value name, not the
              // technical `cat-(cat|sub)::Value` id.
              if (primary.role === 'sectionTitle') {
                const cm = /^cat-(?:cat|sub)::(.+)$/.exec(primary.id || '');
                return cm ? cm[1] : primary.id;
              }
              // Product/data spread — "Product pages · all" makes the scope
              // explicit (vs special pages, which select individually).
              if (primary.role === 'page') return 'Product pages · all';
              // Accessory block — document-wide style, so frame it as "all"
              // rather than exposing the technical acc-<rowid> address.
              if (primary.role === 'accessoryBlock') return 'Accessories · all products';
              if (PAGE_CHROME_ROLES.includes(primary.role)) {
                return roleLabel(primary.role) + ' · all pages';
              }
              if (primary.role === 'cover') {
                return SPECIAL_PAGE_NAME[primary.id.replace(/::cover$/, '')] || 'Page';
              }
              if (FREE_ROLES.includes(primary.role)) return roleLabel(primary.role);
              // Recurring TYPE on a special page → "Title · Back page", framing
              // it as the shared type located on a page, not a per-page object.
              if (!sameRole) {
                const loc = pageLocator(primary.id);
                if (loc && SEMANTIC_PAGE_ROLES.includes(primary.role)) {
                  return roleLabel(primary.role) + ' · ' + loc;
                }
              }
              return sameRole ? `${selected.length} ${roleLabel(primary.role).toLowerCase()}s` : primary.id;
            })()}
            {hasOverride && (
              <span className="pl-mono pl-caps" style={{ marginLeft: 8, fontSize: 9, color: 'var(--warn)', whiteSpace: 'nowrap' }}>● override</span>
            )}
          </div>
        ) : multi ? (
          <div className="pl-mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', marginTop: 2 }}>
            {selected.length} elements
          </div>
        ) : (
          <div className="pl-mono" style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg)', marginTop: 2 }}>
            Nothing selected
          </div>
        )}

        {primary && primary.role !== 'productCard' && primary.role !== 'sectionTitle' && primary.role !== 'pageLogo' && primary.role !== 'cover' && primary.role !== 'accessoryBlock' && !FREE_ROLES.includes(primary.role) && !PAGE_CHROME_ROLES.includes(primary.role) && mode === 'style' && (
          <ScopeToggle scope={scope} setScope={setScope} role={primary.role} roleCount={roleCount} multiCount={sameRole ? selected.length : 0} roleOverrideCount={roleOverrideCount} onResetRole={resetRole} />
        )}

        {dataModeAvailable && (
          <div style={{ marginTop: 12, display: 'flex', gap: 0, border: '1px solid var(--rule-2)', background: 'var(--bg)' }}>
            {[
              { key: 'style', label: 'Style' },
              { key: 'data',  label: 'Data' },
            ].map(({ key, label }) => {
              const active = mode === key;
              return (
                <button
                  key={key}
                  onClick={() => setMode(key)}
                  className="pl-mono pl-caps"
                  style={{
                    flex: 1, padding: '7px 10px', fontSize: 9, cursor: 'pointer',
                    background: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--bg)' : 'var(--fg-3)',
                    border: 0, fontWeight: active ? 600 : 400, letterSpacing: '0.08em',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-product display format (Card ↔ Row) — lets the user mix table and
          card presentation on the same page. Sits at the very top of the body,
          above the role-specific style controls, since it changes WHAT kind of
          object this is rather than its styling. */}
      {isProductSelection && mode === 'style' && (
        <ProductFormatControl ids={selected.map((s) => s.id)} onSnapshot={onSnapshot} />
      )}

      {/* Whole-table surfaces + theme presets — the primary editing level when
          the user clicks anywhere in a Table-layout catalog. Document-wide by
          design; the per-role controls below stay the granular escape hatch. */}
      {(isProductSelection || isCategorySelection) && mode === 'style' && pickRenderer(documentStyles) === 'table' && (
        <TableSurfacePanel onSnapshot={onSnapshot} />
      )}

      {arrangeFree && <ArrangePanel selectedIds={selected.map((s) => s.id)} onSnapshot={onSnapshot} />}

      {mode === 'data' && dataModeAvailable ? (
        <DataModeBody single={primary} isCategorySelection={isCategorySelection} imageLookup={imageLookup} />
      ) : primary && primary.role === 'accessoryBlock' ? (
        <AccessoryDisplayPanel onSnapshot={onSnapshot} />
      ) : primary ? (
        <SelectedBody single={primary} extraIds={siblingIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} layoutProps={{ groupBy, categoryColumns, onGroupByChange }} />
      ) : multi ? (
        <MultiBody count={selected.length} />
      ) : (
        <DocumentInspector overrides={overrides} />
      )}
    </div>
  );
}

// Renders the Tables-style vertical data form for the selected element.
// Embedded inside the Catalog Inspector's existing shell — DataRowInspector
// / CategoryRowInspector get hideChrome=true so they skip their own asides.
function DataModeBody({ single, isCategorySelection, imageLookup }) {
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  const categoryImages = useTableStore((s) => s.categoryImages);
  const categoryDescriptions = useTableStore((s) => s.categoryDescriptions);
  const updateCategoryImage = useTableStore((s) => s.updateCategoryImage);
  const updateCategoryDescription = useTableStore((s) => s.updateCategoryDescription);
  const renameCategoryValue = useTableStore((s) => s.renameCategoryValue);

  if (isCategorySelection) {
    const info = categoryFromElementId(single.id);
    if (!info) {
      return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>Could not resolve category from selection.</div>;
    }
    const cats = deriveCategories(headers, rows);
    const cat = cats.find((c) => c.name === info.name) || { key: info.name, name: info.name, type: info.type === 'sub' ? 'Subcategory' : 'Category', count: 0 };
    // Match canvas image precedence: library-tagged image first (so
    // Inspector thumbnail shows the same thing CategoryHeader renders),
    // override map (categoryImages[catKey]) as fallback. User uploads
    // still write to the override map via onImageChange, taking
    // precedence over library on the next read.
    const libraryImage = imageLookup?.getCategoryImage?.(cat.name) || '';
    const overrideImage = categoryImages[cat.key] || '';
    const effectiveImage = overrideImage || libraryImage;
    // cat.key format = `${headerName}::${value}` (see deriveCategories).
    // Strip the value side to find which column drives this category row.
    const headerName = cat.key.split('::')[0];
    return (
      <div style={{ flex: 1, overflow: 'auto' }}>
        <CategoryRowInspector
          cat={cat}
          rows={rows}
          headers={headers}
          image={effectiveImage}
          onImageChange={(val) => updateCategoryImage(cat.key, val)}
          description={categoryDescriptions[cat.key] || ''}
          onDescriptionChange={(val) => updateCategoryDescription(cat.key, val)}
          onNameChange={(v) => renameCategoryValue(headerName, cat.name, v)}
          onClearSelection={() => {}}
          hideChrome
          hideCustomFields
          hideProductsList
        />
      </div>
    );
  }

  // Product selection — resolve row id from the catalog element id
  // (`row-<rowId>::<part>`). Catalog element ids carry the row id as a
  // string slug (e.g. "ar-AR-301"), while useTableStore rows can have
  // numeric ids — match via String() coercion so both forms work, then
  // hand the row's actual id to DataRowInspector for strict equality.
  const rowSlug = rowIdFromElementId(single.id);
  const matchedRow = rowSlug ? rows.find((r) => String(r.id) === String(rowSlug)) : null;
  if (!matchedRow) {
    return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>Could not resolve row from selection.</div>;
  }
  const selectedRows = new Set([matchedRow.id]);
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <DataRowInspector
        rows={rows}
        headers={headers}
        selectedRows={selectedRows}
        activeCell={{ rowId: matchedRow.id, colIndex: -1 }}
        onClearSelection={() => {}}
        hideChrome
        hideRowActions
      />
    </div>
  );
}

function ScopeToggle({ scope, setScope, role, roleCount, multiCount = 0, roleOverrideCount = 0, onResetRole }) {
  const label = roleLabel(role);
  const justN = multiCount > 1 ? multiCount : 1;
  return (
    <div style={{ marginTop: 12, padding: 8, background: 'var(--bg)', border: '1px solid var(--rule-2)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>Apply changes to</div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button
          onClick={() => setScope('global')}
          className="pl-mono pl-caps"
          style={{
            flex: 1, padding: '6px 8px', fontSize: 9, cursor: 'pointer',
            background: scope === 'global' ? 'var(--accent)' : 'transparent',
            color: scope === 'global' ? 'var(--bg)' : 'var(--fg-3)',
            border: '1px solid ' + (scope === 'global' ? 'var(--accent)' : 'var(--rule-2)'),
            fontWeight: scope === 'global' ? 600 : 400,
          }}
        >
          All {label}s · {roleCount}
        </button>
        <button
          onClick={() => setScope('override')}
          className="pl-mono pl-caps"
          style={{
            flex: 1, padding: '6px 8px', fontSize: 9, cursor: 'pointer',
            background: scope === 'override' ? 'var(--warn)' : 'transparent',
            color: scope === 'override' ? 'var(--bg)' : 'var(--fg-3)',
            border: '1px solid ' + (scope === 'override' ? 'var(--warn)' : 'var(--rule-2)'),
            fontWeight: scope === 'override' ? 600 : 400,
          }}
        >
          {multiCount > 1 ? `Just these · ${justN}` : 'Just this · 1'}
        </button>
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6, lineHeight: 1.5 }}>
        {scope === 'global'
          ? `Changes affect every ${label.toLowerCase()} on every page.`
          : multiCount > 1
            ? `Changes override the global style for these ${justN} elements.`
            : 'Changes override the global style for just this element.'}
      </div>
      {scope === 'override' && roleOverrideCount > 0 && (
        <button onClick={onResetRole} className="pl-mono pl-caps"
          style={{ marginTop: 8, width: '100%', padding: '6px 8px', fontSize: 9, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--rule-2)' }}>
          Reset all {label.toLowerCase()} overrides · {roleOverrideCount}
        </button>
      )}
    </div>
  );
}

function BodyPlaceholder({ kind, phase }) {
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
      <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--accent)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', marginBottom: 6 }}>↳ {kind} controls</div>
        <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
          Selection + scope are live. The {kind.toLowerCase()} editing controls land in Phase {phase}.
        </div>
      </div>
    </div>
  );
}

// Structured-cover objects that can be repositioned (drag / arrow-key nudge).
// They get a Position footer in the inspector on top of their normal controls.
const COVER_ROLES = ['pageEyebrow', 'pageTitle', 'pageDescription', 'pageContact', 'pageLogo', 'coverDivider'];

function PositionControl({ single, onSnapshot }) {
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const o = overrides[single.id]?.overrides || {};
  const dx = o.dx || 0;
  const dy = o.dy || 0;
  const moved = !!(dx || dy);
  const nudge = (ddx, ddy) => { onSnapshot?.(); setOverride(single.id, single.role, { dx: dx + ddx, dy: dy + ddy }); };
  const reset = () => { onSnapshot?.(); setOverride(single.id, single.role, { dx: null, dy: null }); };
  // Align the object's center to the page axis. The cover is a centered flex
  // column, so we can't read a stored x/y — instead measure the live canvas node
  // and its cover root (which carries the zoom) and convert the screen-space
  // delta back into layout-pixel offset.
  const centerOn = (axis) => {
    const node = [...document.querySelectorAll(`[data-element-id="${single.id}"]`)]
      .sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    const root = node?.closest('[data-cover-root]');
    if (!node || !root) return;
    const z = parseFloat(root.getAttribute('data-cover-zoom')) || 1;
    const nr = node.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    onSnapshot?.();
    if (axis === 'x') {
      const d = ((rr.left + rr.width / 2) - (nr.left + nr.width / 2)) / z;
      setOverride(single.id, single.role, { dx: Math.round(dx + d) });
    } else {
      const d = ((rr.top + rr.height / 2) - (nr.top + nr.height / 2)) / z;
      setOverride(single.id, single.role, { dy: Math.round(dy + d) });
    }
  };
  const NudgeBtn = ({ label, onClick, title }) => (
    <button onClick={onClick} title={title} className="pl-mono"
      style={{ width: 26, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12, lineHeight: 1 }}>{label}</button>
  );
  return (
    <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Position</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <NudgeBtn label="←" onClick={() => nudge(-1, 0)} title="Vänster" />
          <NudgeBtn label="→" onClick={() => nudge(1, 0)} title="Höger" />
          <NudgeBtn label="↑" onClick={() => nudge(0, -1)} title="Upp" />
          <NudgeBtn label="↓" onClick={() => nudge(0, 1)} title="Ner" />
        </div>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{dx}, {dy}</span>
      </div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        <button onClick={() => centerOn('x')} title="Centrera horisontellt på sidan" className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>↔ Centrera</button>
        <button onClick={() => centerOn('y')} title="Centrera vertikalt på sidan" className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>↕ Centrera</button>
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: moved ? 8 : 0, lineHeight: 1.5 }}>
        Dra objektet på sidan eller nudga med piltangenter (Shift = 10px).
      </div>
      {moved && (
        <button onClick={reset} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
          Återställ till mall
        </button>
      )}
    </div>
  );
}

function SelectedBody({ single, extraIds = [], scope, hasOverride, onSnapshot, onReplaceImage, layoutProps }) {
  const role = single.role;
  if (role === 'sectionTitle') return <SectionBody single={single} onSnapshot={onSnapshot} />;

  let body = null;
  if (TEXT_INSPECTOR_ROLES.includes(role)) {
    const text = <TextBody single={single} extraIds={extraIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} />;
    // The cover contact block adds WHICH fields to show above its typography —
    // honouring "click the block → choose details + style it" in one place.
    body = role === 'pageContact'
      ? (<><ContactFieldsControl single={single} onSnapshot={onSnapshot} />{text}</>)
      : text;
  } else if (role === 'productImage') {
    body = <ImageBody single={single} extraIds={extraIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} />;
  } else if (role === 'pageLogo') {
    body = <LogoBody single={single} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} />;
  } else if (role === 'productCard') {
    body = <CardBody single={single} extraIds={extraIds} hasOverride={hasOverride} onSnapshot={onSnapshot} />;
  } else if (role === 'coverDivider') {
    body = <DividerBody single={single} scope={scope} onSnapshot={onSnapshot} />;
  } else if (role === 'freeText' || role === 'freeShape' || role === 'freeImage') {
    body = <FreeElementBody single={single} onSnapshot={onSnapshot} />;
  } else if (role === 'cover') {
    body = <CoverBody single={single} onSnapshot={onSnapshot} />;
  } else if (role === 'page') {
    body = <PageBody onSnapshot={onSnapshot} layoutProps={layoutProps} />;
  } else if (role === 'pageHeader') {
    body = <PageHeaderBody onSnapshot={onSnapshot} />;
  } else if (role === 'pageFooter') {
    body = <PageFooterBody onSnapshot={onSnapshot} />;
  } else if (role === 'pageNumber') {
    body = <PageNumberBody onSnapshot={onSnapshot} />;
  } else {
    body = <BodyPlaceholder kind="Element" phase="4.8" />;
  }

  // Cover objects get a Position footer (offset nudge/center) below their body.
  if (COVER_ROLES.includes(role)) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {body || <div style={{ flex: 1 }} />}
        <PositionControl single={single} onSnapshot={onSnapshot} />
      </div>
    );
  }
  // Free objects get the same Position footer, but driven by absolute x/y.
  if (FREE_ROLES.includes(role)) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {body || <div style={{ flex: 1 }} />}
        <FreeElementPosition single={single} onSnapshot={onSnapshot} />
      </div>
    );
  }
  return body;
}

// Row primitives (ROW/LABEL/FIELD/FONT_TRIGGER/CHROME_HEAD) and the Chrome*
// row controls now live in ./panelControls so the left-menu Design/Content
// panels render from the same source of truth (imported at the top).

// Per-product format toggle (Card ↔ Row). The catalog's Layout (Table/Visual)
// sets the default; this overrides it for the selected product(s) so the page
// can mix both. Stored in documentStyles.productFormats keyed by row id; a
// value equal to the baseline default is removed (so the product simply
// follows the catalog again).
function ProductFormatControl({ ids, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const renderer = pickRenderer(documentStyles);
  const baseFormat = renderer === 'table' ? 'row' : 'card';
  const rowIds = [...new Set((ids || []).map((id) => rowIdFromElementId(id)).filter(Boolean))];
  const formats = documentStyles.productFormats || {};
  const cur = formats[rowIds[0]] || baseFormat;
  const apply = (fmt) => {
    onSnapshot?.();
    const next = { ...formats };
    rowIds.forEach((rid) => {
      if (fmt === baseFormat) delete next[rid];
      else next[rid] = fmt;
    });
    setDocumentStyle({ productFormats: next });
  };
  return (
    <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>
        Display as{ids.length > 1 ? ` · ${rowIds.length}` : ''}
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        {[{ k: 'card', l: 'Card' }, { k: 'row', l: 'Row' }].map((o) => (
          <button key={o.k} onClick={() => apply(o.k)} className="pl-mono pl-caps"
            style={{
              flex: 1, padding: '7px 0', fontSize: 10, cursor: 'pointer',
              background: cur === o.k ? 'var(--accent)' : 'transparent',
              color: cur === o.k ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (cur === o.k ? 'var(--accent)' : 'var(--rule-2)'),
              fontWeight: cur === o.k ? 600 : 400,
            }}>{o.l}</button>
        ))}
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6, lineHeight: 1.5 }}>
        {cur === baseFormat ? 'Follows the catalog layout.' : 'Overrides the catalog layout for this product.'}
      </div>
    </div>
  );
}

// Row ids whose any category column equals `value` — the products of a section.
function categoryRowIds(rows, headers, value) {
  const catCols = (headers || [])
    .map((h, i) => (h && (h.type === 'category' || /category|kategori/i.test(h.name || ''))) ? i : -1)
    .filter((i) => i >= 0);
  const ids = [];
  for (const r of rows || []) {
    if (!r || r._groupHeader) continue;
    if (catCols.some((ci) => String(r.cells?.[ci] ?? '').trim() === value)) ids.push(r.id);
  }
  return ids;
}

// Section-level format: select a category header → make the WHOLE section render
// as cards or rows in one move. This is the "big chunk" control between the
// catalog-wide Layout and the per-product toggle. Writes the same per-product
// productFormats map for every product in the section.
function SectionFormatControl({ value, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  const renderer = pickRenderer(documentStyles);
  const baseFormat = renderer === 'table' ? 'row' : 'card';
  const ids = categoryRowIds(rows, headers, value);
  const formats = documentStyles.productFormats || {};
  const effs = ids.map((id) => formats[id] || baseFormat);
  const cur = effs.length && effs.every((e) => e === effs[0]) ? effs[0] : null;
  const apply = (fmt) => {
    onSnapshot?.();
    const next = { ...formats };
    ids.forEach((id) => { if (fmt === baseFormat) delete next[id]; else next[id] = fmt; });
    setDocumentStyle({ productFormats: next });
  };
  if (ids.length === 0) return null;
  return (
    <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>
        Whole section displays as · {ids.length}
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        {[{ k: 'card', l: 'Cards' }, { k: 'row', l: 'Rows' }].map((o) => (
          <button key={o.k} onClick={() => apply(o.k)} className="pl-mono pl-caps"
            style={{
              flex: 1, padding: '7px 0', fontSize: 10, cursor: 'pointer',
              background: cur === o.k ? 'var(--accent)' : 'transparent',
              color: cur === o.k ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (cur === o.k ? 'var(--accent)' : 'var(--rule-2)'),
              fontWeight: cur === o.k ? 600 : 400,
            }}>{o.l}</button>
        ))}
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6, lineHeight: 1.5 }}>
        {cur === null ? 'Mixed — set all products in this section at once.' : 'Sets every product in this section.'}
      </div>
    </div>
  );
}

// Per-card "featured" size. In a uniform grid a single image can't have its
// own width — making it bigger means spanning more grid cells. So "Just this"
// size = a manual featured override written to the CARD element (which wins
// over the rule-based featuredMode). Applies to every selected card so a
// Shift/Cmd multi-selection can feature several at once.
const CARD_SPANS = {
  normal: { gridColumn: 'auto', gridRow: 'auto' },
  large: { gridColumn: 'span 2', gridRow: 'span 2' },
  full: { gridColumn: '1 / -1', gridRow: 'auto' },
};
function cardIdOf(elId) {
  return (elId || '').split('::')[0] + '::card';
}
function CardFeaturedControl({ ids, onSnapshot, label = 'Size' }) {
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const cardIds = [...new Set((ids || []).map(cardIdOf))];
  const firstOv = (overrides[cardIds[0]] && overrides[cardIds[0]].overrides) || {};
  const level = firstOv.gridColumn === '1 / -1' ? 'full'
    : firstOv.gridColumn === 'span 2' ? 'large'
      : firstOv.gridColumn === 'auto' ? 'normal' : null;
  const apply = (lvl) => {
    onSnapshot?.();
    cardIds.forEach((cid) => setOverride(cid, 'productCard', CARD_SPANS[lvl]));
  };
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {[
          { key: 'normal', label: 'Normal' },
          { key: 'large', label: 'Large' },
          { key: 'full', label: 'Full' },
        ].map((o) => (
          <button key={o.key} onClick={() => apply(o.key)} className="pl-mono"
            style={{
              flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
              background: level === o.key ? 'var(--accent)' : 'transparent',
              color: level === o.key ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (level === o.key ? 'var(--accent)' : 'var(--rule-2)'),
            }}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

// "Page" object — clicking empty page area. One home for every page-wide
// spacing field: edge margin + the gaps between products + category spacing.
function PageBody({ onSnapshot, layoutProps }) {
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

function PageHeaderBody({ onSnapshot }) {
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

function PageFooterBody({ onSnapshot }) {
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

function PageNumberBody({ onSnapshot }) {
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
function DividerBody({ single, scope, onSnapshot }) {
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
          ? 'Overrides the divider style for just this one.'
          : 'One divider style across the whole catalog. Dots / asterisks scale with thickness.'}
      </div>
    </div>
  );
}

// Cover composition archetypes — the same flip the left panel used to own,
// now living next to the cover in the Inspector (click the front page → here).
const COVER_STYLE_OPTS = [
  { v: '', label: 'Template default' },
  { v: 'center-low', label: 'Full image · centered' },
  { v: 'bottom-left', label: 'Full image · bottom left' },
  { v: 'top-left', label: 'Typographic · top left' },
  { v: 'panel', label: 'Panel · framed image' },
  { v: 'split-left', label: 'Split · image + text band' },
];
const BRAND_LAYOUT_OPTS = [
  { v: 'image-top', label: 'Image on top' },
  { v: 'text-only', label: 'Text only' },
  { v: 'full-bleed', label: 'Full-bleed image' },
];

// Per-page-type config for the one SpecialPageBody. Each composed special page
// (Front / Back / Brand / Collection) selects as role `cover`; the body adapts
// which controls + which data source (page vs profile) to use. Text on the
// Brand / Collection pages lives in the Profile (one source of truth), so those
// fields write straight to the profile — same value used everywhere.
const PAGE_CFG = {
  front: {
    archetype: 'cover',
    image: { src: 'page', key: 'heroImage', focus: true, scrim: true },
    text: [
      { label: 'Eyebrow', src: 'page', key: 'frontEyebrow', ph: 'Catalogue · 2026' },
      { label: 'Title', src: 'page', key: 'frontTitle', phProfile: 'brandName', phFallback: 'Cover title' },
    ],
    logo: true,
  },
  back: {
    image: { src: 'page', key: 'heroImage', focus: true, scrim: false },
    text: [
      { label: 'Heading', src: 'page', key: 'backHeading', ph: 'Thank you' },
      { label: 'Message', src: 'page', key: 'backMessage', ph: 'A closing note…', multiline: true },
    ],
    logo: true,
  },
  brand: {
    archetype: 'brand',
    image: { src: 'profile', key: 'brandImage', focus: false, scrim: false },
    text: [
      { label: 'Name', src: 'profile', key: 'brandName', ph: 'Brand name' },
      { label: 'Story', src: 'profile', key: 'brandStory', ph: 'Tell your brand story…', multiline: true },
    ],
    logo: false,
  },
  season: {
    image: { src: 'profile', key: 'seasonImage', focus: false, scrim: false },
    text: [
      { label: 'Subtitle', src: 'profile', key: 'seasonSubtitle', ph: 'Collection subtitle' },
      { label: 'Title', src: 'profile', key: 'seasonTitle', ph: 'Collection title' },
      { label: 'Description', src: 'profile', key: 'seasonDescription', ph: 'Collection description', multiline: true },
    ],
    logo: false,
  },
  toc: {
    // Contents has no image/archetype/logo — just its title, what the list
    // shows, and the divider. All page-level booleans (default ON → !== false).
    text: [
      { label: 'Title', src: 'page', key: 'tocTitle', ph: 'Contents' },
    ],
    toggles: [
      { label: 'Subcategories', key: 'tocShowSub' },
      { label: 'Page numbers', key: 'tocShowPageNumbers' },
    ],
    logo: false,
  },
};

// Multiline-aware text field in the inspector idiom.
function PageTextField({ label, value, placeholder, multiline, onChange }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <span className="pl-mono pl-caps" style={{ ...LABEL, display: 'block', marginBottom: 4 }}>{label}</span>
      {multiline ? (
        <textarea value={value || ''} placeholder={placeholder} rows={3}
          onChange={(e) => onChange(e.target.value)} style={{ ...FIELD, resize: 'vertical', lineHeight: 1.4 }} />
      ) : (
        <input type="text" value={value || ''} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} style={FIELD} />
      )}
    </div>
  );
}

// Whole-page composition controls. Selected by clicking the empty area of a
// composed special page on the canvas (role `cover`). Everything that decides
// "how the page looks" lives here so the left panel can stay about
// presence/content. Page-level styling persists via setPageColors; Brand /
// Collection text persists to the Profile (its single source of truth).
function CoverBody({ single, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const profile = useProfileStore();
  const setField = useProfileStore((s) => s.setField);

  const pageId = single.id.replace(/::cover$/, '');
  const page = specialPages?.[pageId] || {};
  const cfg = PAGE_CFG[page.type] || PAGE_CFG.front;
  const set = (patch) => { onSnapshot?.(); setPageColors(pageId, patch); };
  const setProfile = (k, v) => { onSnapshot?.(); setField(k, v); };

  // Image source — page (front/back hero) or profile (brand/season). Some
  // pages (Contents) have no image at all → img is undefined, section hidden.
  const img = cfg.image;
  const imgVal = img ? ((img.src === 'profile' ? profile[img.key] : page[img.key]) || '') : '';
  const setImg = (d) => { if (!img) return; if (img.src === 'profile') setProfile(img.key, d); else set({ [img.key]: d }); };
  const hasImage = Boolean(imgVal);

  // Front-only archetype + scrim.
  const cl = page.coverLayout || '';
  const onPhoto = cl !== 'panel' && cl !== 'split-left';
  const showScrim = !!(img && img.scrim) && hasImage && onPhoto;
  const autoScrim = useAutoScrim(showScrim ? imgVal : null, showScrim);
  const scrim = page.coverScrim;
  const effectiveScrim = scrim ?? autoScrim;

  const px = page.heroPosX ?? 50;
  const py = page.heroPosY ?? 50;
  const focusCells = [0, 50, 100];

  const colorRow = (label, key, emptyLabel) => (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ColorField value={page[key] || (key === 'customBg' ? '#ffffff' : '#1e293b')} onChange={(hex) => set({ [key]: hex })} title={label} />
        {page[key]
          ? <button onClick={() => set({ [key]: '' })} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>reset</button>
          : <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>{emptyLabel}</span>}
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* Composition archetype / layout */}
        {cfg.archetype && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>
              {cfg.archetype === 'brand' ? 'Layout' : 'Cover style'}
            </div>
            {cfg.archetype === 'brand' ? (
              <select value={page.brandLayout || (hasImage ? 'image-top' : 'text-only')} onChange={(e) => set({ brandLayout: e.target.value })}
                style={{ ...FIELD, marginBottom: 6, cursor: 'pointer' }}>
                {BRAND_LAYOUT_OPTS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
            ) : (
              <select value={cl} onChange={(e) => set({ coverLayout: e.target.value })}
                style={{ ...FIELD, marginBottom: 6, cursor: 'pointer' }}>
                {COVER_STYLE_OPTS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
            )}
          </>
        )}

        {/* Image + focal point */}
        {img && <div className="pl-mono pl-caps" style={CHROME_HEAD}>Image</div>}
        {img && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Photo</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PageImagePicker value={imgVal} onChange={setImg} onClear={() => setImg('')} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
                {hasImage ? 'Change / remove' : 'Add a photo'}
              </span>
            </div>
          </div>
        )}
        {img && hasImage && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Color</span>
            <ImageColorControl value={page.imgColor} src={imgVal} templatePreset={templatePresetKey(documentStyles)} onChange={(c) => set({ imgColor: c })} />
          </div>
        )}
        {img && img.focus && hasImage && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Focus</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 18px)', gap: 3 }}>
              {focusCells.flatMap((y) => focusCells.map((x) => {
                const active = px === x && py === y;
                return (
                  <button key={`${x}-${y}`} type="button" title={`Focus ${x}% / ${y}%`}
                    onClick={() => set({ heroPosX: x, heroPosY: y })}
                    style={{
                      width: 18, height: 18, cursor: 'pointer', padding: 0,
                      border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                      background: active ? 'var(--accent)' : 'var(--bg-3)',
                    }} />
                );
              }))}
            </div>
          </div>
        )}
        {showScrim && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Dim</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0} max={0.7} step={0.02} value={effectiveScrim ?? 0.3}
                onChange={(e) => set({ coverScrim: parseFloat(e.target.value) })}
                style={{ flex: 1, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 44, textAlign: 'right' }}>
                {scrim == null
                  ? (autoScrim != null ? `auto ${Math.round(autoScrim * 100)}` : 'auto')
                  : `${Math.round(scrim * 100)}%`}
              </span>
              {scrim != null && (
                <button onClick={() => set({ coverScrim: null })} className="pl-mono pl-caps"
                  style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>auto</button>
              )}
            </div>
          </div>
        )}

        {/* Text content */}
        {(cfg.text || []).length > 0 && <div className="pl-mono pl-caps" style={CHROME_HEAD}>Text</div>}
        {(cfg.text || []).map((f) => {
          const val = f.src === 'profile' ? profile[f.key] : page[f.key];
          const ph = f.phProfile ? (profile[f.phProfile] || f.phFallback) : f.ph;
          const onChange = (v) => (f.src === 'profile' ? setProfile(f.key, v) : set({ [f.key]: v }));
          return <PageTextField key={f.key} label={f.label} value={val} placeholder={ph} multiline={f.multiline} onChange={onChange} />;
        })}

        {/* Colours */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Colours</div>
        {colorRow('Background', 'customBg', 'theme')}
        {colorRow('Text', 'customTextColor', 'auto')}

        {/* Elements — show/hide toggles (reachable even when off; click the part
            itself for its detailed styling). */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Elements</div>
        {cfg.logo && (
          <>
            <ChromeToggle label="Logo" on={page.includeLogo !== false && !!brandLogo}
              onChange={(v) => set({ includeLogo: v })} />
            {!brandLogo && (
              <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 8, lineHeight: 1.5 }}>
                Add a brand logo in Profile to show it here.
              </div>
            )}
          </>
        )}
        {/* Page-type-specific show/hide toggles (e.g. Contents list options). */}
        {(cfg.toggles || []).map((tg) => (
          <ChromeToggle key={tg.key} label={tg.label} on={page[tg.key] !== false}
            onChange={(v) => set({ [tg.key]: v })} />
        ))}
        <ChromeToggle label="Divider" on={page.showRule !== false}
          onChange={(v) => set({ showRule: v })} />

        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 12, lineHeight: 1.5 }}>
          Click the title or divider on the page to style each one.{img ? ' Click the contact block to choose which details show.' : ''}
        </div>
      </div>
    </div>
  );
}

// Which company / social details appear in the cover contact block. Shown at
// the top of the contact-block inspector (role `pageContact`) so picking the
// fields and styling them live in one place. Writes per-field via setCoverField
// (merges one flag — never clobbers the rest).
function ContactFieldsControl({ single, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const setCoverField = useCatalogPageStore((s) => s.setCoverField);
  const profile = useProfileStore();
  const setField = useProfileStore((s) => s.setField);
  const openProfile = useProfileDrawer((s) => s.openProfile);
  const pageId = single.id.startsWith('back') ? 'page_back' : 'page_front';
  const coverFields = specialPages?.[pageId]?.coverFields || {};
  const toggle = (source, on) => { onSnapshot?.(); setCoverField(pageId, source, on); };

  // The contact VALUES live in the Profile (one source of truth). The toggle
  // decides which show; an inline field lets the user fill the value without
  // leaving — it writes straight to the Profile. The multi-part address is too
  // big for inline, so it links out to the Profile drawer.
  // Plain function (not a nested component) so the inline input keeps focus
  // across re-renders — a `<Row/>` element would remount on every keystroke.
  const row = (source, label) => {
    const on = !!coverFields[source];
    const hasValue = !!profile[source];
    const isAddress = source === 'companyAddress';
    return (
      <div key={source} style={{ marginBottom: 6 }}>
        <button onClick={() => toggle(source, !on)} className="pl-mono"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
            width: '100%', padding: '6px 8px', fontSize: 11, cursor: 'pointer', textAlign: 'left',
            background: on ? 'var(--bg-3)' : 'transparent', color: on ? 'var(--fg)' : 'var(--fg-3)',
            border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
          }}>
          <span>{label}{!hasValue && <span style={{ color: 'var(--fg-4)', marginLeft: 6 }}>· empty</span>}</span>
          <span className="pl-caps" style={{ fontSize: 9, color: on ? 'var(--accent)' : 'var(--fg-4)' }}>{on ? 'On' : 'Off'}</span>
        </button>
        {on && (isAddress ? (
          <button onClick={openProfile} className="pl-mono"
            style={{ marginTop: 4, fontSize: 9, color: 'var(--accent)', background: 'transparent', border: 0, cursor: 'pointer', padding: '0 2px' }}>
            Edit address in Profile →
          </button>
        ) : (
          <input type="text" value={profile[source] || ''} placeholder={`Your ${label.toLowerCase()}…`}
            onChange={(e) => { onSnapshot?.(); setField(source, e.target.value); }}
            style={{ ...FIELD, marginTop: 4 }} />
        ))}
      </div>
    );
  };

  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Company details</div>
      {COVER_COMPANY_OBJECTS.map((o) => row(o.source, o.label))}
      <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, marginTop: 12 }}>Social</div>
      {COVER_SOCIAL_OBJECTS.map((o) => row(o.source, o.label))}
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 8, lineHeight: 1.5 }}>
        Values are saved to your Profile and reused everywhere. Empty fields stay hidden.
      </div>
    </div>
  );
}

// Locate a free element (and its owning page) by id across all special pages.
function findFreeElement(specialPages, id) {
  for (const pid of Object.keys(specialPages || {})) {
    const el = (specialPages[pid].elements || []).find((e) => e.id === id);
    if (el) return { pageId: pid, el };
  }
  return null;
}

// Controls for a free user-added overlay object (text / shape / image). Writes
// straight to the element via updateElement; per-element only (no global scope).
function FreeElementBody({ single, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const removeElement = useCatalogPageStore((s) => s.removeElement);
  const clearSel = useCatalogSelectionStore((s) => s.clear);
  const found = findFreeElement(specialPages, single.id);
  if (!found) return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>Object not found.</div>;
  const { pageId, el } = found;
  const set = (patch) => { onSnapshot?.(); updateElement(pageId, single.id, patch); };
  const del = () => { onSnapshot?.(); removeElement(pageId, single.id); clearSel(); };
  const slider = (label, key, min, max, val) => (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="range" min={min} max={max} value={Math.round(val)} onChange={(e) => set({ [key]: Number(e.target.value) })} style={{ flex: 1, accentColor: 'var(--accent)' }} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 34, textAlign: 'right' }}>{Math.round(val)}</span>
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {el.type === 'text' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Text</div>
            <textarea value={el.content || ''} placeholder="Type…" onChange={(e) => set({ content: e.target.value })} rows={2} style={{ ...FIELD, resize: 'vertical', marginBottom: 8 }} />
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Font</span>
              <FontPicker value={el.fontFamily || 'Arial'} onChange={(v) => set({ fontFamily: v })} triggerClassName="" triggerStyle={FONT_TRIGGER} />
            </div>
            {slider('Size', 'fontSize', 8, 96, el.fontSize || 16)}
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Weight</span>
              <select value={String(el.fontWeight || 400)} onChange={(e) => set({ fontWeight: Number(e.target.value) })} className="pl-mono" style={FIELD}>{FONT_WEIGHTS.map((w) => <option key={w.value} value={String(w.value)}>{w.label}</option>)}</select>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Align</span>
              <div style={{ display: 'flex', gap: 4 }}>{['left', 'center', 'right'].map((a) => (
                <button key={a} onClick={() => set({ textAlign: a })} className="pl-mono" style={{ flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer', background: el.textAlign === a ? 'var(--accent)' : 'transparent', color: el.textAlign === a ? 'var(--bg)' : 'var(--fg-3)', border: '1px solid ' + (el.textAlign === a ? 'var(--accent)' : 'var(--rule-2)') }}>{a[0].toUpperCase()}</button>
              ))}</div>
            </div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Color</span><ColorField value={el.color || '#111111'} onChange={(hex) => set({ color: hex })} /></div>
          </>
        )}
        {el.type === 'shape' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Shape</div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Fill</span><ColorField value={el.fill || '#3B82F6'} onChange={(hex) => set({ fill: hex })} /></div>
            {slider('Border', 'strokeWidth', 0, 12, el.strokeWidth || 0)}
            {(el.strokeWidth || 0) > 0 && <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Stroke</span><ColorField value={el.stroke || '#000000'} onChange={(hex) => set({ stroke: hex })} /></div>}
            {el.shape !== 'circle' && slider('Radius', 'borderRadius', 0, 60, el.borderRadius || 0)}
          </>
        )}
        {el.type === 'image' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Image</div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Photo</span><PageImagePicker value={el.src || ''} onChange={(d) => set({ src: d })} onClear={() => set({ src: '' })} /></div>
          </>
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Size</div>
        {/* Width up to 1300 so a free line can span a landscape-A4 page
            (~1123px); height down to 1 for hairline rules. */}
        {slider('Width', 'width', 1, 1300, el.width || 100)}
        {slider('Height', 'height', 1, 900, el.height || 100)}
        <button onClick={del} className="pl-mono pl-caps" style={{ marginTop: 14, width: '100%', padding: 8, fontSize: 10, cursor: 'pointer', background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' }}>Delete object</button>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 10, lineHeight: 1.5 }}>Drag to move; drag a handle to resize (hold Shift to keep proportions); use the top knob to rotate.{el.type === 'text' ? ' Double-click to edit the text.' : ''}</div>
      </div>
    </div>
  );
}

// Position footer for a free object — absolute x/y nudge + center on the page
// axes (measured off the DOM, so it works at any zoom). Mirrors the cover
// PositionControl visually so positioning feels identical for every object.
function FreeElementPosition({ single, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const found = findFreeElement(specialPages, single.id);
  if (!found) return null;
  const { pageId, el } = found;
  const x = Math.round(el.x || 0);
  const y = Math.round(el.y || 0);
  const nudge = (ddx, ddy) => { onSnapshot?.(); updateElement(pageId, single.id, { x: x + ddx, y: y + ddy }); };
  const center = (axis) => {
    const node = document.querySelector(`[data-elements-overlay] [data-element-id="${single.id}"]`);
    const page = node?.closest('[data-special-page-id]');
    if (!node || !page) return;
    const nr = node.getBoundingClientRect();
    const pr = page.getBoundingClientRect();
    // Zoom from a cover root if present, else derive from the element's own box.
    const zAttr = page.querySelector('[data-cover-zoom]')?.getAttribute('data-cover-zoom');
    const z = (zAttr && parseFloat(zAttr)) || (el.width ? nr.width / el.width : 1) || 1;
    onSnapshot?.();
    if (axis === 'x') {
      const d = ((pr.left + pr.width / 2) - (nr.left + nr.width / 2)) / z;
      updateElement(pageId, single.id, { x: Math.round(x + d) });
    } else {
      const d = ((pr.top + pr.height / 2) - (nr.top + nr.height / 2)) / z;
      updateElement(pageId, single.id, { y: Math.round(y + d) });
    }
  };
  const NudgeBtn = ({ label, onClick, title }) => (
    <button onClick={onClick} title={title} className="pl-mono"
      style={{ width: 26, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12, lineHeight: 1 }}>{label}</button>
  );
  return (
    <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Position</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <NudgeBtn label="←" onClick={() => nudge(-1, 0)} title="Vänster" />
          <NudgeBtn label="→" onClick={() => nudge(1, 0)} title="Höger" />
          <NudgeBtn label="↑" onClick={() => nudge(0, -1)} title="Upp" />
          <NudgeBtn label="↓" onClick={() => nudge(0, 1)} title="Ner" />
        </div>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{x}, {y}</span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button onClick={() => center('x')} title="Centrera horisontellt på sidan" className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>↔ Centrera</button>
        <button onClick={() => center('y')} title="Centrera vertikalt på sidan" className="pl-mono pl-caps"
          style={{ flex: 1, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 9 }}>↕ Centrera</button>
      </div>
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 8, lineHeight: 1.5 }}>
        Dra objektet på sidan eller nudga med piltangenter (Shift = 10px).
      </div>
    </div>
  );
}

function SectionBody({ single, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  const m = /^cat-(cat|sub)::(.*)$/.exec(single.id);
  const value = m ? m[2] : single.id;
  const isSub = m && m[1] === 'sub';

  // Per-level keys. Sub falls through to Main, Main falls through to the
  // generic header* — same chain CategoryHeader.jsx reads. Lets Vanessa
  // restyle one level without bleeding into the other.
  const prefix = isSub ? 'subGroupHeader' : 'groupHeader';
  const family = isSub
    ? (documentStyles?.subGroupHeaderFontFamily ?? documentStyles?.groupHeaderFontFamily ?? documentStyles?.headerFontFamily ?? documentStyles?.fontFamily ?? 'Arial')
    : (documentStyles?.groupHeaderFontFamily ?? documentStyles?.headerFontFamily ?? documentStyles?.fontFamily ?? 'Arial');
  const size = isSub
    ? (documentStyles?.subGroupHeaderFontSize ?? documentStyles?.groupHeaderFontSize ?? documentStyles?.headerFontSize ?? 13)
    : (documentStyles?.groupHeaderFontSize ?? documentStyles?.headerFontSize ?? 13);
  const color = isSub
    ? (documentStyles?.subGroupHeaderColor ?? documentStyles?.groupHeaderColor ?? documentStyles?.headerColor ?? '#1a1a1a')
    : (documentStyles?.groupHeaderColor ?? documentStyles?.headerColor ?? '#1a1a1a');
  const bg = isSub
    ? (documentStyles?.subGroupHeaderBg ?? documentStyles?.groupHeaderBg ?? '#ffffff')
    : (documentStyles?.groupHeaderBg ?? '#ffffff');

  // Description keys — parallel chain. Null color means "follow title
  // color with 0.7 opacity" (the default), so we show a placeholder
  // value but mark the field empty.
  const descFamily = isSub
    ? (documentStyles?.subGroupHeaderDescFontFamily ?? documentStyles?.groupHeaderDescFontFamily ?? documentStyles?.fontFamily ?? 'Arial')
    : (documentStyles?.groupHeaderDescFontFamily ?? documentStyles?.fontFamily ?? 'Arial');
  const descSize = isSub
    ? (documentStyles?.subGroupHeaderDescFontSize ?? documentStyles?.groupHeaderDescFontSize ?? documentStyles?.fontSize ?? 11)
    : (documentStyles?.groupHeaderDescFontSize ?? documentStyles?.fontSize ?? 11);
  const descColorRaw = isSub
    ? (documentStyles?.subGroupHeaderDescColor ?? documentStyles?.groupHeaderDescColor ?? '')
    : (documentStyles?.groupHeaderDescColor ?? '');
  const descColorShown = descColorRaw || color;

  const setKey = (suffix, val) => { onSnapshot?.(); setDocumentStyle({ [`${prefix}${suffix}`]: val }); };

  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>{isSub ? 'Sub Category' : 'Main Category'}</div>
      <div style={{ padding: '8px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', fontSize: 13, color: 'var(--fg)', marginBottom: 16, wordBreak: 'break-word' }}>
        {value}
      </div>

      <SectionFormatControl value={value} onSnapshot={onSnapshot} />

      {/* Presentation — how this category level is laid out on the page. Moved
          here from the left Layout panel (scope = what you select). Main gets the
          full set; Sub maps to its two real treatments (compact row / divider)
          and writes its own key so it can differ from Main. */}
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 4 }}>Presentation</div>
      <ChromeSelect
        label="Style"
        value={isSub ? (documentStyles?.subCategoryHeaderStyle ?? 'inline') : (documentStyles?.categoryHeaderStyle ?? 'inline')}
        options={isSub
          ? [{ value: 'inline', label: 'Inline row' }, { value: 'banner', label: 'Divider' }]
          : [
              { value: 'inline', label: 'Inline' },
              { value: 'banner', label: 'Banner' },
              { value: 'editorial', label: 'Editorial' },
              { value: 'overlay', label: 'Overlay' },
              { value: 'full-page', label: 'Full Page' },
            ]}
        onChange={(v) => { onSnapshot?.(); setDocumentStyle({ [isSub ? 'subCategoryHeaderStyle' : 'categoryHeaderStyle']: v }); }}
      />

      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 14 }}>Title</div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Family</span>
        <FontPicker value={family} onChange={(v) => setKey('FontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Size</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="range" min={8} max={48} value={size}
            onChange={(e) => setKey('FontSize', Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }} />
          <input type="number" min={8} max={72} value={size}
            onChange={(e) => setKey('FontSize', Number(e.target.value) || 13)}
            className="pl-mono" style={{ ...FIELD, width: 48, padding: '4px 6px' }} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Color</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#1a1a1a'} onChange={(hex) => setKey('Color', hex)} title="Text color" />
          <input value={color} onChange={(e) => setKey('Color', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>BG</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff'} onChange={(hex) => setKey('Bg', hex)} title="Background" />
          <input value={bg} onChange={(e) => setKey('Bg', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>

      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 14 }}>Description</div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Family</span>
        <FontPicker value={descFamily} onChange={(v) => setKey('DescFontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Size</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="range" min={8} max={32} value={descSize}
            onChange={(e) => setKey('DescFontSize', Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }} />
          <input type="number" min={8} max={48} value={descSize}
            onChange={(e) => setKey('DescFontSize', Number(e.target.value) || 11)}
            className="pl-mono" style={{ ...FIELD, width: 48, padding: '4px 6px' }} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Color</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(descColorShown) ? descColorShown : '#666666'} onChange={(hex) => setKey('DescColor', hex)} title="Description color" />
          <input value={descColorRaw} placeholder="follows title @ 70%"
            onChange={(e) => setKey('DescColor', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>

      <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 14, lineHeight: 1.55 }}>
        Edits apply to every {isSub ? 'sub-' : ''}category header in the catalog. Switch to <strong>Data</strong> above to rename, swap image, or edit the description text.
      </div>
    </div>
  );
}

function TextBody({ single, extraIds = [], scope, hasOverride, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const role = single.role;
  const ids = [single.id, ...extraIds];
  const overridePartial = overrides[single.id] && overrides[single.id].overrides;
  const eff = effectiveControls(role, scope, documentStyles, overridePartial);
  const fields = supportedFields(role, scope);
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';
  const metaNoGlobal = !isOverride && fields.length === 0;

  const apply = (field, value) => {
    onSnapshot?.();
    if (field === 'fontFamily') preloadAllFonts();
    if (isOverride) {
      const patch = overridePatch(field, value);
      if (patch) ids.forEach((id) => setOverride(id, role, patch));
    } else {
      const patch = globalPatch(role, field, value);
      if (patch) setDocumentStyle(patch); // document-wide — affects all
    }
  };

  const onClear = () => {
    onSnapshot?.();
    ids.forEach((id) => clearOverride(id));
  };

  if (metaNoGlobal) {
    return (
      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--warn)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 6 }}>↳ No global style</div>
          <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
            {roleLabel(role)} has no document-wide style of its own. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override it per element.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* The product title is the most guessable place (besides the image) to
            make ONE card bigger — so when a title is selected with "Just this"
            scope, surface the same per-card featured sizes. */}
        {role === 'productName' && isOverride && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Card size</div>
            <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 16px', lineHeight: 1.5 }}>
              Feature this card{ids.length > 1 ? ` (${ids.length} selected)` : ''}. Large = 2×2, Full = whole row.
            </div>
          </>
        )}

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Typography</div>

        {fields.includes('fontFamily') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Family</span>
            <FontPicker value={eff.fontFamily} onChange={(v) => apply('fontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
          </div>
        )}

        {fields.includes('sizeVariant') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Size step</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {['S', 'M', 'L'].map((v) => {
                const on = eff.sizeVariant === v;
                return (
                  <button key={v} onClick={() => apply('sizeVariant', v)} className="pl-mono pl-caps"
                    style={{
                      flex: 1, padding: '6px 0', fontSize: 10, cursor: 'pointer',
                      background: on ? accent : 'transparent',
                      color: on ? 'var(--bg)' : 'var(--fg-3)',
                      border: '1px solid ' + (on ? accent : 'var(--rule-2)'),
                      fontWeight: on ? 600 : 400,
                    }}>{v}</button>
                );
              })}
            </div>
          </div>
        )}

        {fields.includes('fontSize') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{fields.includes('sizeVariant') ? 'Exact px' : 'Size'}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={6} max={72} value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <input type="number" value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                className="pl-mono" style={{ ...FIELD, width: 52 }} />
            </div>
          </div>
        )}

        {fields.includes('fontWeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Weight</span>
            <select className="pl-mono" style={FIELD} value={eff.fontWeight}
              onChange={(e) => apply('fontWeight', e.target.value)}>
              {FONT_WEIGHTS.map((w) => (
                <option key={w.value} value={String(w.value)}>{w.label}</option>
              ))}
            </select>
          </div>
        )}

        {fields.includes('color') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Color</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ColorField value={/^#[0-9a-f]{6}$/i.test(eff.color) ? eff.color : '#000000'} onChange={(hex) => apply('color', hex)} title="Text color" />
              <input value={eff.color} onChange={(e) => apply('color', e.target.value)}
                className="pl-mono" style={FIELD} />
            </div>
          </div>
        )}

        {fields.includes('italic') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Italic</span>
            <button onClick={() => apply('italic', !eff.italic)} className="pl-mono"
              style={{
                width: 34, height: 28, fontStyle: 'italic', fontSize: 14, cursor: 'pointer',
                background: eff.italic ? accent : 'transparent',
                color: eff.italic ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (eff.italic ? accent : 'var(--rule-2)'),
              }}>I</button>
          </div>
        )}

        {fields.includes('lineHeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Line ht</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0.8} max={2.4} step={0.05} value={eff.lineHeight}
                onChange={(e) => apply('lineHeight', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 32, textAlign: 'right' }}>{Number(eff.lineHeight).toFixed(2)}</span>
            </div>
          </div>
        )}

        {fields.includes('letterSpacing') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Letter</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={-3} max={12} step={0.5} value={eff.letterSpacing}
                onChange={(e) => apply('letterSpacing', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{eff.letterSpacing}px</span>
            </div>
          </div>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This element has an override</div>
          <button onClick={onClear} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}

      {!isOverride && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
            Editing the catalog-wide {roleLabel(role).toLowerCase()} style — same field as "Per role" in the left Design panel. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override only this element.
          </div>
        </div>
      )}
    </div>
  );
}

const IMG_RATIOS = ['1:1', '3:4', '4:3', '16:9'];
const RATIO_CSS = { '1:1': '1 / 1', '3:4': '3 / 4', '4:3': '4 / 3', '16:9': '16 / 9' };
const CSS_RATIO = { '1 / 1': '1:1', '3 / 4': '3:4', '4 / 3': '4:3', '16 / 9': '16:9' };

function ImageBody({ single, extraIds = [], scope, hasOverride, onSnapshot, onReplaceImage }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const ids = [single.id, ...extraIds];
  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';

  // Effective values (override wins when in override scope).
  const ratio = isOverride && ov.aspectRatio
    ? (CSS_RATIO[ov.aspectRatio] || documentStyles.productImageRatio || '3:4')
    : (documentStyles.productImageRatio || '3:4');

  let fx = documentStyles.productImageFocalX ?? 50;
  let fy = documentStyles.productImageFocalY ?? 50;
  if (isOverride && typeof ov.objectPosition === 'string') {
    const m = ov.objectPosition.match(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/);
    if (m) { fx = parseFloat(m[1]); fy = parseFloat(m[2]); }
  }
  const opacity = ov.opacity != null ? Math.round(Number(ov.opacity) * 100) : 100;
  const bw = typeof ov.filter === 'string' && ov.filter.includes('grayscale');
  // The rendered photo URL for the filter-gallery thumbnails. Selection is
  // already DOM-resolved in this app, so reading the live <img> by element-id
  // is consistent and avoids re-deriving the image cascade here. Prefer a
  // replaced image, else the on-canvas <img>'s src.
  const liveSrc = (overrides[single.id] && overrides[single.id].imgSrc)
    || (typeof document !== 'undefined'
      && document.querySelector(`[data-element-id="${single.id}"]`)?.getAttribute('src'))
    || undefined;

  const before = () => onSnapshot?.();
  const setGlobal = (patch) => { before(); setDocumentStyle(patch); };
  const setOv = (patch) => { before(); ids.forEach((id) => setOverride(id, single.role, patch)); };

  const onRatio = (v) => {
    if (isOverride) setOv({ aspectRatio: RATIO_CSS[v] });
    else setGlobal({ productImageRatio: v });
  };
  const onFocus = (nx, ny) => {
    if (isOverride) setOv({ objectPosition: `${nx}% ${ny}%` });
    else setGlobal({ productImageFocalX: nx, productImageFocalY: ny });
  };

  // Image SIZE — the lever differs by layout. In Table, it's the literal image
  // column width (px). In the Visual grid there is no per-image width (each
  // image fills its card), so "size" is the column count, inverted: a bigger
  // image ⇒ fewer per row. We surface BOTH on one intuitive Size slider and
  // echo the resulting "/ row" so it ties back to the left Layout panel. This
  // is a catalog-wide layout setting, so it always writes globally (the grid
  // can't make one card a different width without the Featured mechanism).
  const renderer = pickRenderer(documentStyles);
  const isTableLayout = renderer === 'table';
  const cpr = documentStyles.cardsPerRow ?? 3;
  const pis = documentStyles.productImageSize ?? 40;

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Source</div>
        <button onClick={() => onReplaceImage?.(single.id, single.role)} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
          Replace image…
        </button>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Size</div>
        {isTableLayout ? (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Size</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={24} max={140} step={2} value={pis}
                onChange={(e) => setGlobal({ productImageSize: Number(e.target.value) })}
                style={{ flex: 1, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 42, textAlign: 'right' }}>{pis}px</span>
            </div>
          </div>
        ) : isOverride ? (
          // "Just this" in the visual grid = make THIS card bigger (featured).
          // A single image can't have its own width without spanning cells.
          <>
            <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: -2, lineHeight: 1.5 }}>
              Feature this card{ids.length > 1 ? ` (${ids.length} selected)` : ''}. Large = 2×2, Full = whole row.
            </div>
          </>
        ) : (
          <>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Size</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {/* Higher slider = bigger image = fewer columns (value = 7 − cardsPerRow). */}
                <input type="range" min={1} max={6} step={1} value={7 - cpr}
                  onChange={(e) => setGlobal({ cardsPerRow: 7 - Number(e.target.value) })}
                  style={{ flex: 1, accentColor: 'var(--accent)' }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 42, textAlign: 'right' }}>{cpr}/row</span>
              </div>
            </div>
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: -2, lineHeight: 1.5 }}>
              Catalog-wide grid. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to feature one card.
            </div>
          </>
        )}

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Crop &amp; fit</div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Ratio</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {IMG_RATIOS.map((r) => (
              <button key={r} onClick={() => onRatio(r)} className="pl-mono"
                style={{
                  flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
                  background: ratio === r ? accent : 'transparent',
                  color: ratio === r ? 'var(--bg)' : 'var(--fg-3)',
                  border: '1px solid ' + (ratio === r ? accent : 'var(--rule-2)'),
                }}>{r}</button>
            ))}
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Focus X</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fx}
              onChange={(e) => onFocus(Number(e.target.value), fy)}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fx}%</span>
          </div>
        </div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Focus Y</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fy}
              onChange={(e) => onFocus(fx, Number(e.target.value))}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fy}%</span>
          </div>
        </div>

        {isOverride && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Treatment</div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Opacity</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="range" min={0} max={100} value={opacity}
                  onChange={(e) => setOv({ opacity: Number(e.target.value) / 100 })}
                  style={{ flex: 1, accentColor: accent }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{opacity}%</span>
              </div>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Color</span>
              {/* Per-image colour — preset row (B&W/Sepia/Warm/…) + fine sliders.
                  Replaces the catalog-wide photo tone for just this image; clears
                  any legacy grayscale filter so the two controls never fight. */}
              <ImageColorControl
                value={ov.imgColor}
                src={liveSrc}
                templatePreset={documentStyles.photoBW ? 'bw' : 'true'}
                onChange={(c) => setOv({ imgColor: c, filter: bw ? null : ov.filter })}
              />
            </div>
          </>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This image has an override</div>
          <button onClick={() => { before(); ids.forEach((id) => clearOverride(id)); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}

      {!isOverride && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
            Editing the catalog-wide image style — same field as "Images" in the left Design panel. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override only this image.
          </div>
        </div>
      )}
    </div>
  );
}

// Cover logo (Front / Back). The brand logo is the default; a swap and a size
// scale ride the SAME per-element override map as product images (imgSrc +
// overrides.logoScale), so no page-context plumbing is needed and undo/persist
// cover it for free. Components render `overrides[id]?.imgSrc || brandLogo` at
// `overrides[id]?.overrides.logoScale`.
function LogoBody({ single, hasOverride, onSnapshot, onReplaceImage }) {
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const entry = overrides[single.id];
  const scale = entry?.overrides?.logoScale ?? 1;
  const swapped = !!entry?.imgSrc;

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Source</div>
        <button onClick={() => onReplaceImage?.(single.id, 'pageLogo')} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
          {swapped ? 'Replace logo…' : 'Use a different logo…'}
        </button>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 8, lineHeight: 1.5 }}>
          {swapped ? 'A custom logo is set for this page.' : 'Showing your brand logo from Profile.'}
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Size</div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Scale</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={50} max={220} value={Math.round(scale * 100)}
              onChange={(e) => { onSnapshot?.(); setOverride(single.id, 'pageLogo', { logoScale: Number(e.target.value) / 100 }); }}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{Math.round(scale * 100)}%</span>
          </div>
        </div>
      </div>

      {hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This logo is customised</div>
          <button onClick={() => { onSnapshot?.(); clearOverride(single.id); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Reset · use brand logo
          </button>
        </div>
      )}
    </div>
  );
}

function rowIdFromElementId(id) {
  const m = /^row-(.+?)::/.exec(id || '');
  return m ? m[1] : null;
}

function CardBody({ single, extraIds = [], hasOverride, onSnapshot }) {
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);
  const rows = useTableStore((s) => s.rows);

  const ids = [single.id, ...extraIds];
  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};

  // Linked-product readout — show a representative cell value without
  // re-deriving column semantics (first non-empty, non-image cell).
  const rid = rowIdFromElementId(single.id);
  const row = (rows || []).find((r) => String(r.id) === String(rid));
  const label = row
    ? (row.cells || []).map((c) => (c == null ? '' : String(c).trim()))
        .find((c) => c && !/^https?:|^data:image|\.(png|jpe?g|webp|gif|svg)$/i.test(c)) || `Row ${rid}`
    : `Row ${rid}`;

  const bg = ov.backgroundColor || '#ffffff';
  const borderC = (typeof ov.border === 'string' && (ov.border.match(/#[0-9a-fA-F]{3,8}|rgb[a]?\([^)]+\)/) || [])[0]) || '#e5e7eb';
  const radius = ov.borderRadius != null ? parseFloat(ov.borderRadius) || 0 : 0;
  const pad = ov.padding != null ? parseFloat(ov.padding) || 0 : 0;

  const setOv = (patch) => { onSnapshot?.(); ids.forEach((id) => setOverride(id, 'productCard', patch)); };

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Linked product</div>
        <div style={{ padding: '8px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', fontSize: 12, color: 'var(--fg)', marginBottom: 16, wordBreak: 'break-word' }}>
          {extraIds.length ? `${ids.length} cards selected` : label}
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Size</div>
        <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 16px', lineHeight: 1.5 }}>
          Feature this card{ids.length > 1 ? ` (${ids.length} selected)` : ''}. Large = 2×2, Full = whole row.
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Card style · override</div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Fill</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff'} onChange={(hex) => setOv({ backgroundColor: hex })} title="Card fill" />
            <input value={bg} onChange={(e) => setOv({ backgroundColor: e.target.value })}
              className="pl-mono" style={FIELD} />
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Border</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(borderC) ? borderC : '#e5e7eb'} onChange={(hex) => setOv({ border: `1px solid ${hex}` })} title="Card border" />
            <input value={borderC} onChange={(e) => setOv({ border: `1px solid ${e.target.value}` })}
              className="pl-mono" style={FIELD} />
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Radius</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={32} value={radius}
              onChange={(e) => setOv({ borderRadius: `${e.target.value}px` })}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{radius}px</span>
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Padding</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={40} value={pad}
              onChange={(e) => setOv({ padding: `${e.target.value}px` })}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{pad}px</span>
          </div>
        </div>
      </div>

      {hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This card has an override</div>
          <button onClick={() => { onSnapshot?.(); ids.forEach((id) => clearOverride(id)); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}
    </div>
  );
}

function MultiBody({ count }) {
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
      <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--warn)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 6 }}>↳ {count} elements</div>
        <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
          Shared / mixed multi-edit lands in Phase 4.7. Esc or click the background to clear.
        </div>
      </div>
    </div>
  );
}

// R3 — Quick-jump targets in the idle Inspector. Each entry maps an element
// role to the documentStyles keys that drive its typography (with fallback
// to body/head when the per-role key is null). Clicking the row selects the
// first matching element on the canvas, so the Inspector adapts and the
// "All …"-toggle becomes the catalog-wide edit path.
const QUICK_JUMP_ROLES = [
  { role: 'productName',  label: 'Product names',  fontKeys: ['nameFontFamily', 'headerFontFamily'], sizeKeys: ['nameFontSize', 'headerFontSize'] },
  { role: 'productPrice', label: 'Prices',         fontKeys: ['priceFontFamily', 'fontFamily'],      sizeKeys: ['priceFontSize', 'fontSize'] },
  { role: 'productDesc',  label: 'Descriptions',   fontKeys: ['descFontFamily', 'fontFamily'],       sizeKeys: ['descFontSize', 'fontSize'] },
  { role: 'sectionTitle', label: 'Section titles', fontKeys: ['headerFontFamily'],                   sizeKeys: ['headerFontSize'] },
];

function pickFirst(s, keys) {
  for (const k of keys) {
    const v = s[k];
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return undefined;
}

function DocumentInspector({ overrides }) {
  const rows = useTableStore((s) => s.rows);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const select = useCatalogSelectionStore((s) => s.select);
  const productCount = (rows || []).filter((r) => !r._groupHeader).length;
  const overrideCount = Object.values(overrides || {}).filter(
    (o) => o && o.overrides && Object.keys(o.overrides).length
  ).length;

  const onJump = (role) => {
    if (typeof document === 'undefined') return;
    const el = document.querySelector(`.pl-design-canvas [data-role="${role}"]`);
    if (!el) return;
    const id = el.getAttribute('data-element-id');
    if (id) {
      select(id, role);
      // Scroll element into view so the user sees what got picked.
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const roleCounts = useMemo(() => {
    if (typeof document === 'undefined') return {};
    const out = {};
    for (const r of QUICK_JUMP_ROLES) {
      try {
        out[r.role] = document.querySelectorAll(`.pl-design-canvas [data-role="${r.role}"]`).length;
      } catch { out[r.role] = 0; }
    }
    return out;
    // documentStyles/overrides change → DOM may have new elements; recompute.
    // Dep array references those state objects intentionally so the read
    // re-runs after a layout-affecting change, even though the function
    // body itself only reads the DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentStyles, overrides, rows]);

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16, background: 'var(--bg-3)', borderBottom: '1px solid var(--rule)' }}>
        <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.55 }}>
          <span className="pl-acid">↳ Tip:</span> Click any element on the page to inspect and edit it. Choose <strong>All …</strong> to change the global style, or <strong>Just this</strong> to override one element.
        </div>
      </div>

      <div style={{ padding: 20, borderBottom: '1px solid var(--rule)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Document</div>
        <div className="pl-mono" style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 6, fontSize: 11 }}>
          <span style={{ color: 'var(--fg-3)' }}>Products</span><span>{productCount}</span>
          <span style={{ color: 'var(--fg-3)' }}>Overrides</span>
          <span style={{ color: overrideCount ? 'var(--warn)' : 'var(--accent)' }}>
            {overrideCount} active
          </span>
        </div>
      </div>

      <div style={{ padding: 20 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Typography · jump to edit</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {QUICK_JUMP_ROLES.map((r) => {
            const font = pickFirst(documentStyles, r.fontKeys);
            const size = pickFirst(documentStyles, r.sizeKeys);
            const count = roleCounts[r.role] ?? 0;
            const enabled = count > 0;
            return (
              <button
                key={r.role}
                onClick={() => enabled && onJump(r.role)}
                disabled={!enabled}
                className="pl-mono"
                style={{
                  display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 8,
                  padding: '8px 10px', fontSize: 11, textAlign: 'left',
                  background: 'var(--bg-3)', color: enabled ? 'var(--fg)' : 'var(--fg-4)',
                  border: '1px solid var(--rule-2)', cursor: enabled ? 'pointer' : 'not-allowed',
                  borderRadius: 0,
                }}
                title={enabled ? `Select first ${r.label.toLowerCase().slice(0, -1)} on this page` : 'None on this page'}
              >
                <span style={{ color: enabled ? 'var(--fg)' : 'var(--fg-4)' }}>{r.label}</span>
                <span className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>
                  {font || '—'} · {size || '—'} · {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 10, lineHeight: 1.5 }}>
          Or click any element on the canvas — Inspector adapts to what you clicked.
        </div>
      </div>
    </div>
  );
}
