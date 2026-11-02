import { readImageFile } from '../utils/resizeImage';
import { notice } from './notice';

// i18n is loaded only when there is something to say: the store reads
// navigator.language at import, and brandIngest (which imports this module)
// is unit-tested under Node 20 where navigator doesn't exist.
async function tr(key, ...params) {
  const [{ default: useI18nStore }, { translations }] = await Promise.all([
    import('../i18n/useI18n'), import('../i18n/translations'),
  ]);
  const lang = useI18nStore.getState().lang;
  let str = translations[lang]?.[key] ?? translations.en[key] ?? key;
  params.forEach((p, i) => { str = str.replace(`{${i}}`, p); });
  return str;
}

// Read several uploaded files for the image library, one at a time (a whole
// phone folder decoded in parallel would hold every full-size bitmap at once).
// onEach(done, total) reports progress. Files over the cap or unreadable are
// left out and named in one notice afterwards, never dropped silently.
// Resolves [{ file, dataUrl, width, height }] for the files that were read.
export async function readImageFiles(files, { onEach, maxSize } = {}) {
  const list = [...(files || [])];
  const ok = [];
  let tooLarge = 0;
  let unreadable = 0;
  for (let i = 0; i < list.length; i++) {
    const res = await readImageFile(list[i], maxSize);
    if (res.error === 'too-large') tooLarge++;
    else if (res.error) unreadable++;
    else ok.push({ file: list[i], ...res });
    onEach?.(i + 1, list.length);
  }
  await reportSkipped({ tooLarge, unreadable });
  return ok;
}

// One file, same rules. Resolves the data URL, or '' when it was refused.
export async function readOneImage(file, maxSize) {
  const [hit] = await readImageFiles([file], { maxSize });
  return hit?.dataUrl || '';
}

async function reportSkipped({ tooLarge, unreadable }) {
  const parts = [];
  if (tooLarge) parts.push(await tr('imageUploadTooLarge', tooLarge));
  if (unreadable) parts.push(await tr('imageUploadUnreadable', unreadable));
  if (parts.length) notice(parts.join(' '));
}
