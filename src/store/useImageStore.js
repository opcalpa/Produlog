import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS, getGuestWorkspaceId } from '../lib/workspaceKey';
import { read as idbRead, write as idbWrite } from '../lib/idbStorage';
import { IMAGE_ROLES, LEGACY_TYPE_TO_ROLE } from '../utils/imageAnalyzer';
import { matchImagesToSkus } from '../lib/autoLinkImages';

export { IMAGE_ROLES };

const SCHEMA_VERSION = 2;

// Single home for images auto-created from URLs pasted into the table, so
// linked images live in the same library as uploads (URL-as-citizen).
const AUTO_IMPORT_FOLDER = 'Auto-imported';

let customRoleCounter = Date.now();
function genCustomRoleId() {
  return `custom_${customRoleCounter++}`;
}

// ─── Schema helpers ─────────────────────────────────────────────────
// Canonical image.tags shape (v2):
//   { roles: string[], skus: string[], categories: string[], tags: string[], autoTagged: boolean }
// Canonical folder shape (v2):
//   { id, name, children, images, defaults: { roles[], skus[], categories[], tags[] } }

export function emptyTags() {
  return { roles: [], skus: [], categories: [], tags: [], autoTagged: false };
}

export function emptyDefaults() {
  return { roles: [], skus: [], categories: [], tags: [] };
}

// Primary-value accessors for single-value UI consumers
export function primaryRole(img) { return img?.tags?.roles?.[0] || null; }
export function primarySku(img) { return img?.tags?.skus?.[0] || null; }
export function primaryCategory(img) { return img?.tags?.categories?.[0] || null; }

// ─── Migration v1 → v2 ──────────────────────────────────────────────
// Legacy folder.types → drop (organization ≠ linking)
// image.tags.type → drop (legacy, mapped to imageRole before v2)
// image.tags.imageRole → roles[]
// image.tags.productSku → skus[]
// image.tags.productCategory → categories[]
// image.tags.productName → drop (derive from SKU)

function migrateImageTags(oldTags) {
  if (!oldTags) return emptyTags();

  // Already v2
  if (Array.isArray(oldTags.roles)) {
    return {
      roles: oldTags.roles || [],
      skus: oldTags.skus || [],
      categories: oldTags.categories || [],
      tags: oldTags.tags || [],
      autoTagged: !!oldTags.autoTagged,
    };
  }

  // v1 → v2
  let role = oldTags.imageRole;
  if (!role && oldTags.type && LEGACY_TYPE_TO_ROLE[oldTags.type]) {
    role = LEGACY_TYPE_TO_ROLE[oldTags.type];
  }

  return {
    roles: role ? [role] : [],
    skus: oldTags.productSku ? [String(oldTags.productSku)] : [],
    categories: oldTags.productCategory ? [String(oldTags.productCategory)] : [],
    tags: [],
    autoTagged: !!oldTags.autoTagged,
  };
}

function migrateFolder(folder) {
  const migratedImages = (folder.images || []).map((img) => ({
    ...img,
    tags: migrateImageTags(img.tags),
  }));

  // Preserve existing v2 defaults if present, else start empty
  const defaults = folder.defaults && Array.isArray(folder.defaults.roles)
    ? folder.defaults
    : {
        // Migrate defaultImageRole (v1) into defaults.roles (v2)
        roles: folder.defaultImageRole ? [folder.defaultImageRole] : [],
        skus: [],
        categories: [],
        tags: [],
      };

  return {
    id: folder.id,
    name: folder.name,
    defaults,
    children: (folder.children || []).map(migrateFolder),
    images: migratedImages,
  };
}

function migrateStoreState(state) {
  if (!state) return state;
  const needsMigration = state.schemaVersion !== SCHEMA_VERSION;
  return {
    schemaVersion: SCHEMA_VERSION,
    folders: needsMigration ? (state.folders || []).map(migrateFolder) : state.folders,
    customRoles: Array.isArray(state.customRoles) ? state.customRoles : [],
  };
}

// ─── Default folder tree ────────────────────────────────────────────
const defaultFolders = [
  {
    id: '_templates',
    name: 'Templates (example folders)',
    defaults: emptyDefaults(),
    children: [
      {
        id: 'produktbilder', name: 'Product Images',
        defaults: { roles: ['main'], skus: [], categories: [], tags: [] },
        children: [
          { id: 'webshop', name: 'Webshop', defaults: { roles: ['main'], skus: [], categories: [], tags: [] }, children: [], images: [] },
          { id: 'detaljbilder', name: 'Detail Shots', defaults: { roles: ['detail'], skus: [], categories: [], tags: [] }, children: [], images: [] },
        ],
        images: [],
      },
      {
        id: 'kategoribilder', name: 'Category Images',
        defaults: emptyDefaults(),
        children: [],
        images: [],
      },
      {
        id: 'katalogmaterial', name: 'Catalog Assets',
        defaults: emptyDefaults(),
        children: [
          { id: 'bakgrunder', name: 'Backgrounds', defaults: { roles: ['banner'], skus: [], categories: [], tags: [] }, children: [], images: [] },
          { id: 'logos', name: 'Logos & Brand', defaults: { roles: ['logo'], skus: [], categories: [], tags: [] }, children: [], images: [] },
        ],
        images: [],
      },
      { id: 'general', name: 'General', defaults: emptyDefaults(), children: [], images: [] },
    ],
    images: [],
  },
];

