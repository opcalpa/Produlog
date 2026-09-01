import { Fragment, forwardRef, useState, useEffect } from 'react';
import useFieldDrag from './useFieldDrag';
import CategoryHeader from './CategoryHeader';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { applyStyle, overrideStyle, overrideImageSrc, overrideImgColor, cellElementId, nameElementId, cardElementId, imageElementId, eyebrowElementId, ruleElementId, cardTextMeta, cardBoxOverride, ROLE } from '../../lib/catalogOverrides';
import { publishCardFieldOrder } from '../../lib/cardFieldOrderBus';
import { nameStyle, priceStyle, descStyle, metaStyle, eyebrowStyle, imageTreatment, scopedCardStyles, cardBoxStyle } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';
import { pickTextColor, luminance } from '../../utils/contrast';
import useAutoCutoutStore from '../../store/useAutoCutoutStore';
import { resolveHeroCutout } from '../../lib/heroCutout';
import { heroRoleFor } from '../../lib/imageRoleColumns';
import { parseColors } from './ColorChips';
import ColorVariants, { colorVariantsEnabled } from './ColorVariants';
import AccessoryStrip from './AccessoryStrip';
import { isAccessoryRole } from '../../lib/accessoryColumns';
import { orphanColumnStart } from '../../lib/pageBalance';
import useImageFailures from '../../store/useImageFailures';
import { NAME_PATTERNS, isPriceHeader, fallbackNameIndex, placeholderInitial, isWholesaleName, priceCellSourceIndex, resolveCardFieldOrder, reorderCardFields, resolveMinimalFieldSlots } from '../../utils/cardColumns';

function HeroImage({ src, aspectRatio, focalX, focalY, bgColor, productName, sku, categoryName, accentColor, font, elementId, styleOverride, treatment }) {
  const [failed, setFailed] = useState(false);
  // Ett omförsök ska verkligen HÄMTA om: den lokala flaggan nollställs och
  // `key={retryToken}` monterar om <img> så webbläsaren går ut på nätet igen.
  // Utan bådadera hade knappen sett ut att göra något utan att göra det.
  const retryToken = useImageFailures((st) => st.retryToken);
  useEffect(() => { setFailed(false); }, [retryToken]);
  // imgColor is folded into `treatment`; keep it out of inline style.
  const { imgColor: _ic, ...cssOverride } = styleOverride || {};
  if (src && !failed) {
    return (
      <img
        key={retryToken}
        src={src} alt=""
        data-style-target="image" data-style-label="Image size & ratio"
        data-element-id={elementId}
        data-role={ROLE.image}
        style={applyStyle({ width: '100%', aspectRatio, objectFit: 'cover', objectPosition: `${focalX}% ${focalY}%`, display: 'block', backgroundColor: bgColor, ...treatment }, cssOverride)}
        onError={() => { setFailed(true); useImageFailures.getState().note(src); }}
        onLoad={() => useImageFailures.getState().noteOk(src)}
      />
    );
  }
  return (
    <div data-style-target="image" data-style-label="Image size & ratio"
      data-element-id={elementId}
      data-role={ROLE.image}
      style={applyStyle({ width: '100%', aspectRatio, backgroundColor: bgColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '6px' }, cssOverride)}>
      <span style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: accentColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 500, color: pickTextColor(accentColor), fontFamily: font }}>
        {placeholderInitial(productName, sku)}
      </span>
      {categoryName && <span style={{ fontSize: 8, color: '#9ca3af', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{categoryName}</span>}
    </div>
  );
}

const DESC_PATTERNS = /desc|about|detail|beskrivning/i;

const RATIO_MAP = {
  '1:1': '1 / 1',
  '2:3': '2 / 3',
  '3:4': '3 / 4',
  '4:3': '4 / 3',
  '16:9': '16 / 9',
};

