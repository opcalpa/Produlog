import { forwardRef, useState, useEffect } from 'react';
import useFieldDrag from './useFieldDrag';
import CategoryHeader from './CategoryHeader';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { surfaceMenuTarget } from '../customizer/CardCustomMenu';
import { applyStyle, overrideStyle, overrideImageSrc, overrideImgColor, cellElementId, nameElementId, cardElementId, imageElementId, cardTextMeta, cardBoxOverride, spansRows, ROLE } from '../../lib/catalogOverrides';
import { publishCardFieldOrder } from '../../lib/cardFieldOrderBus';
import { nameStyle, descStyle, metaStyle, priceStyle, imageTreatment, fieldLabelStyle, scopedCardStyles, cardBoxStyle } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';
import { pickTextColor, luminance } from '../../utils/contrast';
import useAutoCutoutStore from '../../store/useAutoCutoutStore';
import { resolveHeroCutout } from '../../lib/heroCutout';
import { heroRoleFor } from '../../lib/imageRoleColumns';
import { parseColors } from './ColorChips';
import ColorVariants, { colorVariantsEnabled } from './ColorVariants';
import AccessoryStrip from './AccessoryStrip';
import { isAccessoryRole } from '../../lib/accessoryColumns';
import { NAME_PATTERNS, fallbackNameIndex, isPriceHeader, isDescriptionHeader, placeholderInitial, isWholesaleName, priceCellSourceIndex, resolveCardFieldOrder, reorderCardFields, resolveMinimalFieldSlots } from '../../utils/cardColumns';
import useImageFailures from '../../store/useImageFailures';
import CardCustomMenu from '../customizer/CardCustomMenu';