let nextId = Date.now();
function genId() {
  return String(nextId++);
}

// Synchronous boot path retained for the rare case where data was already
// migrated to IndexedDB AND the consumer can't await — defaults to null so
// the store seeds with built-in sampleFolders and hydrate() refines later.
function loadFromStorage() {
  return null;
}

function persist(get) {
  // A demo brand is seed-driven and ephemeral: never write to IndexedDB (it
  // would pollute a real user's cache and overwrite the next demo brand's seed
  // via hydrate). A guest's OWN brand is not a demo: it has its own ws-prefixed
  // key, and until 2026-11-01 its imported images vanished on reload while the
  // table survived (kort `lib-store-images-survive-reload`).
  if (get().guestMode && !getGuestWorkspaceId()) return;
  const { folders, customRoles, imageSelections } = get();
  const data = { schemaVersion: SCHEMA_VERSION, folders, customRoles, imageSelections };
  const key = wsKey(BASE_KEYS.images);
  // Fire-and-forget IndexedDB write — quota is large enough that base64
  // uploads don't tip over. Falls back silently on errors so a single bad
  // write never blocks the cloud sync below.
  idbWrite(key, data);
  saveStore(key, data);
}

// ─── Tree utilities ─────────────────────────────────────────────────
function countLiveImages(folders) {
  return (folders || []).reduce(
    (n, f) => n + (f.images || []).filter((im) => !im.deletedAt).length + countLiveImages(f.children),
    0,
  );
}

function updateFolderById(folders, id, updater) {
  return folders.map((f) => {
    if (f.id === id) return updater(f);
    if (f.children.length > 0) {
      return { ...f, children: updateFolderById(f.children, id, updater) };
    }
    return f;
  });
}

function findFolder(folders, id) {
  for (const f of folders) {
    if (f.id === id) return f;
    if (f.children.length > 0) {
      const found = findFolder(f.children, id);
      if (found) return found;
    }
  }
  return null;
}

function removeFolderById(folders, id) {
  return folders
    .filter((f) => f.id !== id)
    .map((f) => ({
      ...f,
      children: removeFolderById(f.children, id),
    }));
}

function removeImageFromAll(folders, imageId) {
  return folders.map((f) => ({
    ...f,
    images: f.images.filter((img) => img.id !== imageId),
    children: removeImageFromAll(f.children, imageId),
  }));
}

function updateImageInAll(folders, imageId, updater) {
  return folders.map((f) => ({
    ...f,
    images: f.images.map((img) => (img.id === imageId ? updater(img) : img)),
    children: updateImageInAll(f.children, imageId, updater),
  }));
}

// Soft-deleted (trashed) images are excluded by default so they vanish from
// every store getter (getAllImages/getImagesForProduct/…) the instant they
// are trashed. Components that walk the folder tree themselves go through
// liveImagesOf()/collectFolderImages() in lib/imageResolve, which filter the
// same way. Pass includeDeleted=true only for the Trash view.
function collectAllImages(folders, parentPath = '', includeDeleted = false) {
  let result = [];
  for (const f of folders) {
    const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
    for (const img of f.images) {
      if (!includeDeleted && img.deletedAt) continue;
      result.push({ ...img, folderPath: path, folderId: f.id });
    }
    if (f.children.length > 0) {
      result = result.concat(collectAllImages(f.children, path, includeDeleted));
    }
  }
  return result;
}

function getFolderPath(folders, folderId, path = '') {
  for (const f of folders) {
    const currentPath = path ? `${path}/${f.name}` : f.name;
    if (f.id === folderId) return currentPath;
    if (f.children.length > 0) {
      const found = getFolderPath(f.children, folderId, currentPath);
      if (found) return found;
    }
  }
  return null;
}

