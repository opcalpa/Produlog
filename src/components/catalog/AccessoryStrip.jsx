// Accessory block ("tillbehör") — the add-ons linked to a product via the
// Accessory of column, rendered under the parent in the card layouts. Three
// display modes (documentStyles.accessoriesDisplay), modelled on how modern
// webshops present add-ons:
//   'strip'  — compact "+ thumb name  price" rows (default)
//   'cards'  — mini card grid (thumb over name/price)
//   'table'  — mini table rows (name · sku · price)
// Language-neutral by design (no label text) so catalog output never depends
// on the UI language. The whole block is selectable on the canvas
// (data-role="accessoryBlock") — clicking it opens its display settings in
// the Inspector.

import { metaStyle } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';

const PRICE_PATTERNS = /^(price|pris|cost|kostnad|retail|rek\.?\s*pris)$/i;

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
  if (!accessories || accessories.length === 0) return null;

  // First Amount-typed column, else a price-named one — same duck-typing the
  // preview layouts use.
  let priceColIndex = headers.findIndex((h) => h.type === 'price');
  if (priceColIndex < 0) priceColIndex = headers.findIndex((h) => PRICE_PATTERNS.test(h.name.trim()));

  const border = ds.borderColor || 'rgba(0,0,0,0.12)';
  const mode = ds.accessoriesDisplay || 'strip';

  const items = accessories.map((a) => {
    const sku = skuColumnIndex >= 0 ? a.cells[skuColumnIndex] : null;
    return {
      id: a.id,
      sku,
      img: sku ? imageLookup?.getProductImage?.(sku, heroRole) : null,
      name: (nameColIndex != null && nameColIndex >= 0 ? a.cells[nameColIndex] : '') || sku || '',
      price: priceColIndex >= 0 ? formatCellValue(a.cells[priceColIndex] ?? '', headers[priceColIndex]) : '',
    };
  });

  const wrapperProps = {
    'data-accessory-strip': 'true',
    'data-role': 'accessoryBlock',
    ...(parentRowId ? { 'data-element-id': accessoryElementId(parentRowId) } : {}),
  };

  if (mode === 'cards') {
    // Mini card grid — Shopify-style "goes well with" tiles.
    return (
      <div
        {...wrapperProps}
        style={{
          borderTop: `1px solid ${border}`,
          marginTop: 6,
          paddingTop: 6,
          display: 'grid',
          // Always 3 tracks: a lone add-on renders as a modest 1/3-width tile
          // instead of ballooning to the parent hero's size.
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 6,
        }}
      >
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
            {a.price && (
              <div style={{ ...metaStyle(ds), lineHeight: 1.3, opacity: 0.75 }}>{a.price}</div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'table') {
    // Mini table — data-first rows: name · sku · price.
    return (
      <div
        {...wrapperProps}
        style={{ marginTop: 6, borderTop: `1px solid ${border}` }}
      >
        {items.map((a) => (
          <div
            key={a.id}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '3px 0', borderBottom: `1px solid ${border}`,
              ...metaStyle(ds), lineHeight: 1.35,
            }}
          >
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
            {a.sku && <span style={{ opacity: 0.55, flexShrink: 0, fontSize: '0.85em' }}>{a.sku}</span>}
            {a.price && <span style={{ flexShrink: 0, opacity: 0.9, whiteSpace: 'nowrap' }}>{a.price}</span>}
          </div>
        ))}
      </div>
    );
  }

  // 'strip' (default) — compact "+ thumb name  price" rows.
  const thumb = compact ? 16 : 20;
  return (
    <div
      {...wrapperProps}
      style={{
        borderTop: `1px solid ${border}`,
        marginTop: 6,
        paddingTop: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      {items.map((a) => (
        <div
          key={a.id}
          style={{ display: 'flex', alignItems: 'center', gap: 6, ...metaStyle(ds), lineHeight: 1.3 }}
        >
          <span style={{ opacity: 0.5, flexShrink: 0 }}>+</span>
          {a.img && (
            <img
              src={a.img}
              alt=""
              style={{ width: thumb, height: thumb, objectFit: 'cover', borderRadius: 3, flexShrink: 0 }}
            />
          )}
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {a.name}
          </span>
          {a.price && <span style={{ flexShrink: 0, opacity: 0.85, whiteSpace: 'nowrap' }}>{a.price}</span>}
        </div>
      ))}
    </div>
  );
}