const PreviewGrid = forwardRef(function PreviewGrid(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex, accessories, onReorderField, fieldLabels, onFieldContextMenu },
  ref
) {
  const ds = documentStyles || {};
  const cardsPerRow = ds.cardsPerRow ?? 3;
  const isMinimal = ds.cardDensity === 'minimal';
  const aspectRatio = RATIO_MAP[ds.productImageRatio] || RATIO_MAP['3:4'];
  const isDarkPage = luminance(ds.catalogBgColor || '#ffffff') < 0.35;
  const placeholderBg = ds.productImageBg || (isDarkPage ? '#2a2a2a' : '#f5f5f4');
  const placeholderAccent = ds.borderColor || (isDarkPage ? '#4b5563' : '#e5e7eb');

  let nameColIndex = null;
  let priceColIndex = null;
  let heroColIndex = null;
  let descColIndex = null;
  let colorsColIndex = null;
  const textColIndexes = [];

  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    if (header.type === 'colors') { if (colorsColIndex === null) colorsColIndex = ci; continue; }
    // Accessory-link column = relationship data, rendered as the strip only.
    if (isAccessoryRole(header.role)) continue;
    const isImageCol = header.type === 'image' || header.type === 'image-library';
    if (heroColIndex === null && isImageCol) {
      heroColIndex = ci;
      continue;
    }
    if (isImageCol) continue; // hard rule: one hero per card
    textColIndexes.push(ci);
    if (nameColIndex === null && NAME_PATTERNS.test(header.name.trim())) {
      nameColIndex = ci;
    }
    if (priceColIndex === null && isPriceHeader(header)) {
      priceColIndex = ci;
    }
    if (descColIndex === null && DESC_PATTERNS.test(header.name.trim())) {
      descColIndex = ci;
    }
  }
  // Fallback: first non-image, non-SKU text column as name (so the
  // initial-letter placeholder works when header names don't match strict
  // NAME_PATTERNS, and "Artikel"/SKU code columns never become the title).
  if (nameColIndex === null) nameColIndex = fallbackNameIndex(textColIndexes, headers);

  // Retail default never auto-picks a wholesale column; wholesale mode swaps
  // VALUES at read sites (priceCellSourceIndex) — see PreviewCards.
  if (ds.priceMode !== 'wholesale' && priceColIndex !== null && isWholesaleName(headers[priceColIndex]?.name)) {
    const retail = headers.findIndex((h) => isPriceHeader(h) && !isWholesaleName(h?.name));
    if (retail >= 0) priceColIndex = retail;
  }
  const priceSrc = (ci) => priceCellSourceIndex(ci, headers, ds.priceMode);

  // catalog-direct-manipulation, grid renderer. Deliberately NARROWER than in
  // PreviewCards: the grid's designed order IS the table order, so only an
  // EXPLICIT dragged order changes anything here. Resolving 'smart' would
  // silently re-sort every existing grid catalog — additive, never destructive.
  const gridTextColumns = selectedColumns.filter((ci) => {
    const h = headers[ci];
    return h && h.type !== 'image' && h.type !== 'image-library' && h.type !== 'colors' && !isAccessoryRole(h.role);
  });
  const gridFieldOrder = Array.isArray(ds.cardFieldOrder)
    ? resolveCardFieldOrder(ds.cardFieldOrder, {
      headers, textColumns: gridTextColumns, nameColIndex, descColIndex, priceColIndex,
    })
    : selectedColumns;
  // Samma publicering som PreviewCards, av samma skäl i en effekt.
  const publishKey = onReorderField
    ? gridFieldOrder.filter((ci) => gridTextColumns.includes(ci)).join(',')
    : null;
  useEffect(() => {
    if (publishKey == null) return;
    publishCardFieldOrder(publishKey === '' ? [] : publishKey.split(',').map(Number));
  }, [publishKey]);

  const fieldDrag = useFieldDrag(
    onReorderField && ((from, to) => onReorderField(reorderCardFields(gridFieldOrder.filter((ci) => gridTextColumns.includes(ci)), headers, from, to))),
    fieldLabels,
    // Menyn får DEN ORDNING DRAGET SER, inte en egen härledning: "Flytta upp"
    // ska landa på exakt samma plats som ett drag ett steg uppåt hade gjort.
    // (Kortet `cowork-field-menu-move-up-down`.)
    onFieldContextMenu && ((ci, x, y) => onFieldContextMenu(ci, x, y, gridFieldOrder.filter((c) => gridTextColumns.includes(c))))
  );

  // Mirrors PreviewCards: `minimal` shapes the fields typographically — name
  // and price on their own lines, everything else the user checked on ONE meta
  // line. It is not a filter; see resolveMinimalFieldSlots.
  //
  // 🔑 `gridTextColumns`, inte `gridFieldOrder` rakt av. Utan explicit ordning
  // ÄR gridFieldOrder de råa `selectedColumns` (rad 126) — bild-, färg- och
  // tillbehörskolumner inkluderade. Normal-grenen sållar dem inline (rad 462);
  // den gamla minimal-grenen slapp för att den ändå bara ritade två fält. Mätt
  // 2026-08-27, första körningen efter att filtret togs bort: meta-raden på
  // Luxury Noir läste "NB-201 · #c4814f, #0e0e0e, #ededed" — färgkolumnen som
  // rå hex. Färger renderas som chips, aldrig som text.
  const minimalSlots = resolveMinimalFieldSlots(
    gridFieldOrder.filter((ci) => gridTextColumns.includes(ci)),
    { nameColIndex, priceColIndex },
  );

  // Sista sidan med FÄRRE kort än en full rad: ett ensamt kort uppe till vänster
  // med resten av sidan tomt läser inte som ett designval, det läser som att
  // något gick fel i sista steget — och det är det sista intrycket katalogen
  // ger. Centrera resten HORISONTELLT i stället. (Vertikal centrering är redan
  // prövad och REVERTERAD — se alignContent-noteringen nedan; den läste som
  // trasig, inte som luft. Korten behåller sin bredd: bara startspalten
  // flyttas, så inget annat i layouten ändras.)
  const orphanStart = orphanColumnStart(rows.filter((r) => !r._groupHeader).length, cardsPerRow);
  let firstCardSeen = false;

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${cardsPerRow}, minmax(0, 1fr))`,
    rowGap: `${ds.rowGap ?? 24}px`,
    columnGap: `${ds.columnGap ?? 24}px`,
    width: '100%',
    height: '100%',
    // Top-glue rows like a print catalog (and like the Cards renderer). The
    // earlier 'space-evenly' distribution made a half-full LAST page render
    // its rows vertically centred with a third of the page blank above —
    // reads as broken rather than as deliberate air (cowork R2 fynd 5).
    // Measurement unaffected either way (overflowing rows leave no free space).
    alignContent: 'start',
    overflow: 'hidden',
  };

  const overrides = useCatalogPageStore((s) => s.overrides);
  const cutouts = useAutoCutoutStore((s) => s.cutouts);
  const requestCutout = useAutoCutoutStore((s) => s.request);

  // P1a images-as-roles: Grid is single-hero per card, same as Cards.
  const hasActiveImages = !!(imageLookup?.hasProductImages || imageLookup?.hasCategoryImages);
  const heroRole = heroRoleFor(ds, hasActiveImages) || 'main';

  const chipPlacement = ds.colorDotsPlacement || 'below-text';
  const showChips = colorVariantsEnabled(ds) && colorsColIndex !== null;

  return (
    <div ref={ref} style={gridStyle}>
      {rows.map((row, _rowIdx) => {
        if (row._groupHeader) {
          return (
            <CategoryHeader
              key={row.id}
              row={row}
              documentStyles={ds}
              imageLookup={imageLookup}
              isSubGroup={row._groupLevel === 1}
            />
          );
        }

        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage?.(sku, heroRole) : null;
        const catColIdx = headers.findIndex((h) => h.type === 'category' || /category|kategori/i.test(h.name));
        const categoryName = catColIdx >= 0 ? (row.cells[catColIdx] ?? '').trim() : '';
        const categoryImage = categoryName ? imageLookup?.getCategoryImage?.(categoryName, heroRole) : null;
        const gImgEid = imageElementId(row.id);
        const rawHeroSrc = overrideImageSrc(overrides, gImgEid)
          || (heroColIndex !== null ? row.cells[heroColIndex] : null)
          || libraryImage || categoryImage || null;
        const { src: heroSrc, isCutout: heroIsCutout } = resolveHeroCutout(
          rawHeroSrc, ds, cutouts, requestCutout, imageLookup?.isCutout?.(rawHeroSrc)
        );
        const pName = nameColIndex !== null ? (row.cells[nameColIndex] ?? '') : '';
        const isFeatured = row._featured;
        const productColors = showChips ? parseColors(row.cells[colorsColIndex]) : [];
        const chips = productColors.length > 0
          ? <ColorVariants value={row.cells[colorsColIndex]} ds={ds} parentRowId={row.id} />
          : null;
        const rowAccessories = ds.accessoriesEnabled !== false
          ? accessories?.byParentId?.get(row.id)
          : null;
        const accessoryStrip = rowAccessories?.length > 0
          ? <AccessoryStrip accessories={rowAccessories} headers={headers} ds={ds} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} nameColIndex={nameColIndex} heroRole={heroRole} parentRowId={row.id} />
          : null;

        const gCardEid = cardElementId(row.id);
        // Kortets egen textskala ovanpå katalogens ("Alla kort" × "Bara detta").
        const rds = scopedCardStyles(ds, cardTextMeta(overrides, gCardEid));

        // Minimal-lägets META-RAD — identisk modell som i PreviewCards: varje
        // ibockat fält utom namn/pris behåller sitt eget data-element-id som en
        // <span>, men de delar EN rad. Greppet sitter inte här (se PreviewCards).
        const renderGridMetaLine = (cis) => {
          const items = (cis || []).map((ci) => {
            const header = headers[ci];
            if (!header) return null;
            const value = row.cells[priceSrc(ci)] ?? '';
            if (String(value).trim() === '') return null;
            return {
              ci,
              header,
              value,
              eid: cellElementId(row.id, header.id),
              showLabel: !ds.hideColumnHeaders && !(ds.hiddenColumnTitles || []).includes(ci),
            };
          }).filter(Boolean);
          if (!items.length) return null;
          return (
            <div
              key="card-meta-line"
              data-card-meta-line=""
              style={{
                ...metaStyle(rds),
                lineHeight: 1.4,
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {/* Separatorn ligger inne i fältets egen nod — se PreviewCards:
                  som lös textnod tillhör "·" inget objekt och faller på
                  selekterbarhetsgrinden. */}
              {items.map((it, i) => (
                <span
                  key={it.header.id}
                  data-style-target="body"
                  data-style-label="Body text"
                  data-element-id={it.eid}
                  data-role={ROLE.meta}
                  style={applyStyle({ ...metaStyle(rds) }, overrideStyle(overrides, it.eid))}
                >
                  {i > 0 ? ' · ' : ''}
                  {it.showLabel ? `${fieldLabels?.[it.ci] ?? it.header.name} ` : ''}
                  {formatCellValue(it.value, it.header)}
                </span>
              ))}
            </div>
          );
        };

        // Per-product format override: compact full-width ROW (mix on one page).
        const fmt = (ds.productFormats || {})[row.id];
        if (fmt === 'row') {
          const metaCis = selectedColumns.filter((ci) => {
            const h = headers[ci];
            if (!h) return false;
            if (h.type === 'image' || h.type === 'image-library' || h.type === 'colors') return false;
            if (isAccessoryRole(h.role)) return false;
            return ci !== nameColIndex && ci !== descColIndex;
          });
          return (
            <div
              key={row.id}
              data-element-id={gCardEid}
              data-role={ROLE.card}
              style={applyStyle({
                gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 14,
                padding: '8px 0', borderBottom: `1px solid ${ds.borderColor || '#e5e7eb'}`, position: 'relative',
              }, cardBoxOverride(overrides, gCardEid))}
            >
              <div style={{ width: 84, flexShrink: 0 }}>
                <HeroImage src={heroSrc} aspectRatio={'1 / 1'}
                  focalX={ds.productImageFocalX ?? 50} focalY={ds.productImageFocalY ?? 50}
                  bgColor={placeholderBg} productName={pName} sku={sku} categoryName={categoryName}
                  accentColor={placeholderAccent} font={ds.headerFontFamily || ds.fontFamily || 'Arial'}
                  elementId={gImgEid} styleOverride={overrideStyle(overrides, gImgEid)}
                  treatment={imageTreatment(ds, heroIsCutout, overrideImgColor(overrides, gImgEid))} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                {nameColIndex !== null && (
                  <div data-style-target="header" data-style-label="Product name"
                    data-element-id={nameElementId(row.id)} data-role={ROLE.name}
                    style={applyStyle({ ...nameStyle(rds), lineHeight: 1.25 }, overrideStyle(overrides, nameElementId(row.id)))}>
                    {row.cells[nameColIndex] ?? ''}
                  </div>
                )}
                {descColIndex !== null && headers[descColIndex] && (
                  <div data-style-target="body" data-style-label="Description"
                    data-element-id={cellElementId(row.id, headers[descColIndex].id)} data-role={ROLE.desc}
                    style={applyStyle({ ...descStyle(rds), lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }, overrideStyle(overrides, cellElementId(row.id, headers[descColIndex].id)))}>
                    {row.cells[descColIndex] ?? ''}
                  </div>
                )}
                {accessoryStrip}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexShrink: 0 }}>
                {metaCis.map((ci) => {
                  const header = headers[ci];
                  const cellEid = cellElementId(row.id, header.id);
                  return (
                    <div key={header.id} data-style-target="body" data-style-label="Body text"
                      data-element-id={cellEid} data-role={ROLE.meta}
                      style={applyStyle({ ...metaStyle(rds), whiteSpace: 'nowrap' }, overrideStyle(overrides, cellEid))}>
                      {formatCellValue(row.cells[ci] ?? '', header)}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }

        const shiftThisCard = orphanStart > 0 && !firstCardSeen && !isFeatured;
        if (!firstCardSeen) firstCardSeen = true;

        return (
          <div
            key={row.id}
            data-element-id={gCardEid}
            data-role={ROLE.card}
            style={applyStyle({
              display: 'flex',
              flexDirection: 'column',
              ...cardBoxStyle(ds),
              ...(isFeatured ? { gridColumn: 'span 2', gridRow: 'span 2' } : {}),
              ...(shiftThisCard ? { gridColumnStart: orphanStart } : {}),
            }, cardBoxOverride(overrides, gCardEid))}
          >
            <HeroImage
              src={heroSrc}
              aspectRatio={aspectRatio}
              focalX={ds.productImageFocalX ?? 50}
              focalY={ds.productImageFocalY ?? 50}
              bgColor={placeholderBg}
              productName={pName}
              sku={sku}
              categoryName={categoryName}
              accentColor={placeholderAccent}
              font={ds.headerFontFamily || ds.fontFamily || 'Arial'}
              elementId={gImgEid}
              styleOverride={overrideStyle(overrides, gImgEid)}
              treatment={imageTreatment(ds, heroIsCutout, overrideImgColor(overrides, gImgEid))}
            />
            {chips && chipPlacement === 'below-image' && (
              <div style={{ padding: '8px 2px 0' }}>{chips}</div>
            )}

            {/* Text area */}
            <div style={{ paddingTop: `${ds.imageTextGap ?? 10}px`, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {isMinimal ? (
                // Minimal: name + price on their own lines, everything else the
                // user checked on ONE meta line (resolveMinimalFieldSlots).
                <>
                  {ds.cardEyebrow && (categoryName || true) && (
                    <div
                      data-style-target="body" data-style-label="Eyebrow"
                      data-element-id={eyebrowElementId(row.id)}
                      data-role={ROLE.eyebrow}
                      style={applyStyle({
                        ...eyebrowStyle(rds),
                        marginBottom: 4,
                        opacity: 0.95,
                      }, overrideStyle(overrides, eyebrowElementId(row.id)))}
                    >
                      {String(_rowIdx + 1).padStart(2, '0')}{categoryName ? ` · ${categoryName}` : ''}
                    </div>
                  )}
                  {minimalSlots.map((slot, idx) => {
                    if (slot.kind === 'meta') return renderGridMetaLine(slot.cis);
                    const ci = slot.ci;
                    const isName = slot.kind === 'name';
                    const eid = isName
                      ? nameElementId(row.id)
                      : cellElementId(row.id, headers[ci]?.id || 'price');
                    return (
                      <Fragment key={headers[ci]?.id || (isName ? 'name' : 'price')}>
                        <div
                          data-style-target={isName ? 'header' : 'body'}
                          data-style-label={isName ? 'Product name' : 'Price'}
                          data-element-id={eid}
                          data-role={isName ? ROLE.name : ROLE.price}
                          style={Object.assign(applyStyle(isName ? {
                            ...nameStyle(rds),
                            lineHeight: 1.3,
                            overflow: 'hidden',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                          } : {
                            ...priceStyle(rds),
                            opacity: 0.75,
                          }, overrideStyle(overrides, eid)), fieldDrag.fieldStyle(row.id, ci))}
                          {...fieldDrag.fieldProps(row.id, ci)}
                        >
                          {fieldDrag.handle(row.id, ci)}
                          {isName
                            ? (row.cells[nameColIndex] ?? '')
                            : formatCellValue(row.cells[priceSrc(ci)] ?? '', headers[ci])}
                        </div>
                        {idx === 0 && ds.cardRule && (
                          // Selectable card divider. The 4px paddings are a click
                          // hitbox (a 1px bar is unhittable) — background-clip keeps
                          // the painted bar at the content height, so thickness
                          // overrides stay honest. It separates the two fields, so
                          // it stays BETWEEN them whichever way they are ordered.
                          <div
                            data-element-id={ruleElementId(row.id)}
                            data-role={ROLE.rule}
                            style={applyStyle({
                              height: ds.cardRuleThickness ?? 1,
                              background: ds.cardRuleColor || ds.accentColor || 'currentColor',
                              opacity: ds.cardRuleOpacity ?? 0.4,
                              width: ds.cardRuleLength ?? 32,
                              padding: '4px 0',
                              backgroundClip: 'content-box',
                              boxSizing: 'content-box',
                              marginTop: 2,
                              marginBottom: 0,
                            }, overrideStyle(overrides, ruleElementId(row.id)))}
                          />
                        )}
                      </Fragment>
                    );
                  })}
                </>
              ) : (
                // Normal: all columns
                gridFieldOrder.map((ci) => {
                  const header = headers[ci];
                  if (!header || header.type === 'image' || header.type === 'image-library' || header.type === 'colors') return null;
                  if (isAccessoryRole(header.role)) return null;
                  const val = row.cells[priceSrc(ci)] ?? '';
                  if (!val) return null;
                  const isName = ci === nameColIndex || NAME_PATTERNS.test(header.name);
                  const isDesc = ci === descColIndex;
                  // The price is its OWN object here too. Only the `minimal`
                  // branch above used to give it ROLE.price + priceStyle; this
                  // branch swept every non-name/non-desc column into ROLE.meta,
                  // so on any `cardDensity: 'normal'` template the price lost
                  // both its accent colour and its identity — it could not be
                  // selected or styled as a price, and a template whose whole
                  // argument was a coloured price rendered it plain grey.
                  // metaStyle's own comment already states the intent ("style
                  // SKU labels distinctly from prices"); only this branch
                  // disagreed. Box metrics stay identical to meta so nothing
                  // reflows — typography and colour are all that change.
                  const isPrice = !isName && !isDesc && ci === priceColIndex;
                  const hiddenTitle = (ds.hiddenColumnTitles || []).includes(ci);
                  const gCellEid = cellElementId(row.id, header.id);
                  return (
                    <div
                      key={ci}
                      data-style-target={isName ? 'header' : isDesc ? 'body' : 'body'}
                      data-style-label={isName ? 'Product name' : isDesc ? 'Description' : 'Price'}
                      data-element-id={gCellEid}
                      data-role={isName ? ROLE.name : isDesc ? ROLE.desc : isPrice ? ROLE.price : ROLE.meta}
                      {...fieldDrag.fieldProps(row.id, ci)}
                      style={Object.assign(applyStyle(isDesc ? {
                        ...descStyle(rds),
                        lineHeight: 1.55,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        marginTop: '2px',
                      } : isName ? {
                        ...nameStyle(rds),
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      } : {
                        ...(isPrice ? priceStyle(rds) : metaStyle(rds)),
                        lineHeight: 1.3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        opacity: 0.75,
                      }, overrideStyle(overrides, gCellEid)), fieldDrag.fieldStyle(row.id, ci))}
                    >
                      {fieldDrag.handle(row.id, ci)}
                      {!isDesc && !hiddenTitle && !isName && !ds.hideColumnHeaders && (
                        <span style={{ fontSize: '0.85em', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: 4, opacity: 0.6 }}>
                          {(ds.columnTitleOverrides || {})[ci] || header.name}
                        </span>
                      )}
                      {formatCellValue(val, header)}
                    </div>
                  );
                })
              )}
              {chips && chipPlacement !== 'below-image' && (
                <div style={{ marginTop: 4 }}>{chips}</div>
              )}
              {accessoryStrip}
            </div>
          </div>
        );
      })}
      {rows.length === 0 && (
        <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 24px', color: '#9ca3af', fontFamily: ds.fontFamily, fontSize: '13px' }}>
          —
        </div>
      )}
    </div>
  );
});

export default PreviewGrid;
