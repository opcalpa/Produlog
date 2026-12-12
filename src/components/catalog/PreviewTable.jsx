import { forwardRef, Fragment, useState, useEffect } from 'react';
import { formatCellValue } from '../../utils/formatCell';
import { isAccessoryRole } from '../../lib/accessoryColumns';
import { pickTextColor, luminance, ensureReadable } from '../../utils/contrast';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogVisibility from '../../store/useCatalogVisibility';
import CardCustomMenu, { surfaceMenuTarget } from '../customizer/CardCustomMenu';
import { applyStyle, overrideStyle, overrideImageSrc, overrideImgColor, cellElementId, cardElementId, nameElementId, imageElementId, columnHeaderElementId, categoryElementId, ROLE } from '../../lib/catalogOverrides';
import { imageTreatment } from './roleTypography';
import { nameStyle, metaStyle, priceStyle, columnHeaderStyle, scaledPx } from './roleTypography';
import ColorChips, { parseColors } from './ColorChips';
import { resolveImageRoleColumns, resolveImageRoleColumnPositions, imageRolesNotCoveredByData } from '../../lib/imageRoleColumns';
import useFieldDrag from './useFieldDrag';
import useImageFailures from '../../store/useImageFailures';
import { isImagelessSection } from '../../lib/sectionStyles';

