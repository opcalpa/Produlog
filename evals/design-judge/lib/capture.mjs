// Screenshot each fixture for the judge: the cover page and the "fullest" product
// page (the data page with the most product cards — most representative of the
// catalog's layout). Element-screenshots at 2× for crisp, crop-free page bitmaps.
// Unlike the lint phase, we DON'T stub remote images — this is a manual offline
// run and real category/hero imagery matters for an aesthetic judgment.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

// Capture one fixture → { id, cover: {path, hash}, product: {path, hash} }.
export async function captureFixture(context, baseUrl, renderPath, fixture, shotsDir) {
  const page = await context.newPage();
  try {
    const url = `${baseUrl}${renderPath}?seed=${encodeURIComponent(fixture.seed)}&template=${encodeURIComponent(fixture.template)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__produlog_ready === true, { timeout: 30000 });

    const dir = join(shotsDir, fixture.id);
    mkdirSync(dir, { recursive: true });
    const out = { id: fixture.id, type: 'candidate' };

    // Cover: first [data-page][data-role="cover"], fallback to page 0.
    const cover = page.locator('[data-page][data-role="cover"]').first();
    const coverEl = (await cover.count()) > 0 ? cover : page.locator('[data-page]').first();
    const coverPath = join(dir, 'cover.png');
    await coverEl.screenshot({ path: coverPath });
    out.cover = { path: coverPath, hash: sha256(readFileSync(coverPath)) };

    // Product page: the data page with the most product cards.
    const bestIndex = await page.evaluate(() => {
      const pages = [...document.querySelectorAll('[data-page][data-role="page"]')];
      let best = -1;
      let bestCount = -1;
      pages.forEach((p) => {
        const c = p.querySelectorAll('[data-role="productCard"]').length;
        if (c > bestCount) {
          bestCount = c;
          best = p.getAttribute('data-page');
        }
      });
      return best;
    });
    const productLoc =
      bestIndex != null
        ? page.locator(`[data-page="${bestIndex}"]`).first()
        : page.locator('[data-page][data-role="page"]').first();
    const productPath = join(dir, 'product.png');
    await productLoc.screenshot({ path: productPath });
    out.product = { path: productPath, hash: sha256(readFileSync(productPath)) };

    return out;
  } finally {
    await page.close();
  }
}

// Load an anchor image file → { path, hash, b64 }. Returns null if unreadable.
export function loadImage(path) {
  try {
    const buf = readFileSync(path);
    return { path, hash: sha256(buf), b64: buf.toString('base64') };
  } catch {
    return null;
  }
}

export { sha256 };
