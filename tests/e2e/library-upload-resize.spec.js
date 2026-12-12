import { test, expect } from './fixtures';

// Kort `lib-upload-resize-and-cap` (granskningen 2026-11-01). Biblioteket läste
// varje uppladdad fil rå: en mobilbild på 4032×3024 blev en data-URL på flera MB,
// och hela trädet skrivs om till IndexedDB och synkas som EN jsonb-rad vid
// varje ändring. Nu går varje uppladdning genom samma läsare: 1600 px på
// långsidan, och en fil över 25 MB nekas med en rad som säger varför.

async function openLibrary(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/images');
  await page.locator('[data-images-view]').getByRole('button', { name: /^(Folders|Mappar)$/i }).click();
  await expect(page.locator('input[type="file"]').first()).toBeAttached({ timeout: 20_000 });
}

// En brusig 4032×3024 JPEG (som en mobilbild, ~4–8 MB) gjord i webbläsaren.
async function phonePhoto(page) {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 4032; c.height = 3024;
    const ctx = c.getContext('2d');
    const d = ctx.createImageData(c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255;
    }
    ctx.putImageData(d, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  });
  return Buffer.from(b64, 'base64');
}

// Storleken prövas på den vanliga vägen (AI-vägen läser via samma läsare).
// Testet kör utloggat, och AI-frågan visas bara för inloggade (kort
// `lib-small-fixes`): utan inloggning hade AI:n ändå bara gissat på filnamnet.
async function upload(page, file) {
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await expect(page.getByRole('button', { name: /Skip AI analysis|Hoppa över AI/ })).toHaveCount(0);
}

const libraryImage = (page, name) => page.evaluate(async (n) => {
  const s = (await import('/src/store/useImageStore.js')).default.getState();
  const walk = (fs) => fs.flatMap((f) => [...(f.images || []), ...walk(f.children || [])]);
  const img = walk(s.folders).find((i) => i.name === n);
  if (!img) return null;
  const dims = await new Promise((r) => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.src = img.src; });
  return { srcLength: img.src.length, dims };
}, name);

test('en mobilbild skalas ned till 1600 px innan den hamnar i biblioteket', async ({ page }) => {
  await openLibrary(page);
  const photo = await phonePhoto(page);
  await upload(page, { name: 'phone.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect.poll(() => libraryImage(page, 'phone.jpg'), { timeout: 20_000 }).not.toBeNull();
  const img = await libraryImage(page, 'phone.jpg');
  const rawDataUrl = Math.ceil(photo.length / 3) * 4;
  console.log('före', rawDataUrl, 'efter', img.srcLength, img.dims);
  expect(img.dims).toEqual([1600, 1200]);
  expect(img.srcLength).toBeLessThan(rawDataUrl / 3);
});

test('en fil över 25 MB nekas, och raden säger varför', async ({ page }) => {
  await openLibrary(page);
  const big = Buffer.alloc(26 * 1024 * 1024, 1);
  await upload(page, { name: 'huge.jpg', mimeType: 'image/jpeg', buffer: big });
  await expect(page.locator('[data-notice]')).toContainText(/25 MB/, { timeout: 10_000 });
  expect(await libraryImage(page, 'huge.jpg')).toBeNull();
});
