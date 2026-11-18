import { useRef, useState } from 'react';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import { IMAGE_ROLES } from '../../utils/imageAnalyzer';
import { CATEGORY_ROLES, categoryLevelLabel, categoryRoleLabel, levelOfRole } from '../../lib/categoryLevels';
import { COLLECTION_ROLE, isCollectionRole } from '../../lib/collectionColumns';
import { ACCESSORY_ROLE, isAccessoryRole } from '../../lib/accessoryColumns';
import { FIELD, PanelPopover } from './panelControls';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { rememberOrder, reinsertAt } from '../../lib/columnOrderMemory';
import { pickRenderer } from '../../lib/layoutNormalize';
import FieldLabelStyle from './FieldLabelStyle';
import { FUNNEL, trackActivation } from '../../lib/activation';

// Roles surfaced in the "+ Add image column" dropdown when the user's library
// hasn't tagged any images with explicit roles yet. Once availableRoles has
// any real entries from the library, we surface those directly instead.
const SUGGESTED_ROLES = ['main', 'packshot', 'lifestyle', 'detail'];

// P1c category-columns-as-roles: tag a text column with a category-level
// role. MVP supports two levels — `category-1` (primary) and `category-2`
// (sub). Carl's vision: from these the Categories table auto-derives, the
// Group by-UI auto-detects levels, and category-image lookup gets a role
// dimension to match.

function collectFoldersByType(folders, type) {
  let result = [];
  for (const f of folders) {
    if (f.types?.includes(type)) result.push(f);
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, type));
  }
  return result;
}

function normalizeToArray(val) {
  if (Array.isArray(val)) return val;
  if (val) return [val];
  return [];
}

