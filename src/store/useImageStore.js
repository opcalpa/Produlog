import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { IMAGE_ROLES, LEGACY_TYPE_TO_ROLE } from '../utils/imageAnalyzer';

export { IMAGE_ROLES };

const STORAGE_KEY = 'produlog-images';

// 4 core image purposes — determines where images appear in the app
export const FOLDER_TYPES = {
  product: { label: 'Product Images', color: 'bg-blue-100 text-blue-700', description: 'Matched to products via SKU or name. Shown in product table columns and catalog.' },
  category: { label: 'Category Images', color: 'bg-amber-100 text-amber-700', description: 'Matched to categories. Shown in category table and catalog group headers.' },
  catalog: { label: 'Catalog Assets', color: 'bg-pink-100 text-pink-700', description: 'Backgrounds, banners, logos and decorative elements for the catalog.' },
  general: { label: 'General', color: 'bg-gray-100 text-gray-600', description: 'Uncategorized images. Not automatically linked to tables or catalog.' },
};

// Legacy type mapping — maps old types to new 4-type system
const LEGACY_TYPE_MAP = {
  lifestyle: 'general',
  campaign: 'general',
  brand: 'catalog',
  inspiration: 'general',
};

const defaultFolders = [
  {
    id: '_templates',
    name: 'Templates (example folders)',
    types: [],
    children: [
      {
        id: 'produktbilder', name: 'Product Images', types: ['product'],
        children: [
          { id: 'webshop', name: 'Webshop', types: ['product'], children: [], images: [] },
          { id: 'detaljbilder', name: 'Detail Shots', types: ['product'], children: [], images: [] },
        ],
        images: [],
      },
      {
        id: 'kategoribilder', name: 'Category Images', types: ['category'],
        children: [],
        images: [],
      },
      {
        id: 'katalogmaterial', name: 'Catalog Assets', types: ['catalog'],
        children: [
          { id: 'bakgrunder', name: 'Backgrounds', types: ['catalog'], children: [], images: [] },
          { id: 'logos', name: 'Logos & Brand', types: ['catalog'], children: [], images: [] },
        ],
        images: [],
      },
      { id: 'general', name: 'General', types: ['general'], children: [], images: [] },
    ],
    images: [],
  },
];

let nextId = Date.now();
function genId() {
  return String(nextId++);
}

// Normalize legacy types in folder tree and migrate imageRole
function normalizeFolderTypes(folders) {
  return folders.map((f) => ({
    ...f,
    types: (f.types || []).map((t) => LEGACY_TYPE_MAP[t] || t).filter((t) => FOLDER_TYPES[t]),
    images: (f.images || []).map((img) => {
      if (img.tags && !img.tags.imageRole && img.tags.type) {
        const migratedRole = LEGACY_TYPE_TO_ROLE[img.tags.type];
        if (migratedRole) {
          return { ...img, tags: { ...img.tags, imageRole: migratedRole } };
        }
      }
      return img;
    }),
    children: normalizeFolderTypes(f.children || []),
  }));
}

// Get effective type for an image (own type or inherited from folder)
export function getEffectiveImageType(image, folderTypes) {
  const ownType = image?.tags?.type;
  if (ownType && ownType !== 'uncategorized' && FOLDER_TYPES[ownType]) return ownType;
  // Legacy mapping
  if (ownType && LEGACY_TYPE_MAP[ownType]) return LEGACY_TYPE_MAP[ownType];
  // Inherit from folder
  if (folderTypes?.length > 0) return folderTypes[0];
  return 'general';
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.folders) {
        return { folders: normalizeFolderTypes(parsed.folders) };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function persist(get) {
  const { folders } = get();
  const data = { folders };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  saveStore(STORAGE_KEY, data);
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

function collectAllImages(folders, parentPath = '') {
  let result = [];
  for (const f of folders) {
    const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
    for (const img of f.images) {
      result.push({ ...img, folderPath: path, folderId: f.id });
    }
    if (f.children.length > 0) {
      result = result.concat(collectAllImages(f.children, path));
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

const stored = loadFromStorage();

const useImageStore = create((set, get) => ({
  folders: stored?.folders ?? defaultFolders,

  addFolder(parentId, name) {
    const newFolder = { id: genId(), name, types: [], children: [], images: [] };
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
  },

  renameFolder(folderId, name) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({ ...f, name })),
    });
    persist(get);
  },

  updateFolderTypes(folderId, types) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({ ...f, types })),
    });
    persist(get);
  },

  updateFolderDefaultRole(folderId, defaultImageRole) {
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({ ...f, defaultImageRole })),
    });
    persist(get);
  },

  removeFolder(folderId) {
    set({ folders: removeFolderById(get().folders, folderId) });
    persist(get);
  },

  // imageData: { name, src, tags: { type, imageRole, productSku, productName, productCategory, autoTagged } }
  addImage(folderId, imageData) {
    const folder = findFolder(get().folders, folderId);
    const defaultRole = folder?.defaultImageRole || null;
    const image = {
      id: genId(),
      createdAt: Date.now(),
      tags: { type: 'uncategorized', imageRole: null, autoTagged: false },
      ...imageData,
    };
    // Apply folder default role if image has no role
    if (!image.tags.imageRole && defaultRole) {
      image.tags = { ...image.tags, imageRole: defaultRole };
    }
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        images: [...f.images, image],
      })),
    });
    persist(get);
  },

  // Add multiple images at once (for bulk import)
  addImages(folderId, imagesData) {
    const folder = findFolder(get().folders, folderId);
    const defaultRole = folder?.defaultImageRole || null;
    const images = imagesData.map((data) => ({
      id: genId(),
      createdAt: Date.now(),
      tags: { type: 'uncategorized', imageRole: defaultRole, autoTagged: false },
      ...data,
    }));
    set({
      folders: updateFolderById(get().folders, folderId, (f) => ({
        ...f,
        images: [...f.images, ...images],
      })),
    });
    persist(get);
  },

  removeImage(imageId) {
    set({ folders: removeImageFromAll(get().folders, imageId) });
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

  // Update tags on a specific image (works across all folders)
  updateImageTags(imageId, tags) {
    set({
      folders: updateImageInAll(get().folders, imageId, (img) => ({
        ...img,
        tags: { ...img.tags, ...tags, autoTagged: false },
      })),
    });
    persist(get);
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

  getFolder(folderId) {
    return findFolder(get().folders, folderId);
  },

  getFolderPath(folderId) {
    return getFolderPath(get().folders, folderId);
  },

  getAllImages() {
    return collectAllImages(get().folders);
  },

  // Get images filtered by type
  getImagesByType(type) {
    return collectAllImages(get().folders).filter((img) => img.tags?.type === type);
  },

  // Get images linked to a specific product SKU
  getImagesForProduct(sku) {
    if (!sku) return [];
    return collectAllImages(get().folders).filter((img) => img.tags?.productSku === sku);
  },

  // Get images linked to a specific category
  getImagesForCategory(category) {
    if (!category) return [];
    return collectAllImages(get().folders).filter((img) => img.tags?.productCategory === category);
  },

  setFolders(folders) {
    set({ folders });
    persist(get);
  },
}));

export default useImageStore;
