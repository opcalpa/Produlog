// Lägga bilder på produkter från Bilder › Produkter (kort
// `lib-products-view-add`, specen specs/bibliotek-produkt-forst-2026-11-03.md §2).
// Två vägar: släpp på en produktrad (produkten är känd) eller på ytan (filnamnet
// avgör). Ingen AI-dialog: produkten är redan känd, eller avgörs av filnamnet.
// Allt skrivs med EN addImages per mapp, alltså en persist per släpp.
import useImageStore from '../store/useImageStore';
import usePlgStore from '../store/usePlgStore';
import { liveImagesOf } from './imageResolve';
import { ensureFolder } from './imageFolders';
import { matchImagesToSkus } from './autoLinkImages';
import { readImageFiles } from './imageUpload';
import { analyzeImage } from '../utils/imageAnalyzer';
import { trackActivation, ACTIVATION } from './activation';

const UPLOADS = 'Uploads';

function productImages(folders, sku) {
  return liveImagesOf(folders).filter((im) => (im.tags?.skus || []).map(String).includes(String(sku)));
}

// Produktens bilder bor där dess befintliga bilder bor; en produkt utan bild
// får "Uploads", samma mapp som bibliotekets egna uppladdningar.
function folderFor(folders, sku) {
  const existing = productImages(folders, sku)[0];
  if (existing?._folderId) return existing._folderId;
  const st = useImageStore.getState();
  return ensureFolder(st.folders, st.addFolder, UPLOADS);
}

// Första bilden på en produkt utan bild blir huvudbild. Annars rollen som
// filnamnet säger, men aldrig en andra huvudbild: den byts med ett klick.
export function roleForNewImage(fileName, productHasImage, isFirstOfDrop) {
  if (!productHasImage && isFirstOfDrop) return 'main';
  const detected = analyzeImage(fileName || '', '', null).roles?.[0];
  if (!detected || detected === 'main') return 'detail';
  return detected;
}

export function noteImageAdded(props = {}) {
  const plg = usePlgStore.getState();
  if (plg.milestones?.firstImageAddedAt) return;
  plg.markMilestone('firstImageAddedAt');
  trackActivation(ACTIVATION.IMAGE_ADDED, props);
}

/** Släppt eller vald på en produktrad. Returnerar antalet bilder som lades till. */
export async function addFilesToProduct(files, sku) {
  const read = await readImageFiles(files);
  if (!read.length) return 0;
  const st = useImageStore.getState();
  const had = productImages(st.folders, sku).length > 0;
  const folderId = folderFor(st.folders, sku);
  if (!folderId) return 0;
  useImageStore.getState().addImages(folderId, read.map(({ file, dataUrl }, i) => ({
    name: file.name,
    src: dataUrl,
    tags: { skus: [String(sku)], roles: [roleForNewImage(file.name, had, i === 0)] },
  })));
  noteImageAdded({ via: 'row', count: read.length });
  return read.length;
}

/** En bildadress inklistrad på en produktrad. */
export function addUrlToProduct(url, sku) {
  const st = useImageStore.getState();
  const had = productImages(st.folders, sku).length > 0;
  const img = st.addLinkedImage(url, { skus: [String(sku)], roles: [had ? 'detail' : 'main'] });
  if (img) noteImageAdded({ via: 'url' });
  return img;
}

/** En bild ur biblioteket kopplad till produkten (bilden flyttas inte). */
export function attachLibraryImageToProduct(image, sku) {
  const st = useImageStore.getState();
  const had = productImages(st.folders, sku).length > 0;
  const skus = [...new Set([...(image.tags?.skus || []).map(String), String(sku)])];
  const roles = image.tags?.roles?.length ? image.tags.roles : [had ? 'detail' : 'main'];
  st.updateImageTags(image.id, { skus, roles });
}

/**
 * Släppt på ytan: filnamnet avgör produkten (samma matchning som
 * auto-länkningen). Bara de nya filerna matchas — redan befintliga bilder utan
 * SKU (varumärkets miljöbilder) rörs inte.
 * @returns {{ added:number, products:number, unmatched:number }}
 */
export async function addFilesByFileName(files, skus) {
  const read = await readImageFiles(files);
  if (!read.length) return { added: 0, products: 0, unmatched: 0 };
  const { matches } = matchImagesToSkus(read.map(({ file }, i) => ({ id: String(i), name: file.name })), skus);
  const skuOf = new Map(matches.map((m) => [m.imageId, m.sku]));

  const st = useImageStore.getState();
  const byFolder = new Map();
  const firstSeen = new Set();
  read.forEach(({ file, dataUrl }, i) => {
    const sku = skuOf.get(String(i));
    let role;
    if (sku) {
      const had = productImages(st.folders, sku).length > 0;
      role = roleForNewImage(file.name, had, !firstSeen.has(sku));
      firstSeen.add(sku);
    } else {
      role = analyzeImage(file.name, '', null).roles?.[0];
    }
    const folderId = sku ? folderFor(useImageStore.getState().folders, sku) : ensureFolder(useImageStore.getState().folders, useImageStore.getState().addFolder, UPLOADS);
    if (!byFolder.has(folderId)) byFolder.set(folderId, []);
    byFolder.get(folderId).push({ name: file.name, src: dataUrl, tags: { skus: sku ? [String(sku)] : [], roles: role ? [role] : [] } });
  });
  for (const [folderId, data] of byFolder) if (folderId) useImageStore.getState().addImages(folderId, data);
  noteImageAdded({ via: 'surface', count: read.length });
  return { added: read.length, products: firstSeen.size, unmatched: read.length - skuOf.size };
}