function roleLabel(role, t) {
  if (IMAGE_ROLES[role]) return t(IMAGE_ROLES[role].labelKey);
  // Custom roles + any tag the user typed — show capitalised as-is.
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function ColumnFilter({
  // Diskret utpekning av raden som hör till det man markerat i katalogen
  // (kort `selection-reveals-left-menu-row`). Accentkant + starkare etikett,
  // ingen bakgrundsplatta: raden ska läsas som "den här", inte som "vald".
  highlightIndex = null,
  headers, allHeaders, selectedColumns, onToggle,
  hideColumnHeaders, onHideColumnHeadersChange,
  tableHeaderHidden, onTableHeaderHiddenChange,
  showOrderColumn = false, onShowOrderColumnChange = null,
  hiddenColumnTitles = [], onHiddenColumnTitlesChange,
  // Catalog-only override: shown in the published catalog instead of header.name
  // when set. Keyed by real column index. Empty string / equal to header.name
  // = no override (cleaned out so the underlying data column name still flows
  // through unchanged for editor-side display).
  columnTitleOverrides = {}, onColumnTitleOverridesChange,
  productImageType, onProductImageTypeChange,
  categoryImageType, onCategoryImageTypeChange,
  // P1a images-as-roles-pipeline:
  // Roles surface as first-class toggleable columns. Each entry in
  // imageRoleColumns is a real role string (e.g. 'main', 'packshot'); each
  // renders as its own checkbox+drag row alongside the data columns.
  // availableRoles is the union of role tags present in the selected
  // product-image folders — drives the "+ Add image column" picker.
  imageRoleColumns = [], onImageRoleColumnsChange,
  imageRoleColumnPositions = {}, onImageRoleColumnPositionsChange,
  availableRoles = [],
  // Whether image-column headers in the rendered catalog should show the
  // role name ("Main", "Packshot", …) or stay blank. Hidden by default
  // because role labels usually duplicate what the thumbnail already says;
  // opt-in for users who want a labeled axis for their image columns.
  showImageColumnTitles = false, onShowImageColumnTitlesChange,
  fieldLabelDs = null, onFieldLabelStyleChange,
  // Gruppera efter (kort `sidebar-group-by-back`): samma state som inspektorns
  // grupp, en lins till. Bildvalen per nivå stannar i inspektorn.
  groupBy = null, onGroupByChange, categoryColumns = [],
}) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const columnOrderMemory = useUiPrefsStore((s) => s.catalogColumnOrderMemory);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const realHeaders = allHeaders || headers;
  const displayItems = headers.map((h) => {
    const realIndex = realHeaders.findIndex((rh) => rh.id === h.id);
    return { header: h, index: realIndex };
  }).filter((item) => item.index >= 0);

  const allSelected = displayItems.every(({ index }) => selectedColumns.includes(index));

  function toggleAll() {
    if (allSelected) {
      const displayIndices = new Set(displayItems.map((d) => d.index));
      onToggle(selectedColumns.filter((c) => !displayIndices.has(c)));
    } else {
      const allIndices = new Set([...selectedColumns, ...displayItems.map((d) => d.index)]);
      onToggle([...allIndices].sort((a, b) => a - b));
    }
  }

  // Drag state
  const dragFrom = useRef(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);

  // Inline-edit state for the catalog-only title override.
  const [editingIdx, setEditingIdx] = useState(null);
  const [editingDraft, setEditingDraft] = useState('');

  // "+ Add image column" popover — anchor rect captured at open (portal
  // positioning; null = closed).
  const [addRolePickerAnchor, setAddRolePickerAnchor] = useState(null);

  // P1c.1: role picker open state — which column index has its dropdown open
  // + the opener's rect for the portal popover. Outside click / Esc closes.
  const [rolePicker, setRolePicker] = useState(null); // { index, rect }

  // Layout-conditional controls (e.g. image-column titles are Table-only).
  const catalogDs = useCatalogPageStore((s) => s.documentStyles);
  const isTableLayout = pickRenderer(catalogDs) === 'table';
  // The quantity box is drawn where there is a row per product: the table and the cards.
  const orderShows = ['table', 'cards'].includes(pickRenderer(catalogDs));
  const setHeaderRole = useTableStore((s) => s.setHeaderRole);

  function commitOverride(realIdx, header, raw) {
    if (!onColumnTitleOverridesChange) return;
    const next = { ...columnTitleOverrides };
    const cleaned = (raw ?? '').trim();
    if (!cleaned || cleaned === header.name) delete next[realIdx];
    else next[realIdx] = cleaned;
    onColumnTitleOverridesChange(next);
  }

  function startEdit(realIdx) {
    setEditingIdx(realIdx);
    setEditingDraft(columnTitleOverrides[realIdx] ?? '');
  }

  function clearOverride(realIdx) {
    if (!onColumnTitleOverridesChange) return;
    if (!(realIdx in columnTitleOverrides)) return;
    const next = { ...columnTitleOverrides };
    delete next[realIdx];
    onColumnTitleOverridesChange(next);
  }

  // Image folders
  const productFolders = collectFoldersByType(folders, 'product');
  const categoryFolders = collectFoldersByType(folders, 'category');
  const productArr = normalizeToArray(productImageType);
  const categoryArr = normalizeToArray(categoryImageType);
  const hasActiveImages = productArr.length > 0 || categoryArr.length > 0;

  function toggleProductFolder(folderId) {
    const next = productArr.includes(folderId)
      ? productArr.filter((id) => id !== folderId)
      : [...productArr, folderId];
    onProductImageTypeChange(next);
  }

  function toggleCategoryFolder(folderId) {
    const next = categoryArr.includes(folderId)
      ? categoryArr.filter((id) => id !== folderId)
      : [...categoryArr, folderId];
    onCategoryImageTypeChange(next);
  }

  // Role-column ops
  function removeRoleColumn(role) {
    if (!onImageRoleColumnsChange) return;
    onImageRoleColumnsChange(imageRoleColumns.filter((r) => r !== role));
    if (onImageRoleColumnPositionsChange) {
      const next = { ...imageRoleColumnPositions };
      delete next[role];
      onImageRoleColumnPositionsChange(next);
    }
  }

  function addRoleColumn(role) {
    if (!onImageRoleColumnsChange) return;
    if (imageRoleColumns.includes(role)) return;
    onImageRoleColumnsChange([...imageRoleColumns, role]);
    setAddRolePickerAnchor(null);
  }

  // Build unified selected items list: data columns + per-role image columns.
  // Each role-column slot uses its remembered position among data columns,
  // clamped to the current data-column count so a renamed/removed column
  // doesn't strand a role at an invalid index.
  const selectedDataItems = selectedColumns
    .map((idx) => displayItems.find((d) => d.index === idx))
    .filter(Boolean)
    .map((d) => ({ ...d, _type: 'data' }));

  // Smart-hide: if the user has a data-image-library column with an explicit
  // imageRole, treat that as already-representing the role and suppress the
  // auto-derived role-row + addable-role entry for the same role. Without
  // this two columns render the exact same library images side-by-side.
  // Set built from currently-SELECTED image-library columns; unselected
  // data columns don't crowd the role list.
  const dataColumnRoles = new Set();
  for (const item of selectedDataItems) {
    const h = item.header;
    if (h?.type === 'image-library' && h.imageRole) {
      dataColumnRoles.add(h.imageRole);
    }
  }

  // Reduce-build: take role columns in their declared order, insert each at
  // its clamped position. Roles already covered by a data-image-library column
  // are skipped to avoid duplicate rendering.
  let unifiedSelected = [...selectedDataItems];
  for (const role of imageRoleColumns) {
    if (dataColumnRoles.has(role)) continue;
    const rawPos = typeof imageRoleColumnPositions[role] === 'number'
      ? imageRoleColumnPositions[role]
      : selectedDataItems.length;
    const pos = Math.min(Math.max(0, rawPos), unifiedSelected.length);
    unifiedSelected.splice(pos, 0, { _type: 'role', _role: role, _key: `_role_${role}` });
  }

  const unselectedItems = displayItems.filter(({ index }) => !selectedColumns.includes(index));

  // "Dölj" ska kännas som en STRÖMBRYTARE, inte som "ta bort och lägg sist".
  // Urvalslistan bär bara VILKA kolumner som visas; platsen bor i minnet
  // bredvid. Se src/lib/columnOrderMemory.js för regeln.
  const rememberColumnOrder = (order) => setPref('catalogColumnOrderMemory', rememberOrder(columnOrderMemory, order));
  function hideColumn(index) {
    // Minnet skrivs FÖRE bortplockningen, medan index fortfarande står på sin
    // plats — det är hela poängen. Efteråt är platsen borta.
    rememberColumnOrder(selectedColumns);
    onToggle(selectedColumns.filter((c) => c !== index));
  }
  function showColumn(index) {
    onToggle(reinsertAt(columnOrderMemory, selectedColumns, index));
  }

  // Drop handler. Rebuilds data-column order + per-role positions from the
  // new unified list. Per-role position = "how many data items precede it".
  function handleDrop(toIdx) {
    const fromIdx = dragFrom.current;
    if (fromIdx === null || fromIdx === toIdx) return;

    const items = [...unifiedSelected];
    const [moved] = items.splice(fromIdx, 1);
    items.splice(toIdx, 0, moved);

    const newDataOrder = [];
    const newPositions = { ...imageRoleColumnPositions };
    items.forEach((item) => {
      if (item._type === 'role') {
        newPositions[item._role] = newDataOrder.length;
      } else {
        newDataOrder.push(item.index);
      }
    });

    onToggle(newDataOrder);
    // Drar man om ska minnet följa med, annars pekar det på gårdagens ordning
    // nästa gång ett fält döljs och tas tillbaka.
    rememberColumnOrder(newDataOrder);
    if (onImageRoleColumnPositionsChange) onImageRoleColumnPositionsChange(newPositions);
    dragFrom.current = null;
    setDragOverIdx(null);
  }

  // Roles that can be added — first the library-discovered ones, then the
  // four canonical suggestions for users whose library isn't role-tagged yet.
  // De-duped, current selection + roles already covered by a selected data
  // image-library column filtered out (same smart-hide rule as above).
  const addableRoles = (() => {
    const set = new Set();
    const covered = (r) => imageRoleColumns.includes(r) || dataColumnRoles.has(r);
    for (const r of availableRoles) if (!covered(r)) set.add(r);
    for (const r of SUGGESTED_ROLES) if (!covered(r)) set.add(r);
    return [...set];
  })();

  // Only when there are actual folders to list — an active library with no
  // folders would render just the bare heading (looked like a leftover).
  const showImagesSection = productFolders.length > 0 || categoryFolders.length > 0;
  const canAddRoleColumns = !!onImageRoleColumnsChange && hasActiveImages;

  // Both a raw data "Image" column (URL cells) and the library can feed the same
  // slot. Render precedence is column URL → library match (PreviewCards cascade),
  // so surface a quiet hint — otherwise the library looks "ignored" wherever an
  // Image cell already holds a URL.
  const hasUrlImageColumn = selectedDataItems.some((it) => it.header?.type === 'image');
  const showSourceConflictHint = hasUrlImageColumn && productFolders.length > 0;

  const cbStyle = { accentColor: 'var(--accent)' };
  const imgBadge = { background: 'var(--accent-tint)', color: 'var(--accent)' };

  return (
    // data-column-filter: testets fäste på DEN HÄR listan. Sidomenyn renderar
    // samma rader i sin hopfällda form, och de rapporterar en storlek trots att
    // de är bortscrollade i sin overflow-container — ett test som siktade på
    // `[data-column-index]` utan att veta vilken lista klickade i tomma luften
    // och blev grönt på fel sak (mätt 2026-08-27: elementFromPoint gav
    // containern, inte kryssrutan).
    <div data-column-filter>
      <label className="flex items-center gap-2 mb-1" style={{ fontSize: 11, color: 'var(--fg-2)' }}>
        <input type="checkbox" checked={allSelected} onChange={toggleAll} style={cbStyle} />
        Select All
      </label>

      {/* Unified selected list (data + per-role image cols, draggable) */}
      {unifiedSelected.map((item, listIdx) => {
        const isDragOver = dragOverIdx === listIdx;

        if (item._type === 'role') {
          const role = item._role;
          return (
            <div
              key={item._key}
              className="flex items-center gap-1 font-medium mb-1 py-0.5 rounded transition-all pl-0.5"
              style={{ fontSize: 11, color: 'var(--accent)', borderLeft: '2px solid ' + (isDragOver ? 'var(--accent)' : 'transparent') }}
              draggable
              onDragStart={() => { dragFrom.current = listIdx; }}
              onDragOver={(e) => { e.preventDefault(); setDragOverIdx(listIdx); }}
              onDrop={() => handleDrop(listIdx)}
              onDragEnd={() => { dragFrom.current = null; setDragOverIdx(null); }}
              title={`Catalog image column — role: ${role}. Drag to reorder.`}
            >
              <span className="cursor-grab select-none text-[10px] leading-none" style={{ color: 'var(--fg-3)' }}>⠿</span>
              <input
                type="checkbox"
                checked={true}
                onChange={() => removeRoleColumn(role)}
                style={cbStyle}
                title="Uncheck to remove this image column from the catalog"
              />
              <span className="inline-flex items-center justify-center w-4 h-4 rounded shrink-0" style={imgBadge}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </span>
              <span className="flex-1 truncate">{roleLabel(role, t)}</span>
            </div>
          );
        }

        const { header, index } = item;
        const isSelected = true;
        const titleHidden = hiddenColumnTitles.includes(index);

        return (
          <div
            key={header.id}
            className="flex items-center gap-1 mb-1 rounded transition-all pl-0.5"
            // Ett stabilt fäste för raden. Utan det kunde ett test bara nå
            // kolumnerna via kryssrutornas ORDNINGSTAL — och listan börjar med
            // "Select All" och slutar med bildmapparnas rutor, så ordningstalen
            // pekar på fel saker. Attributet gör raden adresserbar för både
            // testet och utpekningen ovan.
            data-column-index={index}
            data-highlighted={index === highlightIndex ? 'true' : undefined}
            style={{
              fontSize: 11,
              color: index === highlightIndex ? 'var(--fg)' : 'var(--fg-2)',
              borderLeft: '2px solid ' + (isDragOver || index === highlightIndex ? 'var(--accent)' : 'transparent'),
            }}
            draggable
            onDragStart={() => { dragFrom.current = listIdx; }}
            onDragOver={(e) => { e.preventDefault(); setDragOverIdx(listIdx); }}
            onDrop={() => handleDrop(listIdx)}
            onDragEnd={() => { dragFrom.current = null; setDragOverIdx(null); }}
          >
            <span className="cursor-grab select-none text-[10px] leading-none" style={{ color: 'var(--fg-3)' }} title="Drag to reorder">⠿</span>
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => hideColumn(index)}
              style={cbStyle}
            />
            {header.type === 'image-library' && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded shrink-0" style={imgBadge} title="Image column">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </span>
            )}
            {editingIdx === index ? (
              <input
                type="text"
                value={editingDraft}
                placeholder={header.name}
                onChange={(e) => setEditingDraft(e.target.value)}
                onBlur={() => { commitOverride(index, header, editingDraft); setEditingIdx(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { commitOverride(index, header, editingDraft); setEditingIdx(null); }
                  if (e.key === 'Escape') { setEditingIdx(null); }
                }}
                autoFocus
                className="flex-1 min-w-0 pl-mono"
                style={{ ...FIELD, padding: '2px 6px', border: '1px solid var(--accent)' }}
              />
            ) : (
              <span
                className="flex-1 truncate cursor-text"
                style={columnTitleOverrides[index] ? { color: 'var(--accent)', fontWeight: 500 } : undefined}
                title={columnTitleOverrides[index]
                  ? `Catalog override: "${columnTitleOverrides[index]}" (raw: "${header.name}"). Click to edit, double-click to clear.`
                  : `Click to set a catalog-only title (raw: "${header.name}")`}
                onClick={() => startEdit(index)}
                onDoubleClick={() => clearOverride(index)}
              >
                {columnTitleOverrides[index] || header.name}
              </span>
            )}
            {/* P1c.1 category-role pille — only on plain text columns. Uses the
                warn token (not accent) so a category tag reads distinct from
                the selection accent. */}
            {header.type === 'text' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRolePicker(rolePicker?.index === index
                    ? null
                    : { index, rect: e.currentTarget.getBoundingClientRect() });
                }}
                className="text-[10px] px-1.5 py-[1px] rounded transition-colors"
                style={header.role
                  ? { border: '1px solid var(--warn)', background: 'color-mix(in srgb, var(--warn) 14%, transparent)', color: 'var(--warn)', fontWeight: 500 }
                  : { border: '1px solid transparent', color: 'var(--fg-4)' }}
                title={header.role
                  ? `Column role: ${header.role}. Click to change.`
                  : 'Tag this column as a category level (Categories table & Group by), the Collection column, or the Accessory-of link'}
              >
                {header.role
                  ? `🏷 ${isCollectionRole(header.role)
                      ? t('collectionRoleTag')
                      : isAccessoryRole(header.role)
                        ? t('columnTypeAccessory')
                        : categoryRoleLabel(t, header.role)}`
                  : '🏷'}
              </button>
            )}
            <button
              onClick={() => {
                const next = titleHidden
                  ? hiddenColumnTitles.filter((i) => i !== index)
                  : [...hiddenColumnTitles, index];
                onHiddenColumnTitlesChange?.(next);
              }}
              className="p-0.5 rounded transition-colors"
              style={{ color: titleHidden ? 'var(--accent)' : 'var(--fg-3)' }}
              title={titleHidden ? 'Show title' : 'Hide title'}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {titleHidden ? (
                  <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></>
                ) : (
                  <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>
                )}
              </svg>
            </button>
          </div>
        );
      })}

      {/* Role tag menu — portalled so it always fits regardless of panel
          width; outside click / Esc closes without forcing a choice. */}
      {rolePicker && (() => {
        const pickedHeader = displayItems.find((d) => d.index === rolePicker.index)?.header;
        return (
          <PanelPopover anchorRect={rolePicker.rect} align="right" minWidth={180} onClose={() => setRolePicker(null)}>
            {[
              { value: null, label: t('noCategoryTag') },
              ...CATEGORY_ROLES.map((r) => ({ value: r, label: categoryLevelLabel(t, levelOfRole(r)) })),
              { value: COLLECTION_ROLE, label: t('collectionRoleTag') },
              { value: ACCESSORY_ROLE, label: t('columnTypeAccessory') },
            ].map((opt) => {
              const active = (pickedHeader?.role || null) === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    setHeaderRole(rolePicker.index, opt.value);
                    setRolePicker(null);
                  }}
                  className="w-full text-left px-2 py-1 text-xs"
                  style={active
                    ? { background: 'color-mix(in srgb, var(--warn) 14%, transparent)', color: 'var(--warn)', fontWeight: 500 }
                    : { color: 'var(--fg)' }}
                >
                  {opt.label}
                </button>
              );
            })}
          </PanelPopover>
        );
      })()}

      {/* + Add image column — only when the library is active. */}
      {canAddRoleColumns && addableRoles.length > 0 && (
        <div>
          <button
            type="button"
            onClick={(e) => setAddRolePickerAnchor(addRolePickerAnchor ? null : e.currentTarget.getBoundingClientRect())}
            className="flex items-center gap-1.5 mt-1 mb-1 py-0.5 px-0.5 transition-colors"
            style={{ fontSize: 11, color: 'var(--accent)', background: 'transparent', border: 0, cursor: 'pointer' }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>{t('addImageColumn')}</span>
          </button>
          {addRolePickerAnchor && (
            <PanelPopover anchorRect={addRolePickerAnchor} minWidth={140} onClose={() => setAddRolePickerAnchor(null)}>
              {addableRoles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => addRoleColumn(role)}
                  className="w-full text-left px-2 py-1 text-xs flex items-center gap-1.5"
                  style={{ color: 'var(--fg)' }}
                >
                  <span className="inline-flex items-center justify-center w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }}>
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                  </span>
                  {roleLabel(role, t)}
                  {!availableRoles.includes(role) && (
                    <span className="text-[10px] ml-auto" style={{ color: 'var(--fg-4)' }}>suggested</span>
                  )}
                </button>
              ))}
            </PanelPopover>
          )}
        </div>
      )}

      {/* Unselected data columns */}
      {unselectedItems.map(({ header, index }) => (
        <div key={header.id} data-column-index={index} className="flex items-center gap-1 mb-1 border-l-2 border-transparent pl-0.5" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          <div className="w-[10px]" />
          <input
            type="checkbox"
            checked={false}
            onChange={() => showColumn(index)}
            style={cbStyle}
          />
          <span className="flex-1">{header.name}</span>
        </div>
      ))}

      {/* Image folder selection — folder list is the source of the library. */}
      {showImagesSection && (
        <>
          <div className="mt-3 mb-2 pt-2" style={{ borderTop: '1px solid var(--rule)' }}>
            {/* Master toggle for the whole image library. Unchecking clears every
                folder below in one move (previously the only way was hunting the
                per-folder checkboxes). The badge + "(from folders below)" label
                makes it read as distinct from the raw data "Image" column. */}
            <label className="flex items-center gap-2 cursor-pointer" style={{ fontSize: 11, color: 'var(--fg-2)' }}>
              <input
                type="checkbox"
                checked={hasActiveImages}
                onChange={() => {
                  if (hasActiveImages) {
                    onProductImageTypeChange?.([]);
                    onCategoryImageTypeChange?.([]);
                  } else {
                    onProductImageTypeChange?.(productFolders.map((f) => f.id));
                    onCategoryImageTypeChange?.(categoryFolders.map((f) => f.id));
                  }
                }}
                style={cbStyle}
                title="Toggle the whole image library on/off — unchecking clears all folders below"
              />
              <span className="inline-flex items-center justify-center w-4 h-4 rounded shrink-0" style={imgBadge}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </span>
              <span className="flex-1">Images library <span style={{ color: 'var(--fg-4)' }}>(from folders below)</span></span>
            </label>
          </div>

          {showSourceConflictHint && (
            <div
              className="mb-2"
              style={{
                fontSize: 10.5, lineHeight: 1.45, color: 'var(--fg-3)',
                background: 'var(--bg-3)', border: '1px solid var(--rule-2)',
                borderRadius: 4, padding: '5px 8px',
              }}
            >
              Both an <strong style={{ color: 'var(--fg-2)' }}>Image</strong> column and the library are
              active. When a row's Image cell has a URL it's used first — the library fills in only where
              that cell is empty.
            </div>
          )}

          {productFolders.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xs px-1.5 py-0.5 rounded-md" style={{ background: 'var(--bg-3)' }}>📷</span>
                <span className="flex-1" style={{ fontSize: 11, color: 'var(--fg-2)' }}>Product Images</span>
              </div>
              {productFolders.map((f) => (
                <label key={f.id} className="flex items-center gap-2 mb-0.5 ml-5 cursor-pointer" style={{ fontSize: 11, color: 'var(--fg-2)' }}>
                  <input
                    type="checkbox"
                    checked={productArr.includes(f.id)}
                    onChange={() => toggleProductFolder(f.id)}
                    style={cbStyle}
                  />
                  {f.name}
                </label>
              ))}
            </div>
          )}

          {categoryFolders.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xs px-1.5 py-0.5 rounded-md" style={{ background: 'var(--bg-3)' }}>📷</span>
                <span className="flex-1" style={{ fontSize: 11, color: 'var(--fg-2)' }}>Category Images</span>
              </div>
              {categoryFolders.map((f) => (
                <label key={f.id} className="flex items-center gap-2 mb-0.5 ml-5 cursor-pointer" style={{ fontSize: 11, color: 'var(--fg-2)' }}>
                  <input
                    type="checkbox"
                    checked={categoryArr.includes(f.id)}
                    onChange={() => toggleCategoryFolder(f.id)}
                    style={cbStyle}
                  />
                  {f.name}
                </label>
              ))}
            </div>
          )}
        </>
      )}

      <hr className="my-2" style={{ border: 0, borderTop: '1px solid var(--rule)' }} />
      {/* Two different things that used to share one flag (fixed 2026-08-23):
          in a TABLE the switch means the <thead> row; in cards/grid/editorial it
          means the per-field "PRODUCT NAME:" prefixes. Showing the one that
          actually applies to the current layout keeps the other from looking
          broken (toggling it did nothing visible). The table variant also lives
          under the Table button in Layout — same store field, no drift. */}
      {isTableLayout ? (
        <label className="flex items-center gap-2" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          <input
            type="checkbox"
            checked={!!tableHeaderHidden}
            onChange={(e) => onTableHeaderHiddenChange?.(e.target.checked)}
            style={cbStyle}
          />
          {t('colHideTableHeaders')}
        </label>
      ) : (
        <label className="flex items-center gap-2" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          <input
            type="checkbox"
            checked={hideColumnHeaders}
            onChange={(e) => onHideColumnHeadersChange(e.target.checked)}
            style={cbStyle}
            data-toggle="hide-field-labels"
          />
          {t('colHideFieldLabels')}
        </label>
      )}
      {/* Ruta för antal (kort tpl-gallery-by-purpose, Calle 2026-11-18): en kolumn
          man slår på som vilken annan, så en prislista blir ett orderblad. Fanns
          förut bara per delningslänk (shareCatalog.js). Lookbook har ingen rad
          per produkt att skriva på, så där säger raden det i stället. */}
      {onShowOrderColumnChange && (
        <label className="flex items-center gap-2" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          <input
            type="checkbox"
            checked={!!showOrderColumn}
            onChange={(e) => onShowOrderColumnChange(e.target.checked)}
            style={cbStyle}
            data-toggle="order-column"
          />
          {t('colOrderColumn')}
          {showOrderColumn && !orderShows && <span style={{ color: 'var(--fg-4)' }}>· {t('colOrderColumnNotHere')}</span>}
        </label>
      )}
      {/* GRUPPERA EFTER I PRODUKTINFO (Fable-dom 2026-11-05): grupperingen
          pekar ut EN kolumn, och kolumnerna bockas här — det som grupperar bor
          hos det som grupperas. Samma i Tabell och Visual. Utan kategorikolumn
          finns inget att välja: raden hoppas tyst över. */}
      {groupBy && onGroupByChange && categoryColumns.length > 0 && (() => {
        const labelOf = (c) => categoryRoleLabel(t, c.header.role) || c.header.name;
        const on = groupBy.enabled && groupBy.columnIndex !== null && groupBy.columnIndex !== undefined;
        const sec = on ? groupBy.secondaryColumnIndex : null;
        const value = !on ? '' : (sec !== null && sec !== undefined ? `${groupBy.columnIndex}>${sec}` : String(groupBy.columnIndex));
        const opts = categoryColumns.map((c) => ({ value: String(c.index), label: labelOf(c) }));
        if (categoryColumns.length >= 2) {
          const [a, b] = categoryColumns;
          opts.push({ value: `${a.index}>${b.index}`, label: `${labelOf(a)} › ${labelOf(b)}` });
        }
        if (value && !opts.some((o) => o.value === value)) {
          const find = (i) => categoryColumns.find((c) => c.index === Number(i));
          const [p1, p2] = value.split('>');
          opts.push({ value, label: [find(p1), find(p2)].filter(Boolean).map(labelOf).join(' › ') || value });
        }
        return (
          <label className="flex items-center gap-2 mt-2" style={{ fontSize: 11, color: 'var(--fg-3)' }} title={t('colGroupByTitle')}>
            <span style={{ flexShrink: 0 }}>{t('inspGroupBy')}</span>
            <select
              data-group-by-select
              value={value}
              onChange={(e) => {
                const v = e.target.value;
                if (!v) {
                  onGroupByChange({ ...groupBy, enabled: false, columnIndex: null, secondaryColumnIndex: null });
                  trackActivation(FUNNEL.GROUP_BY_CHANGED, { via: 'sidebar', levels: 0 });
                  return;
                }
                const [p1, p2] = v.split('>').map(Number);
                const secondaryColumnIndex = Number.isFinite(p2) ? p2 : null;
                onGroupByChange({ ...groupBy, enabled: true, columnIndex: p1, secondaryColumnIndex });
                trackActivation(FUNNEL.GROUP_BY_CHANGED, { via: 'sidebar', levels: secondaryColumnIndex === null ? 1 : 2 });
              }}
              style={{ ...FIELD, flex: 1, minWidth: 0, fontSize: 11 }}
            >
              <option value="">{t('colGroupByNone')}</option>
              {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        );
      })()}
      {/* Etikettens stil bor bredvid knappen som slår på den (kort
          `insp-field-label-next-to-labels`). Bara när etiketterna syns och bara
          i kortmallen, den enda renderaren som läser stilen. */}
      {!isTableLayout && !hideColumnHeaders && fieldLabelDs && onFieldLabelStyleChange
        && pickRenderer(fieldLabelDs) === 'cards' && (
        <FieldLabelStyle ds={fieldLabelDs} onChange={onFieldLabelStyleChange} />
      )}
      {/* Image-column titles only exist in the Table layout (cards render no
          per-column headers), so the toggle hides outside it. Needs an image
          column on the page too. */}
      {isTableLayout && imageRoleColumns.length > 0 && onShowImageColumnTitlesChange && (
        <label className="flex items-center gap-2 mt-1" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          <input
            type="checkbox"
            checked={!!showImageColumnTitles}
            onChange={(e) => onShowImageColumnTitlesChange(e.target.checked)}
            style={cbStyle}
          />
          Show image column titles
        </label>
      )}
    </div>
  );
}
