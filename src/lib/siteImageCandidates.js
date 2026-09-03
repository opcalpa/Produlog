// siteImageCandidates.js — sajtens skördade bilder: dedup på INNEHÅLL, inte adress.
//
// 🔑 MÄTT PÅ GOATLANE.COM 2026-09-03 (kortet `mood-image-chooser`). Skörden gav
// 8 kandidater, och två av dem var BYTE-IDENTISKA: `Frame-36.jpg` och
// `Frame-36_2669x1454_crop_center.jpg` har samma md5 (60b42228…) men olika
// adresser, så URL-dedupen i `capture-site` släppte igenom båda. 8 skördade =
// 7 unika bilder. På en sajt med fler storleksvarianter blir slöseriet större,
// och i en ruta där hon ska bocka av blir det direkt förvirrande: samma bild
// två gånger läser som ett fel i produkten, inte som ett CDN-artefakt.
//
// Mönstret är GENERELLT, inte ett plattformsspecialfall. Shopify skriver
// `_2669x1454_crop_center`, WordPress skriver `-1024x768`, retina-varianter
// skriver `@2x` — alla tre är samma bild i en annan storlek, och alla tre
// följer samma form: en storleksstämpel sist i filnamnet.

// Storleksstämpeln sist i filnamnet, upprepningsbart (`_1500x1500_crop_center`
// är två stämplar i följd). `\d{2,5}` med minst två siffror med flit: en fil
// som heter `hero-2x` eller `look-3` ska INTE slås ihop med något annat.
export const SIZE_VARIANT_RE = /([_-])\d{2,5}x(\d{2,5})?(_crop_[a-z]+)?$|@\d{1,2}x$/;

/**
 * Nyckeln som avgör om två adresser är samma bild.
 *
 * Filändelsen ingår INTE: `.jpg` och `.webp` bredvid varandra är samma
 * fotografi i två format, och för en ruta där hon väljer motiv är det en bild.
 */
export function variantKey(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  let host = '';
  let path = raw;
  try {
    const u = new URL(raw);
    host = u.hostname.toLowerCase().replace(/^www\./, '');
    path = u.pathname;
  } catch {
    path = raw.split('?')[0].split('#')[0];
  }
  path = path.split('?')[0].split('#')[0].toLowerCase();
  const parts = path.split('/');
  let file = parts.pop() || '';
  const dir = parts.join('/');
  const dot = file.lastIndexOf('.');
  if (dot > 0) file = file.slice(0, dot);
  // Upprepa: `_1500x1500_crop_center` kan ligga i lager.
  let prev;
  do { prev = file; file = file.replace(SIZE_VARIANT_RE, ''); } while (file !== prev);
  return `${host}${dir}/${file}`;
}

/**
 * Behåll den FÖRSTA av varje unik bild. Listan kommer sorterad på renderad yta
 * (störst först) från `capture-site`, så den första är den mest framträdande
 * användningen av motivet — den vi vill visa henne.
 *
 * @param {Array<{src: string}>|Array<string>} images
 */
export function dedupeSiteImages(images) {
  const seen = new Set();
  const out = [];
  for (const img of images || []) {
    const src = typeof img === 'string' ? img : img?.src;
    const key = variantKey(src);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(img);
  }
  return out;
}
