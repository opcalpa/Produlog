// Accessory block ("tillbehör") — the add-ons linked to a product via the
// Accessory of column, rendered under the parent in the card layouts. Three
// display modes (documentStyles.accessoriesDisplay), modelled on how modern
// webshops present add-ons:
//   'strip'  — compact "+ thumb name  fields" rows (default)
//   'cards'  — mini card grid (thumb over name/fields)
//   'table'  — mini data table with a column-header row
// Which extra data columns show per add-on comes from
// documentStyles.accessoriesFields (default: the price column) — picked in
// the Inspector's Accessories panel. An optional heading
// (accessoriesHeadingEnabled/-Text) labels the section, defaulting to the
// UI-language word for "Accessories". The whole block is selectable on the
// canvas (data-role="accessoryBlock").

import { metaStyle } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';
import { resolveAccessoryFields } from '../../lib/accessoryColumns';
import { useT } from '../../i18n/useI18n';

export function accessoryElementId(parentRowId) {
  return `acc-${parentRowId}`;
}

export default function AccessoryStrip({
  accessories,
  headers,
  ds,
  imageLookup,
  skuColumnIndex,
  nameColIndex,
  heroRole = 'main',
  compact = false,
  parentRowId = null,
}) {
  const t = useT();
  if (!accessories || accessories.length === 0) return null;

  const border = ds.borderColor || 'rgba(0,0,0,0.12)';
  const mode = ds.accessoriesDisplay || 'strip';
  const fieldIdxs = resolveAccessoryFields(headers, ds.accessoriesFields);

  const items = accessories.map((a) => {
    const sku = skuColumnIndex >= 0 ? a.cells[skuColumnIndex] : null;
    return {
      id: a.id,
      img: sku ? imageLookup?.getProductImage?.(sku, heroRole) : null,
      name: (nameColIndex != null && nameColIndex >= 0 ? a.cells[nameColIndex] : '') || sku || '',
      fields: fieldIdxs.map((fi) => formatCellValue(a.cells[fi] ?? '', headers[fi])),
    };
  });

  const heading = ds.accessoriesHeadingEnabled
    ? ((ds.accessoriesHeadingText || '').trim() || t('accessoriesHeadingDefault'))
    : null;
  const headingEl = heading ? (
    <div style={{
      ...metaStyle(ds),
      fontSize: '0.8em',
      textTransform: 'uppercase',
      letterSpacing: '0.14em',
      opacity: 0.6,
      marginBottom: 4,
    }}>
      {heading}
    </div>
  ) : null;

  const wrapperProps = {
    'data-accessory-strip': 'true',
    'data-role': 'accessoryBlock',
    ...(parentRowId ? { 'data-element-id': accessoryElementId(parentRowId) } : {}),
  };
  const wrapperBase = { borderTop: `1px solid ${border}`, marginTop: 6, paddingTop: 6 };

  if (mode === 'cards') {
    // Mini card grid — Shopify-style "goes well with" tiles.
    return (
      <div {...wrapperProps} style={wrapperBase}>
        {headingEl}
        <div style={{
          display: 'grid',
          // Always 3 tracks: a lone add-on renders as a modest 1/3-width tile
          // instead of ballooning to the parent hero's size.
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 6,
        }}>
          {items.map((a) => (
            <div key={a.id} style={{ minWidth: 0 }}>
              {a.img ? (
                <img src={a.img} alt="" style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 3, display: 'block' }} />
              ) : (
                <div style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: 3, background: 'rgba(0,0,0,0.06)' }} />
              )}
              <div style={{ ...metaStyle(ds), lineHeight: 1.3, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {a.name}
              </div>
              {a.fields.filter(Boolean).map((v, i) => (
                <div key={i} style={{ ...metaStyle(ds), lineHeight: 1.3, opacity: 0.75, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}</div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'table') {
    const cellEllipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

    // Failsafe for many picked fields: real columns only fit ~3 extra fields
    // inside a card-width block. Beyond that, degrade DETERMINISTICALLY (no
    // measuring, identical in PDF export) to a stacked spec-list per add-on:
    // name line + wrapping "LABEL value" pairs. All data stays readable —
    // never seven crushed columns of ellipses.
    if (fieldIdxs.length > 3) {
      return (
        <div {...wrapperProps} style={wrapperBase}>
          {headingEl}
          {items.map((a) => (
            <div key={a.id} style={{ padding: '4px 0', borderBottom: `1px solid ${border}`, ...metaStyle(ds), lineHeight: 1.35 }}>
              <div style={cellEllipsis}>{a.name}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', marginTop: 1 }}>
                {fieldIdxs.map((fi, i) => a.fields[i] ? (
                  <span key={headers[fi].id} style={{ whiteSpace: 'nowrap' }}>
                    <span style={{ opacity: 0.5, fontSize: '0.75em', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{headers[fi].name} </span>
                    <span style={{ opacity: 0.85 }}>{a.fields[i]}</span>
                  </span>
                ) : null)}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // Mini data table — a real column-header row + aligned columns, so it
    // reads distinctly more "data" than the strip.
    const cols = `minmax(0, 2fr)${' minmax(0, 1fr)'.repeat(fieldIdxs.length)}`;
    return (
      <div {...wrapperProps} style={wrapperBase}>
        {headingEl}
        <div style={{
          display: 'grid', gridTemplateColumns: cols, gap: 8,
          ...metaStyle(ds), fontSize: '0.75em', textTransform: 'uppercase',
          letterSpacing: '0.08em', opacity: 0.55, paddingBottom: 2,
          borderBottom: `1px solid ${border}`,
        }}>
          <span style={cellEllipsis}>{nameColIndex >= 0 ? headers[nameColIndex]?.name : ''}</span>
          {fieldIdxs.map((fi) => (
            <span key={headers[fi].id} style={{ ...cellEllipsis, textAlign: 'right' }}>{headers[fi].name}</span>
          ))}
        </div>
        {items.map((a) => (
          <div
            key={a.id}
            style={{
              display: 'grid', gridTemplateColumns: cols, gap: 8,
              padding: '3px 0', borderBottom: `1px solid ${border}`,
              ...metaStyle(ds), lineHeight: 1.35,
            }}
          >
            <span style={cellEllipsis}>{a.name}</span>
            {a.fields.map((v, i) => (
              <span key={i} style={{ ...cellEllipsis, textAlign: 'right', opacity: 0.85 }}>{v}</span>
            ))}
          </div>
        ))}
      </div>
    );
  }

  // 'strip' (default) — compact "+ thumb name  fields" rows.
  const thumb = compact ? 16 : 20;
  return (
    <div {...wrapperProps} style={{ ...wrapperBase, display: 'flex', flexDirection: 'column', gap: 4 }}>
      {headingEl}
      {items.map((a) => (
        <div
          key={a.id}
          // wrap: many picked fields break to the next line instead of
          // squeezing the name out of the row.
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, ...metaStyle(ds), lineHeight: 1.3 }}
        >
          <span style={{ opacity: 0.5, flexShrink: 0 }}>+</span>
          {a.img && (
            <img
              src={a.img}
              alt=""
              style={{ width: thumb, height: thumb, objectFit: 'cover', borderRadius: 3, flexShrink: 0 }}
            />
          )}
          {/* minWidth keeps the name readable — extra fields wrap to the next
              line before the name gets crushed. */}
          <span style={{ flex: 1, minWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {a.name}
          </span>
          {a.fields.filter(Boolean).map((v, i, arr) => (
            <span key={i} style={{ flexShrink: 0, whiteSpace: 'nowrap', opacity: i === arr.length - 1 ? 0.85 : 0.6 }}>{v}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