// Merge arrays: union unique, preserving first-seen order
function unionArray(a, b) {
  const seen = new Set();
  const out = [];
  for (const x of [...(a || []), ...(b || [])]) {
    if (x == null || x === '') continue;
    const key = String(x);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

const stored = loadFromStorage();

const useImageStore = create((set, get) => ({
  schemaVersion: SCHEMA_VERSION,
  folders: stored?.folders ?? defaultFolders,
  customRoles: stored?.customRoles ?? [],
  // Per-(kind,value,role) hero selection: which library image wins when several
  // match the same SKU/category + role. Key = `${kind}|${value}|${role}` (see
  // lib/imageResolve.js selKey). Read by the table cell AND the catalog lookup,
  // so the table cell is the single curation surface the catalog obeys.
  imageSelections: stored?.imageSelections ?? {},
  // LRU of recently-used Catalog-Assets image IDs (max 12). Session-scoped
  // for now: not persisted to IDB/cloud — the next session starts with an
  // empty Recent list. Persisting per-workspace is a small future add.
  recentAssetIds: [],
  hydrated: false,
  // Set by useWorkspaceStore.enterGuestMode. While true, the store is purely
  // seed-driven: hydrate() never applies IDB and persist() never writes it.
  guestMode: false,

  // Bump an asset ID to the front of recentAssetIds; cap the list at 12 so
  // the Recent section stays scannable. Called by CatalogAssetsPanel when
  // an asset is placed on a page or set as background.
  touchRecentAsset(id) {
    if (!id) return;
    const prev = get().recentAssetIds.filter((x) => x !== id);
    set({ recentAssetIds: [id, ...prev].slice(0, 12) });
  },

  // Pull persisted state from IndexedDB (or migrate from localStorage on first
  // call). Async; call once at app boot. Safe to call repeatedly — the IDB
  // read is cheap and the migration is idempotent.
  async hydrate() {
    if (get().hydrated || get().guestMode) return;
    const key = wsKey(BASE_KEYS.images);
    const raw = await idbRead(key);
    // Re-check after the async read: guest mode (enterGuestMode) may have
    // seeded brand folders during the await. Without this, a late-resolving
    // hydrate overwrites the demo seed with stale IDB data — e.g. switching
    // demo brands showed the previous brand's images / letter-circles.
    if (get().hydrated || get().guestMode) return;
    if (raw?.folders) {
      const migrated = migrateStoreState(raw);
      set({
        folders: migrated.folders || get().folders,
        customRoles: migrated.customRoles ?? get().customRoles,
        imageSelections: raw.imageSelections ?? get().imageSelections,
      });
    }
    set({ hydrated: true });
  },

  // Instantiate a demo seed's image library into a MEMBER's own workspace
  // ("start from an example"). Unlike the guest seed path, this is NOT guest
  // mode: guestMode stays false so persist() writes the folders to IDB + cloud.
  // hydrated:true stops a later hydrate() from overwriting them with the
  // (empty) IDB cache before this write lands.
  loadSeedFolders(folders) {
    if (!folders) return;
    set({ folders, guestMode: false, hydrated: true });
    persist(get);
  },

  // A guest's library comes with them when they sign up (kort
  // `lib-claim-carries-library`). Called by claimGuestWorkspace with the
  // guest's persisted IDB snapshot. Trashed images stay behind: the trash is
  // the guest's own undo, not something a new account should start with.
  // An account library that already holds images keeps them and gets the
  // guest's folders appended; an empty one (the template folders) is replaced.
  // Returns how many images actually moved, for the receipt.
  adoptLibrary(snapshot) {
    const migrated = migrateStoreState(snapshot);
    const dropTrash = (f) => ({
      ...f,
      images: (f.images || []).filter((im) => !im.deletedAt),
      children: (f.children || []).map(dropTrash),
    });
    const guestFolders = (migrated?.folders || []).map(dropTrash);
    const moved = countLiveImages(guestFolders);
    if (moved === 0) return 0;
    const { folders, customRoles, imageSelections } = get();
    const keep = countLiveImages(folders) > 0;
    const known = new Set(customRoles.map((r) => r.id));
    set({
      folders: keep ? [...folders, ...guestFolders] : guestFolders,
      customRoles: [...customRoles, ...(migrated.customRoles || []).filter((r) => !known.has(r.id))],
      imageSelections: { ...(snapshot?.imageSelections || {}), ...imageSelections },
      guestMode: false,
      hydrated: true,
    });
    persist(get);
    return moved;
  },

  // "Huvudbild" för en produkt, valt i Bilder › Produkter (kort
  // `lib-products-view-add`). Mätt 2026-11-03: katalogen läser produktbilden
  // ur rollen `main` (useImageLookup, getProductImage(sku, 'main')) och följer
  // bara ett val BLAND bilder med den rollen. Ett val som bara skrev
  // imageSelections hade ändrat Bilder men inte katalogen. Därför flyttar valet
  // rollen: den valda bilden får `main`, produktens förra huvudbilder blir
  // `detail` (behåller sina andra roller), och valet skrivs för både '' och
  // 'main' så tabellcellen, Bilder och katalogen säger samma sak. En persist.
  setProductMainImage(sku, imageId) {
    const key = String(sku || '').trim();
    if (!key || !imageId) return;
    let folders = get().folders;
    for (const img of collectAllImages(folders)) {
      if (!(img.tags?.skus || []).map(String).includes(key)) continue;
      const roles = img.tags?.roles || [];
      if (img.id === imageId) {
        if (roles.includes('main')) continue;
        folders = updateImageInAll(folders, img.id, (im) => ({ ...im, tags: { ...im.tags, roles: ['main', ...roles] } }));
      } else if (roles.includes('main')) {
        const rest = roles.filter((r) => r !== 'main');
        folders = updateImageInAll(folders, img.id, (im) => ({ ...im, tags: { ...im.tags, roles: rest.length ? rest : ['detail'] } }));
      }
    }
    const imageSelections = { ...get().imageSelections, [`sku|${key}|`]: imageId, [`sku|${key}|main`]: imageId };
    set({ folders, imageSelections });
    persist(get);
  },

  // Pin a specific library image as the hero for a (kind,value,role) cell.
  // Passing imageId = null clears the pin (falls back to most-recent default).
  setImageSelection(kind, value, role, imageId) {
    const key = `${kind}|${value}|${role || ''}`;
    const next = { ...get().imageSelections };
    if (imageId) next[key] = imageId;
    else delete next[key];
    set({ imageSelections: next });
    persist(get);
  },

  // ─── Custom roles ─────────────────────────────────────────────────
  addCustomRole({ label, color, description }) {
    const trimmed = (label || '').trim();
    if (!trimmed) return null;
    const existing = get().customRoles.find((r) => r.label.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing.id;
    const id = genCustomRoleId();
    const role = { id, label: trimmed, color: color || 'bg-slate-100 text-slate-700', description: description || '' };
    set({ customRoles: [...get().customRoles, role] });
    persist(get);
    return id;
  },

  updateCustomRole(id, patch) {
    set({
      customRoles: get().customRoles.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
    persist(get);
  },

  removeCustomRole(id) {
    // Cascade: strip the role from every image AND folder defaults
    const folders = get().folders;
    function strip(f) {
      const defaults = f.defaults || emptyDefaults();
      return {
        ...f,
        defaults: {
          ...defaults,
          roles: (defaults.roles || []).filter((r) => r !== id),
        },
        images: f.images.map((img) => {
          const roles = img.tags?.roles || [];
          if (!roles.includes(id)) return img;
          return { ...img, tags: { ...img.tags, roles: roles.filter((r) => r !== id) } };
        }),
        children: f.children.map(strip),
      };
    }
    set({
      customRoles: get().customRoles.filter((r) => r.id !== id),
      folders: folders.map(strip),
    });
    persist(get);
  },

  countRoleUsage(roleKey) {
    let count = 0;
    function walk(f) {
      for (const img of f.images) {
        if ((img.tags?.roles || []).includes(roleKey)) count += 1;
      }
      for (const c of f.children) walk(c);
    }
    for (const f of get().folders) walk(f);
    return count;
  },

  addFolder(parentId, name, options = {}) {
    const newFolder = {
      id: genId(),
      name,
      defaults: emptyDefaults(),
      children: [],
      images: [],
      ...(options.types && options.types.length ? { types: options.types } : {}),
    };
    if (!parentId) {
      set({ folders: [...get().folders, newFolder] });
    } else {
      set({
        folders: updateFolderById(get().folders, parentId, (f) => ({
          ...f,
          children: [...f.children, newFolder],
        })),
      });
    }
    persist(get);
    return newFolder.id;
  },

  // Set or merge folder.types — the linking field that CatalogAssetsPanel /
  // ColumnFilter use to surface a folder in their respective UIs. Used by
  // ensureFolder() to backfill the type onto an existing folder that pre-
  // dates the canonical type tagging.
  setFolderTypes(folderId, types) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        types: Array.isArray(types) ? [...types] : [],
      })),
    });
    persist(get);
  },

  renameFolder(folderId, name) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({ ...f, name })),
    });
    persist(get);
  },

  // Update folder defaults (roles/skus/categories/tags). Partial merge.
  updateFolderDefaults(folderId, partial) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        defaults: { ...emptyDefaults(), ...f.defaults, ...partial },
      })),
    });
    persist(get);
  },

  removeFolder(folderId) {
    set({ folders: removeFolderById(get().folders, folderId) });
    persist(get);
  },

  // imageData: { name, src, tags?: v2 tags }
  addImage(folderId, imageData) {
    const folder = findFolder(get().folders, folderId);
    const defaults = folder?.defaults || emptyDefaults();
    const incomingTags = imageData.tags || {};
    const image = {
      id: genId(),
      createdAt: Date.now(),
      ...imageData,
      tags: {
        ...emptyTags(),
        // Inherit folder defaults on empty fields
        roles: incomingTags.roles?.length ? incomingTags.roles : [...defaults.roles],
        skus: incomingTags.skus?.length ? incomingTags.skus : [...defaults.skus],
        categories: incomingTags.categories?.length ? incomingTags.categories : [...defaults.categories],
        tags: incomingTags.tags?.length ? incomingTags.tags : [...defaults.tags],
        autoTagged: !!incomingTags.autoTagged,
      },
    };
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        images: [...f.images, image],
      })),
    });
    persist(get);
    return image.id; // anroparen kan göra den nya bilden till huvudbild (kort tbl-image-swap-from-the-cell)
  },

  addImages(folderId, imagesData) {
    const folder = findFolder(get().folders, folderId);
    const defaults = folder?.defaults || emptyDefaults();
    const images = imagesData.map((data) => {
      const incomingTags = data.tags || {};
      return {
        id: genId(),
        createdAt: Date.now(),
        ...data,
        tags: {
          ...emptyTags(),
          roles: incomingTags.roles?.length ? incomingTags.roles : [...defaults.roles],
          skus: incomingTags.skus?.length ? incomingTags.skus : [...defaults.skus],
          categories: incomingTags.categories?.length ? incomingTags.categories : [...defaults.categories],
          tags: incomingTags.tags?.length ? incomingTags.tags : [...defaults.tags],
          autoTagged: !!incomingTags.autoTagged,
        },
      };
    });
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        images: [...f.images, ...images],
      })),
    });
    persist(get);
  },

  // Turn a URL into a first-class library image ("URL images as citizens").
  // Dedupes on src so importing the same URL twice reuses the entry, drops it
  // into one "Auto-imported" folder, and defaults role 'main' + the row's SKU.
  // Returns the image (existing or new), or null for a non-URL input.
  addLinkedImage(url, tagSeed = {}) {
    const src = typeof url === 'string' ? url.trim() : '';
    if (!/^https?:\/\//i.test(src)) return null;

    // Reuse an existing (non-trashed) library image with the same src.
    const existing = collectAllImages(get().folders).find((img) => img.src === src);
    if (existing) return existing;

    let folder = get().folders.find((f) => f.name === AUTO_IMPORT_FOLDER);
    let folderId = folder?.id;
    if (!folderId) folderId = get().addFolder(null, AUTO_IMPORT_FOLDER, { types: ['product'] });

    let name = tagSeed.name;
    if (!name) {
      try { name = decodeURIComponent(src.split('/').pop().split('?')[0]) || 'Linked image'; }
      catch { name = 'Linked image'; }
    }

    get().addImage(folderId, {
      name,
      src,
      linked: true,
      tags: {
        roles: tagSeed.roles?.length ? tagSeed.roles : ['main'],
        skus: (tagSeed.skus || []).filter(Boolean).map(String),
        categories: (tagSeed.categories || []).filter(Boolean).map(String),
      },
    });

    const folderNow = findFolder(get().folders, folderId);
    return folderNow?.images?.[folderNow.images.length - 1] || null;
  },

  // Sajtens egna kampanjbilder in i biblioteket — kortet `mood-image-chooser`.
  //
  // PLATSEN ÄR MÄTT, inte vald på känsla: CatalogAssetsPanel samlar mappar vars
  // `types` innehåller `'catalog'` och plockar sedan bilderna ur HELA trädet
  // under dem, medan chip-filtret läser kategorin ur `tags.tags`. Därför en
  // UNDERMAPP till "Catalog Assets" med kategorin `mood`:
  //  · mappnamnet svarar på "var kom den här bilden ifrån?" utan att någon
  //    behöver fråga (Auto-imported hade blandat dem med produktbilderna);
  //  · de syns direkt i katalogens bildpanel under Mood, OCH i
  //    LibraryPickerModal som tar alla mappar — alltså valbara på omslag,
  //    kapitelbild och miljöbildszon via den BEFINTLIGA vägen, ingen ny
  //    renderare och ingen ny datamodell (skyddsräcke 1).
  // Rollen är `lifestyle`, den kanoniska (imageAnalyzer mappar 'mood' dit).
  //
  // Bilder som redan ligger i biblioteket (samma `src`) hoppas över, så ett
  // andra klick på samma bild aldrig ger en dubblett. `linked: true` — det är
  // handlarens egen adress, inte en kopia vi lagrar (samma val som
  // addLinkedImage gör, och skälet localStorage-kvoten finns).
  //
  // @returns {number} antal NYA biblioteksposter
  importSiteImages(images, opts = {}) {
    const list = (images || []).filter((img) => /^https?:\/\//i.test(String(img?.src || '')));
    if (!list.length) return 0;
    const PARENT = 'Catalog Assets';
    const parent = get().folders.find((f) => (f.name || '').trim().toLowerCase() === PARENT.toLowerCase());
    let parentId = parent?.id;
    if (!parentId) parentId = get().addFolder(null, PARENT, { types: ['catalog'] });
    else if (!(parent.types || []).includes('catalog')) get().setFolderTypes(parentId, [...(parent.types || []), 'catalog']);

    const name = String(opts.folderName || '').trim() || 'From your site';
    const parentNow = findFolder(get().folders, parentId);
    let folderId = (parentNow?.children || []).find((f) => (f.name || '').trim().toLowerCase() === name.toLowerCase())?.id;
    if (!folderId) folderId = get().addFolder(parentId, name);

    const known = new Set(collectAllImages(get().folders, '', true).map((i) => i.src));
    const fresh = [];
    for (const img of list) {
      if (known.has(img.src)) continue;
      known.add(img.src);
      let base = 'Site image';
      try { base = decodeURIComponent(img.src.split('/').pop().split('?')[0]) || base; } catch { /* namnet är kosmetik */ }
      fresh.push({
        name: String(img.alt || '').trim() || base,
        src: img.src,
        linked: true,
        tags: { roles: ['lifestyle'], tags: ['mood'], skus: [], categories: [] },
      });
    }
    if (!fresh.length) return 0;
    get().addImages(folderId, fresh);
    return fresh.length;
  },

  // Bulk-migrate an existing column of URLs into the library in one pass.
  // `entries` is [{ url, sku }]. Dedupe is handled by addLinkedImage. Returns
  // the count of NEW library entries created.
  importUrlsToLibrary(entries) {
    let created = 0;
    for (const e of entries || []) {
      const before = collectAllImages(get().folders).length;
      get().addLinkedImage(e.url, { skus: e.sku ? [e.sku] : [], roles: ['main'] });
      if (collectAllImages(get().folders).length > before) created += 1;
    }
    return created;
  },

  // Deterministic image→SKU linking (0 credits). Tags each untagged library
  // image whose filename contains a product SKU. Returns { linked, unmatched }
  // so the caller can route the leftovers to a "needs your eye" review.
  autoLinkImagesBySku(skus) {
    const images = collectAllImages(get().folders);
    const { matches, unmatched } = matchImagesToSkus(images, skus);
    if (matches.length) {
      let folders = get().folders;
      for (const m of matches) {
        folders = updateImageInAll(folders, m.imageId, (img) => ({
          ...img,
          tags: { ...img.tags, skus: [...(img.tags?.skus || []), m.sku] },
        }));
      }
      set({ folders });
      persist(get);
    }
    return { linked: matches.length, unmatched: unmatched.length };
  },

  // PERMANENT delete (hard remove). Used by the Trash view's "delete forever".
  // For normal deletes call softDeleteImage so the user can recover.
  removeImage(imageId) {
    set({ folders: removeImageFromAll(get().folders, imageId) });
    persist(get);
  },

  // Soft delete → Trash. Sets deletedAt; collectAllImages filters it out of
  // every catalog getter, so it leaves the canvas immediately yet stays
  // recoverable via restoreImage / the Trash view.
  softDeleteImage(imageId) {
    set({ folders: updateImageInAll(get().folders, imageId, (img) => ({ ...img, deletedAt: Date.now() })) });
    persist(get);
  },

  restoreImage(imageId) {
    set({ folders: updateImageInAll(get().folders, imageId, (img) => ({ ...img, deletedAt: null })) });
    persist(get);
  },

  renameImage(folderId, imageId, name) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        images: f.images.map((img) =>
          img.id === imageId ? { ...img, name } : img
        ),
      })),
    });
    persist(get);
  },

  // Partial tag update. partial = { roles?, skus?, categories?, tags? } arrays replace entirely.
  updateImageTags(imageId, partial) {
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => ({
        ...img,
        tags: {
          ...emptyTags(),
          ...img.tags,
          ...partial,
          autoTagged: false,
        },
      })),
    });
    persist(get);
  },

  // Atomic bulk variant. Walks the folder tree once and updates every image
  // whose id is in `imageIds`. Returns the number of images actually matched,
  // so the caller can surface "x of y applied" feedback. A single set() +
  // single persist() avoids race conditions from looping over a per-image
  // mutator that re-reads state on each call.
  bulkUpdateImageTags(imageIds, partial) {
    const idSet = new Set(imageIds);
    if (idSet.size === 0) return 0;
    let matched = 0;
    function walk(list) {
      return list.map((f) => ({
        ...f,
        images: f.images.map((img) => {
          if (!idSet.has(img.id)) return img;
          matched += 1;
          return {
            ...img,
            tags: {
              ...emptyTags(),
              ...img.tags,
              ...partial,
              autoTagged: false,
            },
          };
        }),
        children: walk(f.children),
      }));
    }
    set({ folders: walk(get().folders) });
    persist(get);
    return matched;
  },

  // Append a SKU/category to an existing image's tags without replacing the array.
  // Used when picking a library image for a product cell — the lookup needs the
  // SKU to be among the image's tagged SKUs so subsequent renders match.
  tagImageWithSku(imageId, sku) {
    if (!sku) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => {
        const t = img.tags || emptyTags();
        const skus = t.skus || [];
        if (skus.includes(sku)) return img;
        return { ...img, tags: { ...emptyTags(), ...t, skus: [...skus, sku] } };
      }),
    });
    persist(get);
  },

  tagImageWithCategory(imageId, category) {
    if (!category) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => {
        const t = img.tags || emptyTags();
        const cats = t.categories || [];
        if (cats.includes(category)) return img;
        return { ...img, tags: { ...emptyTags(), ...t, categories: [...cats, category] } };
      }),
    });
    persist(get);
  },

  // Bulk apply folder defaults to all contained images.
  // mode: 'fill' (only empty fields) | 'overwrite' (replace matching fields)
  applyFolderDefaults(folderId, mode = 'fill') {
    const folders = get().folders;
    const folder = findFolder(folders, folderId);
    if (!folder) return 0;
    const defaults = folder.defaults || emptyDefaults();
    let count = 0;

    function apply(f) {
      return {
        ...f,
        images: f.images.map((img) => {
          count += 1;
          const t = img.tags || emptyTags();
          if (mode === 'overwrite') {
            return {
              ...img,
              tags: {
                ...t,
                roles: defaults.roles.length ? [...defaults.roles] : t.roles,
                skus: defaults.skus.length ? [...defaults.skus] : t.skus,
                categories: defaults.categories.length ? [...defaults.categories] : t.categories,
                tags: defaults.tags.length ? [...defaults.tags] : t.tags,
              },
            };
          }
          // fill mode: merge union
          return {
            ...img,
            tags: {
              ...t,
              roles: t.roles.length ? t.roles : [...defaults.roles],
              skus: unionArray(t.skus, defaults.skus),
              categories: unionArray(t.categories, defaults.categories),
              tags: unionArray(t.tags, defaults.tags),
            },
          };
        }),
        children: f.children.map(apply),
      };
    }

    set({
      folders: updateFolderById(folders, folderId, apply),
    });
    persist(get);
    return count;
  },

  moveImage(fromFolderId, toFolderId, imageId) {
    const fromFolder = findFolder(get().folders, fromFolderId);
    if (!fromFolder) return;
    const image = fromFolder.images.find((img) => img.id === imageId);
    if (!image) return;
    let next = updateFolderById(get().folders, fromFolderId, (f) => ({
      ...f,
      images: f.images.filter((img) => img.id !== imageId),
    }));
    next = updateFolderById(next, toFolderId, (f) => ({
      ...f,
      images: [...f.images, image],
    }));
    set({ folders: next });
    persist(get);
  },

  // Stamps a free-text description on the image top-level (not in tags).
  // Used by the AI flow so the analyzed caption — "an amber-glass bottle
  // labeled meraki, beige backdrop" — can be indexed by global search and
  // surface as a description in the detail view.
  updateImageDescription(imageId, description) {
    if (!imageId) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => ({
        ...img,
        description: description || '',
      })),
    });
    persist(get);
  },

  // Swap the image src for a background-removed (transparent PNG) version.
  // Keeps originalSrc on first apply so the cutout can be reverted. The
  // `cutout` flag is what useImageLookup uses to engage transparent
  // template treatment — plain photos never get contain/drop-shadow.
  applyCutout(imageId, cutoutSrc) {
    if (!imageId || !cutoutSrc) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => ({
        ...img,
        originalSrc: img.originalSrc || img.src,
        src: cutoutSrc,
        cutout: true,
      })),
    });
    persist(get);
  },

  revertCutout(imageId) {
    if (!imageId) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => {
        if (!img.originalSrc) return img;
        const { originalSrc, ...rest } = img;
        return { ...rest, src: originalSrc, cutout: false };
      }),
    });
    persist(get);
  },

  // AI Image Studio (Tier 1). Swap src for a studio-enhanced version, keeping
  // the pre-enhance state (src + cutout flag) so it can be reverted exactly.
  // Mirrors applyCutout/revertCutout; the enhanced result is a flat composited
  // photo, so cutout is cleared (no transparent-template treatment). Additive:
  // the original is never destroyed.
  applyEnhancement(imageId, enhancedSrc, meta) {
    if (!imageId || !enhancedSrc) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => ({
        ...img,
        preEnhance: img.preEnhance || { src: img.src, cutout: !!img.cutout },
        src: enhancedSrc,
        cutout: false,
        enhanced: true,
        enhancement: meta || { type: 'studio-backdrop' },
      })),
    });
    persist(get);
  },

  revertEnhancement(imageId) {
    if (!imageId) return;
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => {
        if (!img.preEnhance) return img;
        const { preEnhance, enhancement: _enhancement, enhanced: _enhanced, ...rest } = img;
        return { ...rest, src: preEnhance.src, cutout: !!preEnhance.cutout };
      }),
    });
    persist(get);
  },

  // Atomic batch — apply many enhancements in one set()+persist so a
  // "x of y done" summary is honest and no race exists between sets. `entries`
  // = [{ id, src, meta }] (src already computed by the caller per image).
  bulkApplyEnhancement(entries) {
    const map = new Map((entries || []).filter((e) => e && e.id && e.src).map((e) => [e.id, e]));
    if (map.size === 0) return 0;
    let matched = 0;
    let folders = get().folders;
    for (const [id, e] of map) {
      folders = updateImageInAll(folders, id, (img) => {
        matched += 1;
        return {
          ...img,
          preEnhance: img.preEnhance || { src: img.src, cutout: !!img.cutout },
          src: e.src,
          cutout: false,
          enhanced: true,
          enhancement: e.meta || { type: 'studio-backdrop' },
        };
      });
    }
    set({ folders });
    persist(get);
    return matched;
  },

  // Atomic bulk variants — single set() + persist so feedback can show
  // "x of y" honestly and no race exists between consecutive zustand sets.
  bulkRemoveImages(imageIds) {
    const idSet = new Set(imageIds);
    if (idSet.size === 0) return 0;
    let matched = 0;
    function walk(list) {
      return list.map((f) => ({
        ...f,
        images: f.images.filter((img) => {
          if (idSet.has(img.id)) { matched += 1; return false; }
          return true;
        }),
        children: walk(f.children),
      }));
    }
    set({ folders: walk(get().folders) });
    persist(get);
    return matched;
  },

  bulkSoftDeleteImages(imageIds) {
    const idSet = new Set(imageIds);
    if (idSet.size === 0) return 0;
    let matched = 0;
    function walk(list) {
      return list.map((f) => ({
        ...f,
        images: f.images.map((img) => {
          if (!idSet.has(img.id) || img.deletedAt) return img;
          matched += 1;
          return { ...img, deletedAt: Date.now() };
        }),
        children: walk(f.children),
      }));
    }
    set({ folders: walk(get().folders) });
    persist(get);
    return matched;
  },

  bulkRestoreImages(imageIds) {
    const idSet = new Set(imageIds);
    if (idSet.size === 0) return 0;
    let matched = 0;
    function walk(list) {
      return list.map((f) => ({
        ...f,
        images: f.images.map((img) => {
          if (!idSet.has(img.id) || !img.deletedAt) return img;
          matched += 1;
          return { ...img, deletedAt: null };
        }),
        children: walk(f.children),
      }));
    }
    set({ folders: walk(get().folders) });
    persist(get);
    return matched;
  },

  // All trashed images across every folder, newest-deleted first. The Trash
  // view is global (folder-agnostic), like a desktop trash can.
  getTrashedImages() {
    return collectAllImages(get().folders, '', true)
      .filter((img) => img.deletedAt)
      .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  },

  bulkMoveImages(imageIds, toFolderId) {
    const idSet = new Set(imageIds);
    if (idSet.size === 0 || !toFolderId) return 0;
    const collected = [];
    function pluck(list) {
      return list.map((f) => ({
        ...f,
        images: f.images.filter((img) => {
          if (idSet.has(img.id)) { collected.push(img); return false; }
          return true;
        }),
        children: pluck(f.children),
      }));
    }
    let next = pluck(get().folders);
    next = updateFolderById(next, toFolderId, (f) => ({
      ...f,
      images: [...f.images, ...collected],
    }));
    set({ folders: next });
    persist(get);
    return collected.length;
  },

  getFolder(folderId) {
    return findFolder(get().folders, folderId);
  },

  getFolderPath(folderId) {
    return getFolderPath(get().folders, folderId);
  },

  getAllImages() {
    return collectAllImages(get().folders);
  },

  // Get images linked to a specific product SKU (multi-SKU aware)
  getImagesForProduct(sku) {
    if (!sku) return [];
    return collectAllImages(get().folders).filter((img) => img.tags?.skus?.includes(sku));
  },

  // Get images linked to a specific category
  getImagesForCategory(category) {
    if (!category) return [];
    return collectAllImages(get().folders).filter((img) => img.tags?.categories?.includes(category));
  },

  // Get images filtered by role
  getImagesByRole(role) {
    if (!role) return [];
    return collectAllImages(get().folders).filter((img) => img.tags?.roles?.includes(role));
  },

  setFolders(folders) {
    // Incoming folders may be legacy shape; normalize.
    set({ folders: (folders || []).map(migrateFolder) });
    persist(get);
  },
}));

export default useImageStore;
