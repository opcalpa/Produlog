import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';

const STORAGE_KEY = 'produlog-images';

// Folder type definitions — what role the images in a folder serve
export const FOLDER_TYPES = {
  product: { label: 'Produktbilder', color: 'bg-blue-100 text-blue-700' },
  category: { label: 'Kategoribilder', color: 'bg-amber-100 text-amber-700' },
  lifestyle: { label: 'Miljöbilder', color: 'bg-green-100 text-green-700' },
  campaign: { label: 'Kampanjbilder', color: 'bg-red-100 text-red-700' },
  brand: { label: 'Varumärke', color: 'bg-purple-100 text-purple-700' },
  catalog: { label: 'Katalogmaterial', color: 'bg-pink-100 text-pink-700' },
  inspiration: { label: 'Inspiration', color: 'bg-teal-100 text-teal-700' },
};

const defaultFolders = [
  {
    id: '_templates',
    name: 'Templates (example folders)',
    types: [],
    children: [
      {
        id: 'produktbilder', name: 'Produktbilder', types: ['product'],
        children: [
          { id: 'webshop', name: 'Webshop', types: ['product'], children: [], images: [] },
          { id: 'lookbook', name: 'Lookbook', types: ['product', 'lifestyle'], children: [], images: [] },
          { id: 'detaljbilder', name: 'Detaljbilder', types: ['product'], children: [], images: [] },
        ],
        images: [],
      },
      { id: 'miljobilder', name: 'Miljöbilder / Lifestyle', types: ['lifestyle'], children: [], images: [] },
      {
        id: 'kampanjbilder', name: 'Kampanjbilder', types: ['campaign'],
        children: [
          { id: 'sasong', name: 'Säsong', types: ['campaign'], children: [], images: [] },
          { id: 'sociala-medier', name: 'Sociala Medier', types: ['campaign'], children: [], images: [] },
        ],
        images: [],
      },
      {
        id: 'logos', name: 'Logos & Varumärke', types: ['brand'],
        children: [
          { id: 'logotyper', name: 'Logotyper', types: ['brand'], children: [], images: [] },
          { id: 'ikoner', name: 'Ikoner', types: ['brand'], children: [], images: [] },
          { id: 'grafiska-element', name: 'Grafiska Element', types: ['brand'], children: [], images: [] },
        ],
        images: [],
      },
      {
        id: 'katalogmaterial', name: 'Katalogmaterial', types: ['catalog'],
        children: [
          { id: 'framsidor', name: 'Framsidor', types: ['catalog'], children: [], images: [] },
          { id: 'bakgrunder', name: 'Bakgrunder', types: ['catalog'], children: [], images: [] },
          { id: 'kategoribanners', name: 'Kategoribanners', types: ['category', 'catalog'], children: [], images: [] },
        ],
        images: [],
      },
      { id: 'inspirationsbilder', name: 'Inspirationsbilder', types: ['inspiration'], children: [], images: [] },
    ],
    images: [],
  },
];

let nextId = Date.now();
function genId() {
  return String(nextId++);
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.folders) return parsed;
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

  removeFolder(folderId) {
    set({ folders: removeFolderById(get().folders, folderId) });
    persist(get);
  },

  // imageData: { name, src, tags: { type, productSku, productName, productCategory, autoTagged } }
  addImage(folderId, imageData) {
    const image = {
      id: genId(),
      createdAt: Date.now(),
      tags: { type: 'uncategorized', autoTagged: false },
      ...imageData,
    };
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
    const images = imagesData.map((data) => ({
      id: genId(),
      createdAt: Date.now(),
      tags: { type: 'uncategorized', autoTagged: false },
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
