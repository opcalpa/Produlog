// Bilder-sidans vy "Produkter" (kort `lib-products-view`, specen
// specs/bibliotek-produkt-forst-2026-11-03.md). Ren: tabellens rader +
// bibliotekets träd in, en rad per produkt med dess bilder ut. Ingen ny
// datamodell — en bild hör till en produkt genom `tags.skus`, precis som
// tabellens bildceller och katalogen läser den.
import { liveImagesOf, selKey } from './imageResolve';
import { SKU_PATTERNS } from '../utils/cardColumns';
import { imageUrlsOf } from '../components/table/cellDisplay';

const isImageHeader = (h) => h?.type === 'image' || h?.type === 'image-library';

export function skuColumnIndexOf(headers) {
  return (headers || []).findIndex((h) => h?.name && SKU_PATTERNS.test(String(h.name).trim()));
}

function nameColumnIndexOf(headers, skuIdx) {
  const i = (headers || []).findIndex((h, idx) => idx !== skuIdx && h && !h.hidden && !isImageHeader(h));
  return i >= 0 ? i : 0;
}

const newest = (list) => list.reduce((best, c) => ((c.createdAt || 0) > (best.createdAt || 0) ? c : best), list[0]);

/**
 * Produktens huvudbild. Uttryckligt val vinner (utan roll, sedan för
 * huvudbildsrollen), sedan senaste bilden med rollen `main`, sedan senaste
 * bilden alls. Utan rollsteget kunde en nyss tillagd miljöbild bli
 * "Huvudbild" på en riktig import (demot har huvudbilden först och döljer det).
 */
export function productHero(images, selections, sku) {
  if (!images.length) return null;
  for (const role of ['', 'main']) {
    const id = selections?.[selKey('sku', sku, role)];
    const chosen = id && images.find((im) => im.id === id);
    if (chosen) return chosen;
  }
  const mains = images.filter((im) => (im.tags?.roles || []).includes('main'));
  return newest(mains.length ? mains : images);
}

/**
 * @returns {{
 *   skuColumnIndex: number,
 *   products: { rowId, sku, name, images: object[], hero: object|null }[],
 *   withoutImage: number,
 *   unassigned: object[],
 * }}
 * `images` är ordnade huvudbild först, sedan nyast. En bildadress som bara
 * finns i en tabellcell (inte i biblioteket) visas också, märkt `fromCell`.
 */
export function groupImagesByProduct(headers = [], rows = [], folders = [], selections = {}) {
  const skuIdx = skuColumnIndexOf(headers);
  const nameIdx = nameColumnIndexOf(headers, skuIdx);
  const imageCols = headers.map((h, i) => (isImageHeader(h) ? i : -1)).filter((i) => i >= 0);
  const live = liveImagesOf(folders);

  const bySku = new Map();
  const unassigned = [];
  for (const img of live) {
    const skus = img.tags?.skus || [];
    if (!skus.length) { unassigned.push(img); continue; }
    for (const s of skus) {
      const key = String(s).trim();
      if (!bySku.has(key)) bySku.set(key, []);
      bySku.get(key).push(img);
    }
  }

  const products = [];
  for (const row of rows || []) {
    if (row?.hidden) continue;
    const cells = row?.cells || [];
    if (!cells.some((c) => String(c ?? '').trim())) continue;
    const sku = skuIdx >= 0 ? String(cells[skuIdx] ?? '').trim() : '';
    const name = String(cells[nameIdx] ?? '').trim();

    const lib = sku ? (bySku.get(sku) || []) : [];
    const known = new Set(lib.map((im) => im.src));
    const fromCells = [];
    for (const ci of imageCols) {
      for (const url of imageUrlsOf(cells[ci] ?? '')) {
        if (known.has(url)) continue;
        known.add(url);
        fromCells.push({ id: `cell:${row.id}:${url}`, src: url, name: url.split('/').pop(), linked: true, fromCell: true, tags: { roles: [], skus: sku ? [sku] : [] } });
      }
    }
    const all = [...lib, ...fromCells];
    const hero = lib.length ? productHero(lib, selections, sku) : (fromCells[0] || null);
    const rest = all.filter((im) => im !== hero).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    products.push({ rowId: row.id, sku, name, images: hero ? [hero, ...rest] : rest, hero });
  }

  return {
    skuColumnIndex: skuIdx,
    products,
    withoutImage: products.filter((p) => !p.images.length).length,
    unassigned: unassigned.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
  };
}
