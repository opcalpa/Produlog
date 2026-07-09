// Accessory strip ("tillbehörsrad") — the add-ons linked to a product via the
// Accessory of column, rendered webshop-style under the parent's card text:
// "+ [thumb] 3 m textilsladd   199 kr". Language-neutral by design (no label,
// just the + prefix) so catalog output never depends on the UI language.
// Composition sibling of ColorChips: product-unique data at a document-level
// placement, styled from documentStyles.

import { metaStyle } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';

const PRICE_PATTERNS = /^(price|pris|cost|kostnad|retail|rek\.?\s*pris)$/i;

export default function AccessoryStrip({
  accessories,
  headers,
  ds,
  imageLookup,
  skuColumnIndex,
  nameColIndex,
  heroRole = 'main',
  compact = false,
}) {
  if (!accessories || accessories.length === 0) return null;

  // First Amount-typed column, else a price-named one — same duck-typing the
  // preview layouts use.
  let priceColIndex = headers.findIndex((h) => h.type === 'price');
  if (priceColIndex < 0) priceColIndex = headers.findIndex((h) => PRICE_PATTERNS.test(h.name.trim()));

  const border = ds.borderColor || 'rgba(0,0,0,0.12)';
  const thumb = compact ? 16 : 20;

  return (
    <div
      data-accessory-strip="true"
      style={{
        borderTop: `1px solid ${border}`,
        marginTop: 6,
        paddingTop: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      {accessories.map((a) => {
        const sku = skuColumnIndex >= 0 ? a.cells[skuColumnIndex] : null;
        const img = sku ? imageLookup?.getProductImage?.(sku, heroRole) : null;
        const name = (nameColIndex != null && nameColIndex >= 0 ? a.cells[nameColIndex] : '') || sku || '';
        const price = priceColIndex >= 0 ? formatCellValue(a.cells[priceColIndex] ?? '', headers[priceColIndex]) : '';
        return (
          <div
            key={a.id}
            style={{ display: 'flex', alignItems: 'center', gap: 6, ...metaStyle(ds), lineHeight: 1.3 }}
          >
            <span style={{ opacity: 0.5, flexShrink: 0 }}>+</span>
            {img && (
              <img
                src={img}
                alt=""
                style={{ width: thumb, height: thumb, objectFit: 'cover', borderRadius: 3, flexShrink: 0 }}
              />
            )}
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {name}
            </span>
            {price && <span style={{ flexShrink: 0, opacity: 0.85, whiteSpace: 'nowrap' }}>{price}</span>}
          </div>
        );
      })}
    </div>
  );
}