// Light-weight role-name capitaliser for table header cells. Avoids dragging
// the full IMAGE_ROLES + i18n table in here — Table header text is short
// enough that "Main" / "Packshot" / "Lifestyle" reads fine in both locales.
function capitalise(s) {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

import { NAME_PATTERNS, SKU_PATTERNS, isPriceHeader, placeholderInitial, isWholesaleName, wholesalePriceColumnIndex } from '../../utils/cardColumns';

function FallbackThumbnail({ src, size, bgColor, productName, sku, categoryName, accentColor, font, imgStyle }) {
  const [failed, setFailed] = useState(false);
  // Ett omförsök ska verkligen HÄMTA om: den lokala flaggan nollställs och
  // `key={retryToken}` monterar om <img> så webbläsaren går ut på nätet igen.
  // Utan bådadera hade knappen sett ut att göra något utan att göra det.
  const retryToken = useImageFailures((st) => st.retryToken);
  useEffect(() => { setFailed(false); }, [retryToken]);

  if (src && !failed) {
    return (
      <img
        key={retryToken}
        src={src}
        alt=""
        className="object-cover rounded"
        style={{
          width: size,
          height: size,
          backgroundColor: bgColor,
          display: 'inline-block',
          verticalAlign: 'middle',
          ...imgStyle,
        }}
        onError={() => { setFailed(true); useImageFailures.getState().note(src); }}
        onLoad={() => useImageFailures.getState().noteOk(src)}
      />
    );
  }

  const initialSize = Math.max(16, Math.round(size * 0.5));
  const labelFontSize = Math.max(6, Math.round(size * 0.14));
  const showLabel = size >= 48 && !!categoryName;
  const letterColor = pickTextColor(accentColor);

  return (
    <div
      className="rounded"
      style={{
        width: size,
        height: size,
        backgroundColor: bgColor,
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '3px',
        verticalAlign: 'middle',
        overflow: 'hidden',
      }}
    >
      <span
        style={{
          width: initialSize,
          height: initialSize,
          borderRadius: '50%',
          backgroundColor: accentColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: Math.round(initialSize * 0.45),
          fontWeight: 500,
          color: letterColor,
          fontFamily: font,
          lineHeight: 1,
        }}
      >
        {placeholderInitial(productName, sku)}
      </span>
      {showLabel && (
        <span
          style={{
            fontSize: labelFontSize,
            color: '#9ca3af',
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            maxWidth: '90%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            lineHeight: 1,
          }}
        >
          {categoryName}
        </span>
      )}
    </div>
  );
}

const PreviewTable = forwardRef(function PreviewTable(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex, accessories, onReorderColumn, fieldLabels, liftLeadingChapters = true },
  ref
) {
  const visibleHeaders = selectedColumns.map((i) => headers[i]).filter(Boolean);
  const ds = documentStyles || {};
  const overrides = useCatalogPageStore((s) => s.overrides);
  // Högerklick på en rad (kort insp-what-then-how): samma meny som korten.
  // Bara i editorn: storen är tom i delningsvyn och PDF:en.
  const inEditor = useCatalogVisibility((s) => !!s.v);
  const [rowMenu, setRowMenu] = useState(null);
  const onTableContextMenu = inEditor ? (e) => {
    const elementId = surfaceMenuTarget(e);
    const m = /^row-(.+?)::/.exec(elementId || '');
    if (!m) return;
    e.preventDefault();
    setRowMenu({ rowId: m[1], x: e.clientX, y: e.clientY, elementId });
  } : undefined;

  // Dra en KOLUMNRUBRIK för att flytta kolumnen — samma hook som korten, så
  // gesten, greppet och skyddet mot text-drag/tolknings-overlay är identiska.
  // Kolumnrubriken är redan ett eget objekt (data-role tableColumnHeader), så
  // greppet får samma hem som fältgreppet har på korten. Inert (renderar
  // ingenting) utan handler: mätpasset och PDF:en förblir byte-identiska.
  // `onReorder(fromCi, toCi)` får riktiga kolumnindex; ordningen ägs av
  // catalogSelectedColumns, inte av cardFieldOrder (Calle 2026-08-26).
  const columnDrag = useFieldDrag(onReorderColumn, fieldLabels);
  const TH_ROW = '__thead';

  // P1a images-as-roles: Table renders ONE image column per declared role.
  // Position per role comes from imageRoleColumnPositions; ties resolve in
  // declared order (same rule as ColumnFilter so the editor preview matches
  // what users dragged). When the library is silent, the role list is empty
  // and no image columns are emitted.
  const hasActiveImages = !!(imageLookup?.hasProductImages || imageLookup?.hasCategoryImages);
  const imageRoleColumns = resolveImageRoleColumns(ds, hasActiveImages);
  const imageRoleColumnPositions = resolveImageRoleColumnPositions(ds, imageRoleColumns);
  // Image-column headers are hidden by default — the thumbnail itself
  // identifies the column. Users can opt in via ColumnFilter's "Show image
  // column titles" checkbox when they want a labeled axis.
  const showImageColTitle = !!ds.showImageColumnTitles;

  const nameColRealIndex = (() => {
    for (const ci of selectedColumns) {
      const h = headers[ci];
      if (h && NAME_PATTERNS.test((h.name || '').trim())) return ci;
    }
    // Fallback: first non-image text column that isn't SKU-ish, then any.
    let firstText = -1;
    for (const ci of selectedColumns) {
      const h = headers[ci];
      if (!h || h.type === 'image' || h.type === 'image-library') continue;
      if (firstText < 0) firstText = ci;
      if (!SKU_PATTERNS.test((h.name || '').trim())) return ci;
    }
    return firstText;
  })();
  const catColRealIndex = headers.findIndex(
    (h) => h && (h.type === 'category' || /category|kategori/i.test(h.name || ''))
  );
  const placeholderFont = ds.headerFontFamily || ds.fontFamily || 'Arial';
  // Adapt placeholder colors to page background so the letter-circle reads
  // on dark templates (Luxury Noir) the same as on light ones.
  const pageBgLum = luminance(ds.catalogBgColor || '#ffffff');
  const isDarkPage = pageBgLum < 0.35;
  const placeholderAccent = ds.borderColor || (isDarkPage ? '#4b5563' : '#cbd5e1');
  const placeholderBg = ds.productImageBg || (isDarkPage ? '#2a2a2a' : '#f3f4f6');

  // Build unified column list with one image column per role, inserted at
  // each role's remembered position. Same reduce-build the ColumnFilter uses,
  // so editor and rendered catalog agree on column ordering.
  const columns = [];
  visibleHeaders.forEach((h, vi) => {
    // The accessory-link column is relationship data — it renders as nested
    // sub-rows under each parent, never as a raw ref-list column.
    if (isAccessoryRole(h.role)) return;
    columns.push({ type: 'data', header: h, realIndex: selectedColumns[vi] });
  });
  // En roll som redan bärs av en vald bildkolumn ritas inte en gång till
  // (samma regel som listan Produktinfo, imageRolesNotCoveredByData).
  for (const role of imageRolesNotCoveredByData(imageRoleColumns, headers, selectedColumns)) {
    const dataCount = columns.filter((c) => c.type === 'data').length;
    const rawPos = typeof imageRoleColumnPositions[role] === 'number'
      ? imageRoleColumnPositions[role]
      : dataCount;
    const pos = Math.min(Math.max(0, rawPos), columns.length);
    columns.splice(pos, 0, { type: 'image', role });
  }
  // Linesheet order column (fable-4): an empty write-in column appended last,
  // so a printed/shared linesheet doubles as an order form.
  if (ds.showOrderColumn) columns.push({ type: 'order' });
  const colCount = columns.length;
  const firstImageRole = columns.find((c) => c.type === 'image')?.role;

  // Linesheet price mode (fable-4): 'wholesale' renders the wholesale column's
  // values (and title) in place of the retail price column — used per share
  // link via the snapshot's documentStyles, the editor's own state untouched.
  const priceSwap = (() => {
    if (ds.priceMode !== 'wholesale') return null;
    const to = wholesalePriceColumnIndex(headers);
    const from = headers.findIndex((h) => isPriceHeader(h) && !isWholesaleName(h?.name));
    return to >= 0 && from >= 0 && to !== from ? { from, to } : null;
  })();

  // Contrast-aware fallbacks so dark-themed pages don't end up with the default
  // slate-grey text invisible against a near-black background.
  const pageBg = ds.catalogBgColor || '#ffffff';
  const cellBg = ds.cellBg || pageBg;
  const headerBg = ds.headerBg || '#f3f4f6';
  const groupBg = ds.groupHeaderBg || pageBg;
  const tableStyle = {
    fontFamily: ds.fontFamily,
    fontSize: ds.fontSize ? scaledPx(ds, ds.fontSize) : undefined,
    borderColor: ds.borderColor,
    backgroundColor: pageBg,
  };
  // Contrast guard on every table surface: an explicit text color only wins
  // while it's readable against its background. Mismatched stored styles
  // (light-template text on a stale dark cell fill) must never render
  // illegible — the guard falls back to a readable pick instead.
  // columnHeaderStyle har color: undefined utan egen kolumnrubrikfärg, vilket
  // nollade vaktens färg (Luxury Noir som tabell: svart på #0a0a0a, mätt 2026-12-03).
  const thStyle = {
    fontFamily: ds.headerFontFamily,
    fontSize: ds.headerFontSize ? scaledPx(ds, ds.headerFontSize) : undefined,
    fontWeight: ds.headerBold === false ? 'normal' : 'bold',
    backgroundColor: headerBg,
    color: ensureReadable(ds.headerColor, headerBg),
    borderColor: ds.borderColor,
  };
  const tdStyle = {
    color: ensureReadable(ds.cellColor, cellBg),
    borderColor: ds.borderColor,
    backgroundColor: cellBg,
  };
  const groupStyle = {
    backgroundColor: ds.groupHeaderBg,
    color: ensureReadable(ds.groupHeaderColor, groupBg),
    borderColor: ds.borderColor,
  };
  const productImgSize = ds.productImageSize ?? 40;
  const categoryImgSize = ds.categoryImageSize ?? 32;

  // Border style: 'cells' (all), 'rows' (horizontal only), 'none'
  const bs = ds.tableBorderStyle || 'cells';
  const tableBorderClass = bs === 'cells' ? 'border' : '';
  const cellBorderClass = bs === 'cells' ? 'border' : bs === 'rows' ? 'border-b' : '';

  // 🔑 KAPITEL SOM BÖRJAR SIDAN STÅR ÖVER KOLUMNRUBRIKERNA (Calle 2026-11-05:
  // "dom hamnar alltid under nu"). Rubrikerna hör till raderna, bandet till
  // kapitlet: ordningen på en sida är kapitel → rubriker → rader, som i en
  // tryckt prislista. Mitt på sidan står bandet kvar mellan raderna (där
  // upprepas inga rubriker). Samma element-id, så selektion och stilar följer.
  // Höjden är densamma var bandet än ritas, så pagineringen påverkas inte.
  let leadingBands = 0;
  // Mättabellen (usePagination) räknar EN <tr> per rad, så där lyfts inget.
  if (liftLeadingChapters && !ds.tableHeaderHidden) {
    while (leadingBands < rows.length && rows[leadingBands]._groupHeader) leadingBands += 1;
  }
  function renderGroupRow(row, rowIndex, asBlock) {
            const isSubGroup = row._groupLevel === 1;
            // Try to get category image from image library
            const libraryCategoryImage = imageLookup?.getCategoryImage(row.categoryName);
            // Samma vakt som kort-läget: dölj-valet slår bibliotekets uppslag.
            const categoryImage = row.categoryImageHidden ? '' : (libraryCategoryImage || row.categoryImage);

            const subGroupStyle = isSubGroup ? {
              ...groupStyle,
              fontSize: (parseFloat(groupStyle?.fontSize) || 14) * 0.85,
              paddingLeft: '1.5rem',
              opacity: 0.9,
            } : groupStyle;

            // ── BANDETS BEHANDLING I TABELL-LÄGET ────────────────────────────
            //
            // Calle 2026-09-02: "styling options visas ju där i inspectorn men
            // gör ingen skillnad när Table-läget är inställt … den är alltid
            // lika tjock." MÄTT: tabellvägen (usePagination → PreviewTable) fick
            // aldrig `categoryHeaderStyle` — bara kort-vägen (CategoryHeader)
            // läste den. Väljaren var alltså inert i exakt det läge Calle kör.
            //
            // Handarbetsgrindens omvändning säger att en kontroll vars nyckel
            // renderaren ignorerar inte får finnas i panelen. Här är svaret att
            // BYGGA grenen i stället för att dölja kontrollen: behandlingen är
            // det han vill åt, inte färre val.
            //
            // `full-page` finns INTE här och erbjuds inte heller i panelen i
            // tabell-läget: den kräver en sidbrytning vid varje kapitel, och
            // usePagination har ingen sådan notion. Att rita något som SER ut
            // som en helsida utan att bryta sidan hade varit en kontroll som
            // ljuger — samma klass som kryssrutan 2026-08-28.
            const bandStyle = isSubGroup
              ? ((ds.subCategoryHeaderStyle || ds.categoryHeaderStyle) === 'banner' ? 'banner' : 'inline')
              : (ds.categoryHeaderStyle || 'inline');
            // EN KARAKTÄR = ETT DOMINANT ELEMENT (Fable-domen §8). Fram till
            // 2026-09-02 varierade de fyra bara i LUFT — samma komposition,
            // olika padding. Nu äger varje karaktär sitt eget dominanta
            // element, och tre av dem är BILDLÖSA med avsikt.
            const bandPad = {
              inline: '8px 12px', rule: '10px 12px 14px', numbered: '22px 12px 18px',
              banner: '30px 14px', editorial: '38px 14px 30px', overlay: '40px 14px',
            }[bandStyle] || '8px 12px';
            // Delad regel med panelen (sectionStyles.js) — annars kan renderaren
            // och kontrollen få olika uppfattning om vad karaktären bär.
            const bandImageless = isImagelessSection(bandStyle, { renderer: 'table' });
            // Banner är en FÄRGYTA (Margaret Howell / Desigual), inte en ljusgrå
            // rand: mallens accent är default, inte rgba(0,0,0,0.06).
            const bandFill = bandStyle === 'banner'
              ? (ds.groupHeaderBg || ds.accentColor || ds.headerBg || 'rgba(0,0,0,0.06)')
              : null;
            const bandBg = bandStyle === 'overlay' && categoryImage
              ? { backgroundImage: `url("${categoryImage}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : null;
            // Hierarki ska vara "obviously larger … not marginally so" — därför
            // finns inget 1,15-steg kvar någonstans i skalan.
            const bandTitleScale = { inline: 1, rule: 0.95, numbered: 1.2, banner: 1.5, editorial: 2.2, overlay: 1.4 }[bandStyle] || 1;
            const bandTitleExtra = bandStyle === 'rule'
              ? { letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 500 }
              : bandStyle === 'editorial'
                ? { fontWeight: 300, lineHeight: 1.05, letterSpacing: '-0.01em' }
                : bandStyle === 'banner'
                  ? { letterSpacing: '0.04em', textTransform: 'uppercase' }
                  : null;
            const bandInk = bandFill ? pickTextColor(bandFill) : null;

            const Cell = asBlock ? 'div' : 'td';
            const cell = (
                <Cell
                  key={asBlock ? row.id : undefined}
                  colSpan={asBlock ? undefined : colCount}
                  // 🔑 KAPITELCELLEN ÄR INGEN TABELLCELL (Calle 2026-11-05,
                  // Goatlane: "en grå bar ovanför kapitelbandet … Varför?!").
                  // Cellen bar tabellens kantklass OCH kategorifärgen, så
                  // luften före bandet (sectionSpacing) målades grå med
                  // tabellkanten runt, och kanten under skar genom kapitlet.
                  // Nu: ingen kant, ingen fyllning — luften är sidan, som i
                  // korten. Fyllningen flyttar till bandet nedan.
                  style={{
                    ...subGroupStyle,
                    backgroundColor: 'transparent',
                    border: 0,
                    // 🔑 LUFTEN FÖRE KAPITLET LIGGER UTANFÖR BANDET, INTE I DET.
                    // Calle 2026-09-02: överlägget "täcker inte bakbilden fullt
                    // till översta delen". Roten: `sectionSpacing` låg som
                    // paddingTop på cellen SAMTIDIGT som bilden målades på
                    // samma cell, medan slöjan bara drogs upp över bandets egen
                    // padding — alltså syntes fotot oslöjat i den översta
                    // remsan. Cellen bär nu bara mellanrummet och målar
                    // ingenting; bandet är en egen yta som målas och padd:as i
                    // ETT stycke, så slöjan täcker exakt det bilden täcker.
                    padding: 0,
                    // Första raden på sidan har kolumnrubrikerna (eller
                    // sidans överkant) ovanför sig: där finns inget att skilja
                    // kapitlet från, så luften blir bara en tom remsa.
                    paddingTop: isSubGroup || rowIndex === 0 ? 0 : `${ds.sectionSpacing ?? 16}px`,
                  }}
                  data-style-target="group" data-style-label="Category header"
                  // 🔑 BANDET VAR OSYNLIGT FÖR SELEKTIONEN (Calle 2026-09-02:
                  // "går inte att editera Category header som enskilt objekt").
                  // Objektkontraktet 2026-08-23 gav överraden ett objekt i
                  // KORTEN och kolumnrubriken ett i TABELLEN — grupp-raden i
                  // tabellen föll mellan. Den bar bara `data-style-target`
                  // (gamla klick-till-stilsektion), och selektionen letar
                  // `data-element-id` (CatalogPage:858 delegerar på closest).
                  //
                  // SAMMA eid som kort-läget med flit: overrides skrivna i ett
                  // läge följer med till det andra, och mallbyte/lägesbyte
                  // behåller dem gratis. Två eid hade blivit två sanningar om
                  // samma kapitel.
                  data-element-id={categoryElementId(isSubGroup ? 'sub' : 'cat', row.categoryName)}
                  data-role={ROLE.section}
                >
                  <div
                    style={{
                      padding: isSubGroup ? `8px 12px 8px ${subGroupStyle?.paddingLeft || '1.5rem'}` : bandPad,
                      ...(bandFill ? { background: bandFill, color: bandInk } : (subGroupStyle?.backgroundColor ? { background: subGroupStyle.backgroundColor } : null)),
                      ...(bandBg || {}),
                      // Regeln BÄR sin hårlinje — det är hela karaktären.
                      ...(bandStyle === 'rule' ? { borderTop: `1px solid ${subGroupStyle?.color || ds.groupHeaderColor || 'currentColor'}` } : null),
                    }}
                  >
                  <div
                    className="flex items-center gap-3"
                    style={bandBg ? {
                      // Slöjan är inte dekoration: texten står på ett foto vi
                      // inte känner, och utan den är läsbarheten en slump. Den
                      // sitter på INNERSTA lagret och täcker därför exakt lika
                      // mycket som bilden — inte en pixel mindre.
                      background: 'linear-gradient(to right, rgba(0,0,0,0.55), rgba(0,0,0,0.15))',
                      color: '#fff', margin: bandPad.split(' ').map((v) => `-${v}`).join(' '), padding: bandPad,
                    } : undefined}
                  >
                    {/* Numret är karaktärens dominanta element, inte en
                        dekoration: stort, tyst och i vänsterläget, med titeln
                        bredvid. Källan kallar kapitelnumret öppnarens
                        minimikrav — det enda som alltid finns. */}
                    {bandStyle === 'numbered' && (
                      <span style={{
                        fontSize: `${bandTitleScale * 2.2}em`, fontWeight: 300, lineHeight: 0.85,
                        opacity: 0.32, fontVariantNumeric: 'tabular-nums', flexShrink: 0,
                      }}>
                        {String(row.chapterNo ?? 1).padStart(2, '0')}
                      </span>
                    )}
                    {/* Överlägget ÄR bilden — att också visa miniatyren hade
                        gett samma foto två gånger på samma rad. De bildlösa
                        karaktärerna äger sin bildlöshet (sectionStyles.js). */}
                    {categoryImage && !bandBg && !bandImageless && (
                      <img
                        src={categoryImage}
                        alt={row.categoryName}
                        className="object-cover rounded"
                        style={{
                          width: Math.round((isSubGroup ? categoryImgSize * 0.75 : categoryImgSize) * (bandStyle === 'editorial' ? 1.6 : bandStyle === 'banner' ? 1.25 : 1)),
                          height: Math.round((isSubGroup ? categoryImgSize * 0.75 : categoryImgSize) * (bandStyle === 'editorial' ? 1.6 : bandStyle === 'banner' ? 1.25 : 1)),
                        }}
                      />
                    )}
                    <div>
                      <span
                        className={isSubGroup ? 'font-medium' : 'font-semibold'}
                        style={bandTitleScale !== 1 || bandTitleExtra
                          ? { fontSize: `${bandTitleScale}em`, lineHeight: 1.15, display: 'inline-block', ...(bandTitleExtra || {}) }
                          : undefined}
                      >
                        {row.categoryName}
                      </span>
                      {row.categoryDescription && (
                        // Beskrivningen är INNEHÅLL, inte komposition: den
                        // respekteras i alla karaktärer när växeln är på — men
                        // karaktären bestämmer var och hur. I editorial är den
                        // en epigraf under den översizade typen.
                        <div style={{ fontWeight: 'normal', fontSize: '0.85em', opacity: bandBg ? 0.95 : 0.8, marginTop: bandStyle === 'editorial' ? 12 : bandStyle === 'rule' ? 6 : 1, maxWidth: bandStyle === 'editorial' ? '52ch' : bandStyle === 'rule' ? '46ch' : undefined }}>
                          {row.categoryDescription}
                        </div>
                      )}
                    </div>
                  </div>
                  </div>
                </Cell>
            );
            return asBlock ? cell : <tr key={row.id}>{cell}</tr>;
  }

  return (
    <table
      ref={ref}
      className={`border-collapse ${tableBorderClass} w-full text-sm`}
      style={tableStyle}
      data-style-target="border" data-style-label="Border style & color"
      onContextMenu={onTableContextMenu}
    >
      {leadingBands > 0 && (
        <caption style={{ captionSide: 'top', textAlign: 'left', padding: 0 }} data-leading-chapter="true">
          {rows.slice(0, leadingBands).map((row, i) => renderGroupRow(row, i, true))}
        </caption>
      )}
      {!ds.tableHeaderHidden && (
        <thead>
          <tr>
            {columns.map((col) => {
              if (col.type === 'image') {
                return (
                  <th
                    key={`__img_${col.role}`}
                    className={`${cellBorderClass} px-2 py-2 text-left`}
                    style={{ ...thStyle, width: productImgSize + 16 }}
                    data-style-target="image" data-style-label="Image size & style"
                  >
                    {showImageColTitle ? capitalise(col.role) : ''}
                  </th>
                );
              }
              if (col.type === 'order') {
                return (
                  <th
                    key="__order"
                    className={`${cellBorderClass} px-3 py-2 text-left`}
                    style={{ ...thStyle, width: 64 }}
                  >
                    {ds.orderColumnLabel || 'Qty'}
                  </th>
                );
              }
              const titleHidden = (ds.hiddenColumnTitles || []).includes(col.realIndex);
              const swappedTitle = priceSwap && col.realIndex === priceSwap.from
                ? headers[priceSwap.to]?.name
                : null;
              // Column titles are objects too: click one to restyle every
              // column header at once, or just that column ("Just this").
              const thEid = columnHeaderElementId(col.header.id);
              return (
                <th
                  key={col.header.id}
                  className={`${cellBorderClass} px-3 py-2 text-left`}
                  // fieldStyle sist: position:relative för greppet, user-select
                  // none, och lyft klippning vid hover — samma som på korten.
                  style={Object.assign(applyStyle({ ...thStyle, ...columnHeaderStyle(ds), color: ensureReadable(ds.columnHeaderColor || ds.headerColor, headerBg) }, overrideStyle(overrides, thEid)), columnDrag.fieldStyle(TH_ROW, col.realIndex))}
                  data-style-target="header-bg" data-style-label="Header bg & color"
                  data-element-id={thEid}
                  data-role={ROLE.columnHeader}
                  {...columnDrag.fieldProps(TH_ROW, col.realIndex)}
                >
                  {columnDrag.handle(TH_ROW, col.realIndex)}
                  {titleHidden ? '' : ((ds.columnTitleOverrides || {})[col.realIndex] || swappedTitle || col.header.name)}
                </th>
              );
            })}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((row, rowIndex) => {
          if (rowIndex < leadingBands) return null;
          // Group header row
          if (row._groupHeader) return renderGroupRow(row, rowIndex, false);

          // Get product image from library via SKU. Per-role lookup happens
          // inside the column loop below so each image column resolves its
          // own role.
          const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
          const productName = nameColRealIndex >= 0 ? (row.cells[nameColRealIndex] ?? '') : '';
          const categoryName = catColRealIndex >= 0 ? (row.cells[catColRealIndex] ?? '').trim() : '';

          // Nested accessory sub-rows — indented "└ +" lines directly under
          // their parent, so the relationship reads in a scannable table too.
          const accList = (ds.accessoriesEnabled !== false ? accessories?.byParentId?.get(row.id) : null) || null;
          const priceRealIdx = priceSwap ? priceSwap.to : headers.findIndex((h) => isPriceHeader(h));
          const accSubRows = accList ? accList.map((a) => {
            const aSku = skuColumnIndex >= 0 ? a.cells[skuColumnIndex] : null;
            const aName = (nameColRealIndex >= 0 ? a.cells[nameColRealIndex] : '') || aSku || '';
            const aImg = aSku ? imageLookup?.getProductImage?.(aSku, 'main') : null;
            const aPrice = priceRealIdx >= 0 ? formatCellValue(a.cells[priceRealIdx] ?? '', headers[priceRealIdx]) : '';
            return (
              <tr key={`${row.id}_acc_${a.id}`}>
                <td
                  colSpan={colCount}
                  className={cellBorderClass}
                  style={{ ...tdStyle, padding: '2px 12px 4px 30px' }}
                  data-accessory-row="true"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, ...metaStyle(ds), lineHeight: 1.4 }}>
                    <span style={{ opacity: 0.45, flexShrink: 0 }}>└ +</span>
                    {aImg && (
                      <img src={aImg} alt="" style={{ width: 18, height: 18, objectFit: 'cover', borderRadius: 3, flexShrink: 0 }} />
                    )}
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{aName}</span>
                    {aSku && <span style={{ opacity: 0.55, flexShrink: 0, fontSize: '0.85em' }}>{aSku}</span>}
                    {aPrice && <span style={{ flexShrink: 0, opacity: 0.9, whiteSpace: 'nowrap' }}>{aPrice}</span>}
                  </div>
                </td>
              </tr>
            );
          }) : null;

          // Per-product format override: render this product as a CARD that
          // spans the full table width, so a table page can pop selected
          // products as cards. Name + meta keep their element ids so they
          // stay selectable/editable.
          const fmt = (ds.productFormats || {})[row.id];
          if (fmt === 'card') {
            const imgCol = columns.find((c) => c.header && (c.header.type === 'image' || c.header.type === 'image-library'));
            const heroSrc = (imgCol ? row.cells[imgCol.realIndex] : null)
              || (sku ? imageLookup?.getProductImage(sku, 'main') : null)
              || (categoryName ? imageLookup?.getCategoryImage(categoryName, 'main') : null)
              || null;
            const cardEid = cardElementId(row.id);
            const metaCols = columns.filter((c) => c.header && c.realIndex !== nameColRealIndex
              && c.header.type !== 'image' && c.header.type !== 'image-library' && c.type !== 'image');
            return (
              <Fragment key={row.id}>
              <tr>
                <td colSpan={colCount} style={{ padding: '8px 6px' }}
                  data-element-id={cardEid} data-role={ROLE.card}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14,
                    border: `1px solid ${ds.borderColor || '#e5e7eb'}`, borderRadius: 6, padding: 8 }}>
                    <div style={{ width: 88, flexShrink: 0 }}>
                      <FallbackThumbnail src={heroSrc} size={88} bgColor={placeholderBg}
                        productName={productName} sku={sku} categoryName={categoryName}
                        accentColor={placeholderAccent} font={placeholderFont} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div data-style-target="header" data-style-label="Product name"
                        data-element-id={nameElementId(row.id)} data-role={ROLE.name}
                        style={applyStyle({ ...nameStyle(ds), lineHeight: 1.25 }, overrideStyle(overrides, nameElementId(row.id)))}>
                        {productName}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 16, marginTop: 4 }}>
                        {metaCols.map((c) => {
                          const cellEid = cellElementId(row.id, c.header.id);
                          return (
                            <div key={c.header.id} data-style-target="body" data-style-label="Body text"
                              data-element-id={cellEid} data-role={ROLE.meta}
                              style={applyStyle({ ...metaStyle(ds), whiteSpace: 'nowrap' }, overrideStyle(overrides, cellEid))}>
                              {formatCellValue(row.cells[c.realIndex] ?? '', c.header)}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
              {accSubRows}
              </Fragment>
            );
          }

          // Regular data row
          return (
            <Fragment key={row.id}>
            <tr>
              {columns.map((col) => {
                if (col.type === 'image') {
                  // Radens bild får samma identitet som kortlägets bild
                  // (`row-<id>::image`, ROLE.image), så ett klick väljer JUST
                  // den bilden och "Byt bild", fokus och färg för bara denna
                  // följer med mellan tabell och kort (kort
                  // `table-row-images-unselectable`). Bara den första
                  // bildkolumnen: två kolumner med samma id hade bytts tillsammans.
                  const isHeroCol = col.role === firstImageRole;
                  const imgEid = isHeroCol ? imageElementId(row.id) : null;
                  const src = (imgEid && overrideImageSrc(overrides, imgEid))
                    || (sku ? imageLookup?.getProductImage(sku, col.role) : null);
                  let imgStyle;
                  if (imgEid) {
                    const { imgColor: _ic, aspectRatio: _ar, ...cssOverride } = overrideStyle(overrides, imgEid) || {};
                    const imgColor = overrideImgColor(overrides, imgEid);
                    imgStyle = {
                      ...(imgColor !== undefined ? { filter: imageTreatment(ds, false, imgColor).filter } : null),
                      ...cssOverride,
                    };
                  }
                  return (
                    <td
                      key={`__img_${col.role}`}
                      className={`${cellBorderClass} px-2 py-1 text-center`}
                      style={tdStyle}
                      data-style-target="image" data-style-label="Image size & style"
                      {...(imgEid ? { 'data-element-id': imgEid, 'data-role': ROLE.image } : null)}
                    >
                      <FallbackThumbnail
                        imgStyle={imgStyle}
                        src={src}
                        size={productImgSize}
                        bgColor={placeholderBg}
                        productName={productName}
                        sku={sku}
                        categoryName={categoryName}
                        accentColor={placeholderAccent}
                        font={placeholderFont}
                      />
                    </td>
                  );
                }
                if (col.type === 'order') {
                  // The write-in line must be visible in EVERY table style —
                  // borderless/header-less templates rendered an invisible
                  // empty cell (cowork R6: "ingen Antal-kolumn någonstans").
                  return (
                    <td key="__order" className={`${cellBorderClass} px-3 py-1`} style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      {ds.tableHeaderHidden && (
                        <span style={{ fontSize: '0.72em', opacity: 0.55, marginRight: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                          {ds.orderColumnLabel || 'Qty'}
                        </span>
                      )}
                      <span style={{ display: 'inline-block', minWidth: 44, borderBottom: '1px solid currentColor', opacity: 0.4, height: '1em', verticalAlign: 'bottom' }} />
                    </td>
                  );
                }
                const header = col.header;
                if (!header) return null;
                const value = row.cells[priceSwap && col.realIndex === priceSwap.from ? priceSwap.to : col.realIndex] ?? '';
                const isImageCol = header.type === 'image' || header.type === 'image-library';
                const cellEid = cellElementId(row.id, header.id);
                const isNameCol = col.realIndex === nameColRealIndex;
                // Per-role global typography must render in Table too (not just
                // Cards/Grid/Editorial). The name column adopts the product-name
                // role style; overrides still merge on top via applyStyle. Its
                // role color passes the same readability guard as the cell base.
                //
                // 🔑 tbl-meta-font-not-read (2026-11-06): övriga textceller bar
                // data-role productMeta men renderades med bara `tdStyle`, så
                // inspektorns Meta- och Pris-reglage skrev nycklar tabellen
                // aldrig läste. Nu får varje textcell sin rolls stil, med
                // samma läsbarhetsvakt. Bild- och färgceller rörs inte.
                const isPriceCol = !isNameCol && isPriceHeader(header);
                // En bildcell är en bild, inte text: rollen ger bildens reglage i inspektorn
                // (mätt 2026-12-11: den visade typsnitt under namnet Meta).
                const cellRole = isImageCol ? ROLE.image : isNameCol ? ROLE.name : isPriceCol ? ROLE.price : ROLE.meta;
                const roleStyle = isImageCol || header.type === 'colors'
                  ? null
                  : isNameCol ? nameStyle(ds) : isPriceCol ? priceStyle(ds) : metaStyle(ds);
                const cellBase = roleStyle
                  ? { ...tdStyle, ...roleStyle, color: ensureReadable(roleStyle.color || ds.cellColor, cellBg) }
                  : tdStyle;
                return (
                  <td
                    key={header.id}
                    className={`${cellBorderClass} px-3 py-1 ${isImageCol ? 'text-center' : ''}`}
                    style={applyStyle(cellBase, overrideStyle(overrides, cellEid))}
                    data-style-target="body"
                    data-style-label="Body text"
                    data-element-id={cellEid}
                    data-role={cellRole}
                  >
                    {isImageCol ? (
                      <FallbackThumbnail
                        src={value || null}
                        size={productImgSize}
                        bgColor={placeholderBg}
                        productName={productName}
                        sku={sku}
                        categoryName={categoryName}
                        accentColor={placeholderAccent}
                        font={placeholderFont}
                      />
                    ) : header.type === 'colors' ? (
                      <ColorChips
                        colors={parseColors(value)}
                        shape={ds.colorDotsShape === 'square' ? 'square' : 'dot'}
                        size={ds.colorDotsSize ?? 11}
                        borderColor={ds.borderColor || 'rgba(0,0,0,0.18)'}
                      />
                    ) : (
                      formatCellValue(value, header)
                    )}
                  </td>
                );
              })}
            </tr>
            {accSubRows}
            </Fragment>
          );
        })}
        {rows.length === 0 && (
          <tr>
            <td
              colSpan={colCount}
              className={`${cellBorderClass} px-3 py-4 text-center text-gray-400`}
              style={{ borderColor: ds.borderColor }}
            >
              —
            </td>
          </tr>
        )}
      </tbody>
      {rowMenu && <CardCustomMenu {...rowMenu} onClose={() => setRowMenu(null)} />}
    </table>
  );
});

export default PreviewTable;
