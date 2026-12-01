/* Selection-level dispatchers + empty/multi/data bodies for the catalog
   Inspector. Extracted verbatim from EditorInspector.jsx — no behaviour
   change. */

import useCatalogPageStore from '../../../store/useCatalogPageStore';
import useTableStore from '../../../store/useTableStore';
import { TEXT_INSPECTOR_ROLES } from '../../../lib/inspectorTextStyle';
import DataRowInspector from '../../table/inspectors/DataRowInspector';
import CategoryRowInspector from '../../table/inspectors/CategoryRowInspector';
import { deriveCategories, uncategorizedBucket } from '../../../utils/deriveCategories';
import { groupingToGroupBy } from '../../../lib/grouping';
import { FREE_ROLES, categoryFromElementId, rowIdFromElementId } from './helpers';
import { useT } from '../../../i18n/useI18n';
import { BodyPlaceholder, PositionControl, ContactFieldsControl, FreeElementPosition } from './controls';
import { PageBody, PageHeaderBody, PageFooterBody, PageNumberBody, DividerBody, CardRuleBody } from './pageBodies';
import { TextBody, ImageBody, LogoBody, CardBody, SectionBody, FreeElementBody, CoverBody } from './elementBodies';

// Renders the Tables-style vertical data form for the selected element.
// Embedded inside the Catalog Inspector's existing shell — DataRowInspector
// / CategoryRowInspector get hideChrome=true so they skip their own asides.
export function DataModeBody({ single, isCategorySelection, imageLookup }) {
  const t = useT();
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  const categoryImages = useTableStore((s) => s.categoryImages);
  const categoryDescriptions = useTableStore((s) => s.categoryDescriptions);
  const updateCategoryImage = useTableStore((s) => s.updateCategoryImage);
  const updateCategoryDescription = useTableStore((s) => s.updateCategoryDescription);
  const renameCategoryValue = useTableStore((s) => s.renameCategoryValue);
  const grouping = useCatalogPageStore((s) => s.documentStyles?.grouping);

  if (isCategorySelection) {
    const info = categoryFromElementId(single.id);
    if (!info) {
      return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>{t('selCantResolveCategory')}</div>;
    }
    const cats = deriveCategories(headers, rows);
    // 🔑 KAPITELBANDET FÖR TOMMA CELLER bär en påhittad etikett, inte ett värde
    // (`CatalogPage.jsx:1295` → `label || '(Uncategorized)'`), så `cats` kan per
    // definition aldrig innehålla det: `deriveCategories` hoppar över tomma
    // värden med flit. Fram till 2026-09-03 föll vi här tillbaka på ett
    // hopdiktat objekt UTAN `colIndex` — och då blev raden nedan
    // `headers[undefined]`, kolumnnamnet strängen "(Uncategorized)", och
    // omdöpningen en tyst `return`. Calle skrev "Caps", ingenting hände.
    //
    // Kolumnen är känd: det är den som driver kapitlen. Läs den ur samma
    // gruppering katalogen ritar efter, och låt bucketen bära sitt VERKLIGA
    // värde ('') med etiketten vid sidan av.
    const gb = groupingToGroupBy(grouping, headers);
    const uncatCol = info.type === 'sub' ? gb.secondaryColumnIndex : gb.columnIndex;
    const cat = cats.find((c) => c.name === info.name)
      || (uncatCol != null ? uncategorizedBucket(headers, rows, uncatCol, info.name) : null)
      || { key: info.name, name: info.name, type: info.type === 'sub' ? 'Subcategory' : 'Category', count: 0 };
    // Match canvas image precedence: library-tagged image first (so
    // Inspector thumbnail shows the same thing CategoryHeader renders),
    // override map (categoryImages[catKey]) as fallback. User uploads
    // still write to the override map via onImageChange, taking
    // precedence over library on the next read.
    const libraryImage = imageLookup?.getCategoryImage?.(cat.name) || '';
    const overrideImage = categoryImages[cat.key] || '';
    const effectiveImage = overrideImage || libraryImage;
    // Vilken kolumn driver den här kategoriraden? Läs den ur cat.colIndex —
    // INTE genom att splitta cat.key. Nyckeln är roll-baserad för rolltaggade
    // kolumner sedan lager 2 (`@category-1::Bedroom`), så en split hade gett
    // "@category-1" i stället för ett kolumnnamn och omdöpningen hade tyst
    // slutat hitta kolumnen.
    const headerName = headers?.[cat.colIndex]?.name ?? cat.key.split('::')[0];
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
    return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>{t('selCantResolveRow')}</div>;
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

// Structured-cover objects that can be repositioned (drag / arrow-key nudge).
// They get a Position footer in the inspector on top of their normal controls.
const COVER_ROLES = ['pageEyebrow', 'pageTitle', 'pageDescription', 'pageContact', 'pageLogo', 'coverDivider'];

export function SelectedBody({ single, extraIds = [], scope, hasOverride, onSnapshot, onReplaceImage, layoutProps, onEditData }) {
  const t = useT();
  const role = single.role;
  if (role === 'sectionTitle') return <SectionBody single={single} onSnapshot={onSnapshot} onEditData={onEditData} />;

  let body = null;
  if (TEXT_INSPECTOR_ROLES.includes(role)) {
    const text = <TextBody single={single} extraIds={extraIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} />;
    // The cover contact block adds WHICH fields to show above its typography —
    // honouring "click the block → choose details + style it" in one place.
    body = role === 'pageContact'
      ? (<><ContactFieldsControl single={single} scope={scope} onSnapshot={onSnapshot} />{text}</>)
      : text;
  } else if (role === 'productImage') {
    body = <ImageBody single={single} extraIds={extraIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} />;
  } else if (role === 'pageLogo') {
    body = <LogoBody single={single} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} />;
  } else if (role === 'productCard') {
    body = <CardBody single={single} extraIds={extraIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} />;
  } else if (role === 'coverDivider') {
    body = <DividerBody single={single} scope={scope} onSnapshot={onSnapshot} />;
  } else if (role === 'productRule') {
    body = <CardRuleBody single={single} scope={scope} onSnapshot={onSnapshot} />;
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
    body = <BodyPlaceholder kind={t('selElement')} phase="4.8" />;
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

export function MultiBody({ count }) {
  const t = useT();
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
      <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--warn)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 6 }}>{t('selNElements', count)}</div>
        <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
          {t('selMultiEditPhase')}
        </div>
      </div>
    </div>
  );
}

