// Pure core of Catalog Readiness — plain data in, score out. No store imports,
// so it unit-tests without the browser/supabase deps. See readiness.js for the
// store-gathering computeReadiness() wrapper.

import { isPriceHeader, isCategoryHeader, SKU_PATTERNS } from '../utils/cardColumns';
import { isCategoryRole } from './categoryLevels';

export function countImages(folders) {
  let n = 0;
  for (const f of folders || []) {
    n += (f.images?.length || 0);
    if (f.children?.length) n += countImages(f.children);
  }
  return n;
}

const filled = (cell) => String(cell ?? '').trim() !== '';

/**
 * readinessFromState(state) → { score, gaps, productCount } — PURE.
 * state = { headers, rows, brandName, companyName, documentStyles, imageCount }
 * Each check is a 0..1 fraction; score is their average (0..100). Failing checks
 * become gap rows (worst-first) with a count + a Kaisa show-me `target`.
 * Per-product gaps (prices, photos, sku) also carry `rowIds`, so the text can
 * name the products instead of only counting them (kort help-names-the-product).
 */
export function readinessFromState(state = {}) {
  const headers = state.headers || [];
  const rows = (state.rows || []).filter((r) => !r.hidden);
  const documentStyles = state.documentStyles || {};
  const n = rows.length;
  const checks = [];

  const priceIdx = headers.findIndex((h) => isPriceHeader(h));
  const skuIdx = headers.findIndex((h) => SKU_PATTERNS.test((h.name || '').trim()));
  const imageIdx = headers.findIndex((h) => h.type === 'image-library');

  if (n) {
    if (priceIdx >= 0) {
      const ids = rows.filter((r) => !filled(r.cells[priceIdx])).map((r) => r.id);
      const missing = ids.length;
      checks.push({ score: (n - missing) / n, gap: missing ? { key: 'prices', count: missing, rowIds: ids, target: 'add-row' } : null });
    }
    if (imageIdx >= 0) {
      const ids = rows.filter((r) => !filled(r.cells[imageIdx])).map((r) => r.id);
      const missing = ids.length;
      checks.push({ score: (n - missing) / n, gap: missing ? { key: 'photos', count: missing, rowIds: ids, target: 'images' } : null });
    } else {
      const hasPhotos = (state.imageCount || 0) > 0;
      checks.push({ score: hasPhotos ? 1 : 0, gap: hasPhotos ? null : { key: 'photos', target: 'images' } });
    }
    if (skuIdx >= 0) {
      const ids = rows.filter((r) => !filled(r.cells[skuIdx])).map((r) => r.id);
      const missing = ids.length;
      checks.push({ score: (n - missing) / n, gap: missing ? { key: 'sku', count: missing, rowIds: ids, target: 'add-row' } : null });
    }
  }

  const hasCategory = headers.some((h) => isCategoryRole(h.role) || h.type === 'category') || headers.some((h) => isCategoryHeader(h));
  checks.push({ score: hasCategory ? 1 : 0, gap: hasCategory ? null : { key: 'category', target: 'add-row' } });

  const hasBrand = !!String(state.brandName || '').trim() || !!String(state.companyName || '').trim();
  checks.push({ score: hasBrand ? 1 : 0, gap: hasBrand ? null : { key: 'brand', target: 'section-brand' } });

  const designTouched =
    (documentStyles.fontFamily && documentStyles.fontFamily !== 'Arial') ||
    (documentStyles.headerFontFamily && documentStyles.headerFontFamily !== 'Arial') ||
    (documentStyles.catalogBgColor && documentStyles.catalogBgColor.toLowerCase() !== '#ffffff');
  const hasTemplate = !!documentStyles.templateId || designTouched;
  checks.push({ score: hasTemplate ? 1 : 0, gap: hasTemplate ? null : { key: 'template', target: 'section-template' } });

  const score = checks.length ? Math.round((100 * checks.reduce((a, c) => a + c.score, 0)) / checks.length) : 0;
  const gaps = checks.filter((c) => c.gap).sort((a, b) => a.score - b.score).map((c) => c.gap);
  return { score, gaps, productCount: n };
}