function HeroImage({ src, aspectRatio, focalX, focalY, bgColor, productName, sku, categoryName, accentColor, font, elementId, styleOverride, treatment, grow = false }) {
  // Ett stort kort (två rader) fyller sin yta: bilden börjar på sitt format
  // och växer nedåt, så kortets text hamnar i linje med andra raden i stället
  // för att lämna ett hål under sig. Ensamt i sina rader behåller den formatet.
  const growStyle = grow ? { flex: '1 0 auto' } : null;
  const [failed, setFailed] = useState(false);
  // Ett omförsök ska verkligen HÄMTA om: den lokala flaggan nollställs och
  // `key={retryToken}` monterar om <img> så webbläsaren går ut på nätet igen.
  // Utan bådadera hade knappen sett ut att göra något utan att göra det.
  const retryToken = useImageFailures((st) => st.retryToken);
  useEffect(() => { setFailed(false); }, [retryToken]);
  const showPlaceholder = !src || failed;
  // imgColor is resolved into `treatment` by imageTreatment — strip it so it
  // never leaks into inline style as a bogus CSS prop.
  const { imgColor: _ic, ...cssOverride } = styleOverride || {};

  if (!showPlaceholder) {
    return (
      <img
        key={retryToken}
        src={src}
        alt=""
        data-style-target="image" data-style-label="Image size & ratio"
        data-element-id={elementId}
        data-role={ROLE.image}
        style={applyStyle({
          width: '100%',
          aspectRatio,
          ...growStyle,
          objectFit: 'cover',
          objectPosition: `${focalX}% ${focalY}%`,
          display: 'block',
          backgroundColor: bgColor,
          ...treatment,
        }, cssOverride)}
        onError={() => { setFailed(true); useImageFailures.getState().note(src); }}
        onLoad={() => useImageFailures.getState().noteOk(src)}
      />
    );
  }

  return (
    <div
      data-style-target="image" data-style-label="Image size & ratio"
      data-element-id={elementId}
      data-role={ROLE.image}
      style={applyStyle({
        width: '100%',
        aspectRatio,
        ...growStyle,
        backgroundColor: bgColor,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: '6px',
      }, cssOverride)}
    >
      <span style={{
        width: 40, height: 40, borderRadius: '50%',
        backgroundColor: accentColor,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 16, fontWeight: 500, color: pickTextColor(accentColor),
        fontFamily: font,
      }}>
        {placeholderInitial(productName, sku)}
      </span>
      {categoryName && (
        <span style={{ fontSize: 8, color: '#9ca3af', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          {categoryName}
        </span>
      )}
    </div>
  );
}

const RATIO_MAP = {
  '1:1': '1 / 1',
  '2:3': '2 / 3',
  '3:4': '3 / 4',
  '4:3': '4 / 3',
  '16:9': '16 / 9',
};

const PreviewCards = forwardRef(function PreviewCards(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex, accessories, onReorderField, fieldLabels, onFieldContextMenu },
  ref
) {
  const ds = documentStyles || {};
  // Right-click on a card (not on one of its fields, those have their own
  // menu): custom edition of the product. Editor only (onFieldContextMenu is
  // the editor's signal; the share view and the PDF don't pass it).
  const [cardMenu, setCardMenu] = useState(null);
  const cardContextMenu = (rowId) => (onFieldContextMenu
    ? (e) => { e.preventDefault(); setCardMenu({ rowId, x: e.clientX, y: e.clientY, elementId: surfaceMenuTarget(e) }); }
    : undefined);
  const cardsPerRow = ds.cardsPerRow ?? 3;
  const categoryImgSize = ds.categoryImageSize ?? 32;
  const isMinimal = ds.cardDensity === 'minimal';
  const aspectRatio = RATIO_MAP[ds.productImageRatio] || RATIO_MAP['3:4'];
  const isDarkPage = luminance(ds.catalogBgColor || '#ffffff') < 0.35;
  const placeholderBg = ds.productImageBg || (isDarkPage ? '#2a2a2a' : '#f3f4f6');
  const placeholderAccent = ds.borderColor || (isDarkPage ? '#4b5563' : '#e5e7eb');

  // Find first image column for hero, name column, description column, and remaining text fields
  // Hard rule: only ONE hero image per card. First selected image column wins,
  // subsequent ones are dropped from the layout entirely.
  let heroColIndex = null;
  let nameColIndex = null;
  let descColIndex = null;
  let colorsColIndex = null;
  let priceColIndex = null;
  const textColumns = [];
  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    const isImageCol = header.type === 'image' || header.type === 'image-library';
    if (header.type === 'colors') {
      // Colour-swatch column renders as chips, never as plain text.
      if (colorsColIndex === null) colorsColIndex = ci;
      continue;
    }
    // The accessory-link column is relationship data (parent refs) — rendered
    // as the accessory strip, never as a raw text line on the card.
    if (isAccessoryRole(header.role)) continue;
    if (heroColIndex === null && isImageCol) {
      heroColIndex = ci;
    } else if (isImageCol) {
      // Additional image columns are ignored in Cards layout (hard rule).
      continue;
    } else {
      textColumns.push(ci);
      if (nameColIndex === null && NAME_PATTERNS.test(header.name.trim())) {
        nameColIndex = ci;
      }
      if (priceColIndex === null && isPriceHeader(header)) {
        priceColIndex = ci;
      }
      if (descColIndex === null && isDescriptionHeader(header)) {
        descColIndex = ci;
      }
    }
  }
  // Fallback: first text column that isn't SKU-ish as name
  if (nameColIndex === null) nameColIndex = fallbackNameIndex(textColumns, headers);

  // Retail default never auto-picks a wholesale/purchase-price column when a
  // retail one exists. Wholesale mode swaps VALUES at the read sites below
  // (priceCellSourceIndex) so layout slots stay intact — an index swap made
  // the displaced retail column linger as a plain meta line (cowork R6b).
  if (ds.priceMode !== 'wholesale' && priceColIndex !== null && isWholesaleName(headers[priceColIndex]?.name)) {
    const retail = headers.findIndex((h) => isPriceHeader(h) && !isWholesaleName(h?.name));
    if (retail >= 0) priceColIndex = retail;
  }
  const priceSrc = (ci) => priceCellSourceIndex(ci, headers, ds.priceMode);

  // Deliberate card reading order — NOT raw column order. A card is a designed
  // object: the name identifies it, the description sells it, and the price
  // closes it. Rendering in spreadsheet order let a selected price column wedge
  // itself between name and description (they belong together), leaving three
  // evenly-weighted lines that read as a field list instead of a card.
  //
  // card-field-order-override: the smart order is the DEFAULT; ds.cardFieldOrder
  // = 'table' opts into the data table's own column order instead (which the
  // user can drag-reorder there) — e.g. price first. Curated default, easy
  // override; the app never forces the smart order.
  //
  // catalog-direct-manipulation: a third form, an explicit array of column IDs,
  // written by dragging a field on a card. All three forms resolve in ONE place
  // (cardColumns.js) so the renderer, the Layout panel and Kaisa cannot drift.
  const cardTextOrder = resolveCardFieldOrder(ds.cardFieldOrder, {
    headers, textColumns, nameColIndex, descColIndex, priceColIndex,
  });

  // Tangentvägen (Alt+↑/↓) behöver EXAKT den här listan och kan inte räkna ut
  // den själv — se lib/cardFieldOrderBus.js. Publiceras bara när editorn är
  // med (onReorderField finns), så mät-passet och PDF:en är orörda.
  //
  // I en EFFEKT, inte under render: med concurrent rendering kan en render
  // förkastas, och då hade en ordning som aldrig committades legat kvar som
  // tangentvägens sanning. Effekten kör bara efter commit.
  const publishKey = onReorderField ? cardTextOrder.join(',') : null;
  useEffect(() => {
    if (publishKey == null) return;
    publishCardFieldOrder(publishKey === '' ? [] : publishKey.split(',').map(Number));
  }, [publishKey]);

  // A drag hands back the EXPLICIT id order. Deriving it here — from the order
  // actually on screen — is what makes dragging out of the smart order produce
  // "what I saw, plus my one change" instead of a jump to raw table order.
  // Inert unless the editor passed a handler: the measuring pass and the PDF
  // render must stay byte-identical (reference_measure_dont_derive).
  const fieldDrag = useFieldDrag(
    onReorderField && ((from, to) => onReorderField(reorderCardFields(cardTextOrder, headers, from, to))),
    fieldLabels,
    // Menyn får DEN ORDNING DRAGET SER — samma lista som reorderCardFields
    // ovan arbetar i, även i minimal-läget. Att härleda en andra ordning för
    // menyn hade gett "Flytta upp" en annan innebörd än ett drag uppåt.
    // (Kortet `cowork-field-menu-move-up-down`.)
    onFieldContextMenu && ((ci, x, y, at) => onFieldContextMenu(ci, x, y, cardTextOrder, at))
  );

  // The `minimal` density draws exactly two fields (name + price) from its own
  // branch below. They are still FIELDS, so they need the same drag affordance
  // — the first cut wired it only into the normal branch, which is why the
  // feature was invisible on getprodulog.com: the live demo renders `minimal`.
  // Same order source as everything else, narrowed to the pair this branch
  // draws, so a drag here writes the same cardFieldOrder as a drag there.
  const minimalSlots = resolveMinimalFieldSlots(cardTextOrder, { nameColIndex, priceColIndex });

  // Kortens flöde är vänster-upp, som i tryck: även ett ensamt kort står
  // först uppe till vänster (Calle 2026-11-05, kort `grid-partial-row-top-left`).
  // Centreringen av underfulla rader (lib/pageBalance, 2026-08) är borttagen.

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${cardsPerRow}, 1fr)`,
    rowGap: `${ds.rowGap ?? 12}px`,
    columnGap: `${ds.columnGap ?? 12}px`,
    fontFamily: ds.fontFamily,
    fontSize: ds.fontSize ? `${ds.fontSize}px` : undefined,
  };

  const bs = ds.tableBorderStyle || 'cells';
  const isFullBleed = ds.heroFullBleed;
  const cardStyle = {
    border: (bs === 'none' || isFullBleed) ? 'none' : `1px solid ${ds.borderColor || '#d1d5db'}`,
    borderRadius: (bs === 'none' || isFullBleed) ? '0' : '6px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    ...(bs === 'rows' && !isFullBleed ? { borderLeft: 'none', borderRight: 'none', borderRadius: '0', borderTop: 'none', borderBottom: `1px solid ${ds.borderColor || '#d1d5db'}` } : {}),
  };

  const imageTextGap = ds.imageTextGap ?? 10;
  const overrides = useCatalogPageStore((s) => s.overrides);
  const cutouts = useAutoCutoutStore((s) => s.cutouts);
  const requestCutout = useAutoCutoutStore((s) => s.request);

  // P1a images-as-roles: Cards is a single-hero layout. We honour the FIRST
  // role declared in imageRoleColumns (default 'main' if user hasn't picked).
  // Data-image cells in `row.cells` still take priority — they represent an
  // explicit per-row override; this matches the prior "URL-cell wins" cascade.
  const hasActiveImages = !!(imageLookup?.hasProductImages || imageLookup?.hasCategoryImages);
  const heroRole = heroRoleFor(ds, hasActiveImages) || 'main';

  // Colour swatches config (document-level). Chips render from the 'colors'
  // column when present and not disabled.
  // Shape/size/mode läses inuti ColorVariants — här behövs bara VAR blocket
  // hamnar och OM det finns en färgkolumn alls.
  const chipPlacement = ds.colorDotsPlacement || 'below-text';
  const showChips = colorVariantsEnabled(ds) && colorsColIndex !== null;

  return (
    <div ref={ref} style={gridStyle}>
      {rows.map((row, rowIdx) => {
        if (row._groupHeader) {
          return (
            <CategoryHeader
              key={row.id}
              row={row}
              documentStyles={ds}
              imageLookup={imageLookup}
              isSubGroup={row._groupLevel === 1}
              atPageTop={rowIdx === 0}
            />
          );
        }

        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage(sku, heroRole) : null;
        // Cascading image fallback: column URL → library match → category image → null
        const catColIdx = headers.findIndex((h) => h.type === 'category' || /category|kategori/i.test(h.name));
        const categoryName = catColIdx >= 0 ? (row.cells[catColIdx] ?? '').trim() : '';
        const categoryImage = categoryName ? imageLookup?.getCategoryImage(categoryName, heroRole) : null;
        const imgEid = imageElementId(row.id);
        const rawHeroSrc = overrideImageSrc(overrides, imgEid)
          || (heroColIndex !== null ? row.cells[heroColIndex] : null)
          || libraryImage || categoryImage || null;
        const { src: heroSrc, isCutout: heroIsCutout } = resolveHeroCutout(
          rawHeroSrc, ds, cutouts, requestCutout, imageLookup?.isCutout?.(rawHeroSrc)
        );
        const productName = nameColIndex !== null ? (row.cells[nameColIndex] ?? '') : '';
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

        const cardEid = cardElementId(row.id);
        // Kortets egen textskala ovanpå katalogens ("Alla kort" × "Bara detta").
        // Samma referens som ds när kortet inte har någon egen — nollkostnad.
        const rds = scopedCardStyles(ds, cardTextMeta(overrides, cardEid));

        // Minimal-lägets META-RAD: alla ibockade fält utom namn och pris, på EN
        // rad. Varje fält behåller sitt EGET `data-element-id` som en `<span>`,
        // så klick-att-markera och per-fält-overrides fungerar precis som på en
        // egen rad — det är bara den visuella höjden som delas. Att slå ihop dem
        // till en enda nod hade gjort fyra fält omöjliga att styla var för sig.
        //
        // Greppet (fieldDrag) sitter INTE här. Det är absolutpositionerat och
        // skjuter in en marginal vid hover — mekanik byggd för staplade block,
        // som skulle hoppa i en inline-rad. Fälten går fortfarande att ordna om
        // via fältmenyn och Alt+piltangenterna, som läser samma cardTextOrder.
        const renderMetaLine = (cis) => {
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
              {/* 🔑 SEPARATORN LIGGER INNE I FÄLTETS EGEN NOD, inte mellan dem.
                  Som lös textnod tillhörde "·" inget objekt, och
                  selekterbarhetsgrinden i design-lint föll direkt på det
                  ("oselekterbart objekt (text) ·"). Objektkontraktet gäller
                  varje synlig text — även ett skiljetecken. */}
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

        // Per-product format override: render this product as a compact
        // full-width ROW instead of a card, so a single page can mix both.
        // Keeps every element's data-element-id/role so it stays selectable.
        const fmt = (ds.productFormats || {})[row.id];
        if (fmt === 'row') {
          return (
            <div
              key={row.id}
              data-element-id={cardEid}
              data-role={ROLE.card}
              onContextMenu={cardContextMenu(row.id)}
              style={applyStyle({
                gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 14,
                padding: '8px 0', borderBottom: `1px solid ${ds.borderColor || '#e5e7eb'}`,
                position: 'relative',
              }, cardBoxOverride(overrides, cardEid))}
            >
              <div style={{ width: 84, flexShrink: 0 }}>
                <HeroImage
                  src={heroSrc} aspectRatio={'1 / 1'}
                  focalX={ds.productImageFocalX ?? 50} focalY={ds.productImageFocalY ?? 50}
                  bgColor={placeholderBg} productName={productName} sku={sku} categoryName={categoryName}
                  accentColor={placeholderAccent} font={ds.headerFontFamily || ds.fontFamily || 'Arial'}
                  elementId={imgEid} styleOverride={overrideStyle(overrides, imgEid)}
                  treatment={imageTreatment(ds, heroIsCutout, overrideImgColor(overrides, imgEid))}
                />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                {nameColIndex !== null && (
                  <div
                    data-style-target="header" data-style-label="Product name"
                    data-element-id={nameElementId(row.id)} data-role={ROLE.name}
                    style={applyStyle({ ...nameStyle(rds), lineHeight: 1.25 }, overrideStyle(overrides, nameElementId(row.id)))}
                  >
                    {row.cells[nameColIndex] ?? ''}
                  </div>
                )}
                {descColIndex !== null && (
                  <div
                    data-style-target="body" data-style-label="Description"
                    data-element-id={cellElementId(row.id, headers[descColIndex].id)} data-role={ROLE.desc}
                    style={applyStyle({ ...descStyle(rds), lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }, overrideStyle(overrides, cellElementId(row.id, headers[descColIndex].id)))}
                  >
                    {row.cells[descColIndex] ?? ''}
                  </div>
                )}
                {accessoryStrip}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexShrink: 0 }}>
                {textColumns.filter((ci) => ci !== nameColIndex && ci !== descColIndex).map((ci) => {
                  const header = headers[ci];
                  if (!header) return null;
                  const cellEid = cellElementId(row.id, header.id);
                  return (
                    <div key={header.id}
                      data-style-target="body" data-style-label="Body text"
                      data-element-id={cellEid} data-role={ROLE.meta}
                      style={applyStyle({ ...metaStyle(rds), whiteSpace: 'nowrap' }, overrideStyle(overrides, cellEid))}
                    >
                      {formatCellValue(row.cells[priceSrc(ci)] ?? '', header)}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }

        return (
          <div
            key={row.id}
            data-element-id={cardEid}
            data-role={ROLE.card}
            onContextMenu={cardContextMenu(row.id)}
            style={applyStyle({
              ...cardStyle,
              // Kortets ruta på DOKUMENTNIVÅ ("Alla kort"). Saknas nycklarna
              // returnerar cardBoxStyle {} → mallens utseende är orört.
              ...cardBoxStyle(ds),
              ...(isFeatured ? { gridColumn: 'span 2', gridRow: 'span 2' } : {}),
            }, cardBoxOverride(overrides, cardEid))}
          >
            <HeroImage
              grow={spansRows(isFeatured, cardBoxOverride(overrides, cardEid))}
              src={heroSrc}
              aspectRatio={aspectRatio}
              focalX={ds.productImageFocalX ?? 50}
              focalY={ds.productImageFocalY ?? 50}
              bgColor={placeholderBg}
              productName={productName}
              sku={sku}
              categoryName={categoryName}
              accentColor={placeholderAccent}
              font={ds.headerFontFamily || ds.fontFamily || 'Arial'}
              elementId={imgEid}
              styleOverride={overrideStyle(overrides, imgEid)}
              treatment={imageTreatment(ds, heroIsCutout, overrideImgColor(overrides, imgEid))}
            />

            {chips && chipPlacement === 'below-image' && (
              <div style={{ padding: '8px 10px 0' }}>{chips}</div>
            )}

            {/* Text fields */}
            <div style={{
              padding: ds.heroFullBleed ? '8px 10px' : `${imageTextGap}px 10px 8px`,
              display: 'flex', flexDirection: 'column', gap: '4px',
              ...(ds.heroFullBleed ? {
                position: 'absolute', bottom: 0, left: 0, right: 0,
                background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.3) 60%, transparent 100%)',
                color: '#ffffff',
              } : {}),
            }}>
              {isMinimal ? (
                // Minimal mode: name + price on their own lines, everything
                // else the user checked on ONE condensed meta line. The
                // density is a TYPOGRAPHY choice, never a filter — see
                // resolveMinimalFieldSlots. A product catalog card without a
                // price reads as broken (cowork R2 fynd 3), so price keeps its
                // own line and is never gated behind the label-style choice.
                // Name/price markup is byte-identical to before, so a card
                // with nothing else checked renders exactly as it always did.
                minimalSlots.map((slot) => {
                  if (slot.kind === 'meta') {
                    return renderMetaLine(slot.cis);
                  }
                  const ci = slot.ci;
                  const isName = slot.kind === 'name';
                  const header = headers[ci];
                  if (!header) return null;
                  const eid = isName ? nameElementId(row.id) : cellElementId(row.id, header.id);
                  const value = row.cells[priceSrc(ci)] ?? '';
                  // The name always renders (an empty title still holds the
                  // card's shape); an empty price renders nothing at all.
                  if (!isName && String(value).trim() === '') return null;
                  return (
                    <div
                      key={header.id}
                      data-style-target={isName ? 'header' : 'body'}
                      data-style-label={isName ? 'Product name' : 'Price'}
                      data-element-id={eid}
                      data-role={isName ? ROLE.name : ROLE.meta}
                      style={Object.assign(applyStyle(isName ? {
                        ...nameStyle(rds),
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      } : { ...priceStyle(rds), opacity: 0.85 }, overrideStyle(overrides, eid)), fieldDrag.fieldStyle(row.id, ci))}
                      {...fieldDrag.fieldProps(row.id, ci)}
                    >
                      {fieldDrag.handle(row.id, ci)}
                      {isName ? (row.cells[nameColIndex] ?? '') : formatCellValue(value, header)}
                    </div>
                  );
                })
              ) : (
                // Normal mode: all columns, in the deliberate card order
                cardTextOrder.map((ci) => {
                  const header = headers[ci];
                  if (!header) return null;
                  const value = row.cells[priceSrc(ci)] ?? '';
                  const isDesc = ci === descColIndex;
                  const isName = ci === nameColIndex;
                  const isPrice = ci === priceColIndex;
                  const cellEid = cellElementId(row.id, header.id);
                  return (
                    <div
                      key={header.id}
                      data-style-target={isName ? 'header' : isDesc ? 'body' : 'body'}
                      data-style-label={isName ? 'Product name' : isDesc ? 'Description' : isPrice ? 'Price' : 'Body text'}
                      data-element-id={cellEid}
                      data-role={isName ? ROLE.name : isDesc ? ROLE.desc : ROLE.meta}
                      style={Object.assign(applyStyle(isDesc ? {
                        ...descStyle(rds),
                        lineHeight: 1.5,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        marginTop: '4px',
                      } : isName ? {
                        ...nameStyle(rds),
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      } : isPrice ? {
                        // Priset styrs av per-roll-typografin (priceFontSize
                        // m.fl.) precis som i grid-läget — "gör priserna
                        // större" ska ha samma effekt i alla layouter.
                        ...priceStyle(rds),
                        lineHeight: 1.4,
                        // Priset stänger kortet — ett eget litet andrum efter
                        // texten gör det till en avslutande beat i stället för
                        // ännu en rad i högen. Bara i smart-ordningen (i
                        // tabellordning kan priset ligga först — då ingen marg).
                        // …only when the price actually IS last: with an
                        // explicit dragged order it can sit anywhere, and a
                        // gap above a mid-card price reads as a mistake.
                        marginTop: cardTextOrder[cardTextOrder.length - 1] === ci && cardTextOrder.length > 1 ? '8px' : 0,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      } : {
                        ...metaStyle(rds),
                        lineHeight: 1.4,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      // applyStyle takes exactly (base, override) — a third
                      // argument is silently ignored, so the drag affordance
                      // has to be merged onto the RESULT, not passed alongside.
                      }, overrideStyle(overrides, cellEid)), fieldDrag.fieldStyle(row.id, ci))}
                      {...fieldDrag.fieldProps(row.id, ci)}
                    >
                      {fieldDrag.handle(row.id, ci)}
                      {!isDesc && !ds.hideColumnHeaders && !(ds.hiddenColumnTitles || []).includes(ci) && (
                        <>
                          {/* Etikettens stil bor i fieldLabelStyle — den kan
                              följa dokumentets rubrik (som förut), VÄRDET, eller
                              vara egen. Se roleTypography.js. */}
                          <span
                            style={fieldLabelStyle(rds, isName ? 'name' : isPrice ? 'price' : 'meta')}
                            data-field-label={isName ? 'name' : isPrice ? 'price' : 'meta'}
                            data-style-target="header" data-style-label="Header font & size"
                          >
                            {((ds.columnTitleOverrides || {})[ci] || header.name)}:
                          </span>{' '}
                        </>
                      )}
                      <span style={{ color: isDesc ? undefined : ds.cellColor }} data-style-target="body" data-style-label="Body text">
                        {header.type === 'image' && value ? (
                          <img
                            src={value}
                            alt=""
                            style={{ width: categoryImgSize, height: categoryImgSize, objectFit: 'cover', borderRadius: 3, display: 'inline-block', verticalAlign: 'middle' }}
                          />
                        ) : (
                          formatCellValue(value, header)
                        )}
                      </span>
                    </div>
                  );
                })
              )}
              {/* Ruta för antal (kort tpl-gallery-by-purpose, Calle 2026-11-18): samma
                  skrivrad som tabellens Antal-kolumn, så en prislista i kortform
                  också är ett orderblad. */}
              {ds.showOrderColumn && (
                <div data-order-line style={{ ...metaStyle(rds), display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4, whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: '0.85em', opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{ds.orderColumnLabel || 'Qty'}</span>
                  <span style={{ flex: 1, maxWidth: 64, borderBottom: '1px solid currentColor', opacity: 0.4, height: '1em' }} />
                </div>
              )}
              {/* Add-ons render inside the text container so they follow it in
                  both normal and full-bleed (overlay) card variants. */}
              {accessoryStrip}
            </div>
            {chips && chipPlacement !== 'below-image' && (
              <div style={{ padding: '0 10px 10px' }}>{chips}</div>
            )}
          </div>
        );
      })}
      {rows.length === 0 && (
        <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '24px', color: '#9ca3af' }}>
          —
        </div>
      )}
      {cardMenu && <CardCustomMenu {...cardMenu} onClose={() => setCardMenu(null)} />}
    </div>
  );
});

export default PreviewCards;
