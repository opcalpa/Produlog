// Opt-in SKU generator. Design mirrors the dominant Shopify SKU-app pattern
// (SKUGen / F:SKU / Mechanic): a guided SEGMENT builder rather than a raw token
// string, because the target user (a non-technical brand founder) shouldn't have
// to learn a mini-language.
//
// A template is an ordered list of segments:
//   { type: 'text',    value }                 → static prefix/suffix
//   { type: 'column',  colIndex, take }        → first `take` chars of a column
//                                                 value (take 0 = whole value)
//   { type: 'counter', start, pad, step }      → sequential number, zero-padded
// Plus options: { separator, uppercase }.
//
// Uniqueness: the recommended default is significant prefix segments + a trailing
// counter. When a counter is present we GUARANTEE uniqueness by skipping the
// counter forward past any value already in use. Without a counter (pure
// attribute SKUs, à la the user's own scheme) collisions are possible, so we
// flag them and the UI nudges the user to add a counter.

// Strip spaces so multi-word values compact cleanly ("Tea Towels" → "TEATOW").
function clean(v) {
  return String(v ?? '').trim().replace(/\s+/g, '');
}

export function segmentValue(seg, row, counterVal) {
  if (!seg) return '';
  if (seg.type === 'text') return seg.value || '';
  if (seg.type === 'column') {
    const raw = clean(row?.cells?.[seg.colIndex]);
    return seg.take && seg.take > 0 ? raw.slice(0, seg.take) : raw;
  }
  if (seg.type === 'counter') {
    return String(counterVal).padStart(seg.pad || 0, '0');
  }
  return '';
}

export function buildSkuForRow(segments, row, opts, counterVal) {
  const sep = opts?.separator ?? '-';
  const parts = (segments || [])
    .map((s) => segmentValue(s, row, counterVal))
    .filter((p) => p !== '' && p != null);
  let sku = parts.join(sep);
  if (opts?.uppercase !== false) sku = sku.toUpperCase();
  return sku;
}

/**
 * Generate SKUs for `rows`. Returns `[{ rowId, sku, collision }]` for the rows
 * that should be written (already filtered by `mode`).
 *  - skuColIndex: index of the SKU column
 *  - mode: 'empty' = only rows whose SKU cell is blank; 'all' = every row
 */
export function generateSkus(segments, rows, opts, skuColIndex, mode) {
  const used = new Set();
  // Seed with SKUs we are NOT regenerating, so new ones don't collide with them.
  if (mode === 'empty') {
    for (const r of rows || []) {
      if (r._groupHeader) continue;
      const cur = clean(r.cells?.[skuColIndex]);
      if (cur) used.add(cur.toUpperCase());
    }
  }
  const counterSeg = (segments || []).find((s) => s.type === 'counter');
  const step = counterSeg?.step || 1;
  let counter = counterSeg ? (counterSeg.start ?? 1) : 0;

  const updates = [];
  for (const r of rows || []) {
    if (r._groupHeader) continue;
    const cur = clean(r.cells?.[skuColIndex]);
    if (mode === 'empty' && cur) continue;
    let sku = buildSkuForRow(segments, r, opts, counter);
    if (counterSeg) {
      while (used.has(sku.toUpperCase())) {
        counter += step;
        sku = buildSkuForRow(segments, r, opts, counter);
      }
      counter += step;
    }
    used.add(sku.toUpperCase());
    updates.push({ rowId: r.id, sku });
  }
  // Without a counter, flag any SKU that still isn't unique (incl. vs seeded).
  if (!counterSeg) {
    const counts = {};
    if (mode === 'empty') {
      for (const r of rows || []) {
        if (r._groupHeader) continue;
        const cur = clean(r.cells?.[skuColIndex]);
        if (cur) counts[cur.toUpperCase()] = (counts[cur.toUpperCase()] || 0) + 1;
      }
    }
    for (const u of updates) counts[u.sku.toUpperCase()] = (counts[u.sku.toUpperCase()] || 0) + 1;
    for (const u of updates) u.collision = counts[u.sku.toUpperCase()] > 1;
  }
  return updates;
}

// SKU values that appear on more than one row — the data-integrity guard that
// protects image matching (SKU is the join key to the image library).
export function findDuplicateSkus(rows, skuColIndex) {
  if (skuColIndex == null || skuColIndex < 0) return new Set();
  const counts = {};
  for (const r of rows || []) {
    if (r._groupHeader) continue;
    const v = clean(r.cells?.[skuColIndex]);
    if (!v) continue;
    counts[v] = (counts[v] || 0) + 1;
  }
  const dups = new Set();
  for (const [k, c] of Object.entries(counts)) if (c > 1) dups.add(k);
  return dups;
}
