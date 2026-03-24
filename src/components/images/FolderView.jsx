import { useState, useRef } from 'react';
import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { analyzeImage, extractProductData } from '../../utils/imageAnalyzer';
import TagBadge, { SkuBadge, CategoryBadge } from './TagBadge';
import FolderContextMenu from './FolderContextMenu';
import TypeAssignmentWizard from './TypeAssignmentWizard';

function FolderCard({ folder, onClick, onContextMenu }) {
  const imageCount = countImages(folder);
  return (
    <button
      onClick={() => onClick(folder.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(folder.id, { x: e.clientX, y: e.clientY });
      }}
      className="group flex flex-col items-center gap-2 p-4 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all cursor-pointer text-left w-full bg-white"
    >
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" className="text-indigo-400 group-hover:text-indigo-500 transition-colors">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[13px] font-medium text-gray-800 text-center truncate w-full">{folder.name}</span>
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs text-gray-400">
          {folder.children.length > 0 && `${folder.children.length} mappar`}
          {folder.children.length > 0 && imageCount > 0 && ' · '}
          {imageCount > 0 && `${imageCount} bilder`}
          {folder.children.length === 0 && imageCount === 0 && 'Tom'}
        </span>
        {folder.types?.length > 0 && (
          <div className="flex flex-wrap gap-0.5 justify-center">
            {folder.types.map((t) => {
              const ft = FOLDER_TYPES[t];
              return ft ? <span key={t} className={`text-2xs px-1 py-px rounded font-medium ${ft.color}`}>{ft.label}</span> : null;
            })}
          </div>
        )}
      </div>
    </button>
  );
}

function countImages(folder) {
  let count = folder.images.length;
  for (const child of folder.children) {
    count += countImages(child);
  }
  return count;
}

function ImageCard({ image, onPreview, onRemove }) {
  const tags = image.tags || {};
  return (
    <div className="group relative rounded-lg border border-gray-200 overflow-hidden hover:border-indigo-300 transition-colors">
      <button
        onClick={() => onPreview(image)}
        className="block w-full aspect-square bg-gray-100 cursor-pointer relative"
      >
        <img
          src={image.src}
          alt={image.name}
          className="w-full h-full object-cover"
        />
        {/* Auto-tag indicator */}
        {tags.autoTagged && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-indigo-500 rounded-full" title="Auto-taggad" />
        )}
      </button>
      <div className="p-2">
        <div className="flex items-center justify-between gap-1 mb-1">
          <span className="text-xs text-gray-600 truncate flex-1">{image.name}</span>
          <button
            onClick={() => onRemove(image.id)}
            className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all p-0.5 flex-shrink-0"
            title="Ta bort"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          <TagBadge type={tags.type || 'uncategorized'} size="xs" />
          {tags.productSku && <SkuBadge sku={tags.productSku} size="xs" />}
          {tags.productCategory && !tags.productSku && <CategoryBadge category={tags.productCategory} size="xs" />}
        </div>
      </div>
    </div>
  );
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

function getBreadcrumbs(folders, targetId, path = []) {
  for (const f of folders) {
    if (f.id === targetId) return [...path, f];
    if (f.children.length > 0) {
      const result = getBreadcrumbs(f.children, targetId, [...path, f]);
      if (result) return result;
    }
  }
  return null;
}

function getFolderPath(folders, folderId) {
  const crumbs = getBreadcrumbs(folders, folderId);
  return crumbs ? crumbs.map((c) => c.name).join('/') : '';
}

export default function FolderView({ currentFolderId, onNavigate, onPreview }) {
  const folders = useImageStore((s) => s.folders);
  const addFolder = useImageStore((s) => s.addFolder);
  const addImage = useImageStore((s) => s.addImage);
  const addImages = useImageStore((s) => s.addImages);
  const removeImage = useImageStore((s) => s.removeImage);
  const removeFolder = useImageStore((s) => s.removeFolder);
  const renameFolder = useImageStore((s) => s.renameFolder);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const [contextMenu, setContextMenu] = useState(null);
  const [importedFolderIds, setImportedFolderIds] = useState(null);
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [importProgress, setImportProgress] = useState(null);

  const currentFolder = currentFolderId ? findFolder(folders, currentFolderId) : null;
  const displayFolders = currentFolder ? currentFolder.children : folders;
  const displayImages = currentFolder ? currentFolder.images : [];
  const breadcrumbs = currentFolderId ? getBreadcrumbs(folders, currentFolderId) : null;

  function getProductData() {
    return extractProductData(headers, rows);
  }

  function autoTag(fileName, folderId) {
    const folderPath = getFolderPath(folders, folderId);
    return analyzeImage(fileName, folderPath, getProductData());
  }

  function handleFileUpload(files, targetFolderId) {
    const folderId = targetFolderId || currentFolderId;
    if (!folderId) {
      alert('Välj en mapp först innan du laddar upp bilder.');
      return;
    }

    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setImportProgress({ total: imageFiles.length, done: 0, tagged: 0 });
    let done = 0;
    let tagged = 0;

    for (const file of imageFiles) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const tags = autoTag(file.name, folderId);
        if (tags.type !== 'uncategorized' || tags.productSku || tags.productCategory) {
          tagged++;
        }
        addImage(folderId, {
          name: file.name,
          src: e.target.result,
          tags,
        });
        done++;
        setImportProgress({ total: imageFiles.length, done, tagged });
        if (done === imageFiles.length) {
          setTimeout(() => setImportProgress(null), 3000);
        }
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);

    const items = e.dataTransfer.items;
    if (!items) {
      handleFileUpload(e.dataTransfer.files, currentFolderId);
      return;
    }

    // Check for folder drop (webkitGetAsEntry)
    const entries = [];
    for (let i = 0; i < items.length; i++) {
      const entry = items[i].webkitGetAsEntry?.();
      if (entry) entries.push(entry);
    }

    const hasDirectories = entries.some((e) => e.isDirectory);
    if (hasDirectories) {
      await handleFolderDrop(entries);
    } else {
      handleFileUpload(e.dataTransfer.files, currentFolderId);
    }
  }

  async function handleFolderDrop(entries) {
    const parentId = currentFolderId || null;
    setImportProgress({ total: 0, done: 0, tagged: 0, scanning: true });
    const newFolderIds = [];

    for (const entry of entries) {
      if (entry.isDirectory) {
        const folderId = await processDirectoryEntry(entry, parentId);
        if (folderId) newFolderIds.push(folderId);
      } else if (entry.isFile) {
        // Single file at root level
        const file = await getFileFromEntry(entry);
        if (file && file.type.startsWith('image/')) {
          if (currentFolderId) {
            handleFileUpload([file], currentFolderId);
          }
        }
      }
    }
    setTimeout(() => setImportProgress(null), 3000);

    // Show type assignment wizard for imported folders
    if (newFolderIds.length > 0) {
      setImportedFolderIds(newFolderIds);
    }
  }

  async function processDirectoryEntry(dirEntry, parentId) {
    // Create folder in our system
    addFolder(parentId, dirEntry.name);
    // We need to wait a tick for the store to update, then find the new folder
    await new Promise((r) => setTimeout(r, 50));

    const updatedFolders = useImageStore.getState().folders;
    const parentFolder = parentId ? findFolder(updatedFolders, parentId) : null;
    const children = parentFolder ? parentFolder.children : updatedFolders;
    const newFolder = children.find((f) => f.name === dirEntry.name);
    if (!newFolder) return null;

    const entries = await readDirectoryEntries(dirEntry);
    const fileEntries = entries.filter((e) => e.isFile);
    const dirEntries = entries.filter((e) => e.isDirectory);

    // Process files
    if (fileEntries.length > 0) {
      const files = [];
      for (const fe of fileEntries) {
        const file = await getFileFromEntry(fe);
        if (file && file.type.startsWith('image/')) {
          files.push(file);
        }
      }
      if (files.length > 0) {
        const productData = getProductData();
        const folderPath = getFolderPath(useImageStore.getState().folders, newFolder.id);
        const imagesData = [];
        for (const file of files) {
          const src = await readFileAsDataURL(file);
          const tags = analyzeImage(file.name, folderPath, productData);
          imagesData.push({ name: file.name, src, tags });
        }
        addImages(newFolder.id, imagesData);
        setImportProgress((prev) => ({
          total: (prev?.total || 0) + files.length,
          done: (prev?.done || 0) + files.length,
          tagged: (prev?.tagged || 0) + imagesData.filter((d) =>
            d.tags.type !== 'uncategorized' || d.tags.productSku || d.tags.productCategory
          ).length,
        }));
      }
    }

    // Process subdirectories
    for (const de of dirEntries) {
      await processDirectoryEntry(de, newFolder.id);
    }

    return newFolder.id;
  }

  function readDirectoryEntries(dirEntry) {
    return new Promise((resolve) => {
      const reader = dirEntry.createReader();
      const allEntries = [];
      function readBatch() {
        reader.readEntries((entries) => {
          if (entries.length === 0) {
            resolve(allEntries);
          } else {
            allEntries.push(...entries);
            readBatch();
          }
        });
      }
      readBatch();
    });
  }

  function getFileFromEntry(fileEntry) {
    return new Promise((resolve) => {
      fileEntry.file(resolve, () => resolve(null));
    });
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.readAsDataURL(file);
    });
  }

  function handleAddSubfolder() {
    const name = prompt('Namn på ny undermapp:');
    if (name?.trim()) addFolder(currentFolderId, name.trim());
  }

  function handleRenameFolder(folderId) {
    const folder = findFolder(folders, folderId);
    if (!folder) return;
    const name = prompt('Nytt namn:', folder.name);
    if (name?.trim() && name.trim() !== folder.name) {
      renameFolder(folderId, name.trim());
    }
  }

  function handleRemoveFolder(folderId) {
    if (confirm('Ta bort denna mapp och alla bilder i den?')) {
      removeFolder(folderId);
      if (currentFolderId === folderId) onNavigate(null);
    }
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`min-h-full ${dragOver ? 'ring-2 ring-indigo-400 ring-inset bg-indigo-50/30 rounded-lg' : ''}`}
    >
      {/* Import progress */}
      {importProgress && (
        <div className="mb-4 bg-indigo-50 border border-indigo-200 rounded-lg p-3 flex items-center gap-3">
          {importProgress.scanning ? (
            <span className="text-sm text-indigo-700">Skannar mappar...</span>
          ) : importProgress.done < importProgress.total ? (
            <>
              <div className="flex-1 bg-indigo-100 rounded-full h-2">
                <div
                  className="bg-indigo-500 rounded-full h-2 transition-all"
                  style={{ width: `${(importProgress.done / importProgress.total) * 100}%` }}
                />
              </div>
              <span className="text-sm text-indigo-700">
                {importProgress.done}/{importProgress.total} bilder
              </span>
            </>
          ) : (
            <span className="text-sm text-indigo-700">
              Klart! {importProgress.done} bilder importerade, {importProgress.tagged} auto-taggade
            </span>
          )}
        </div>
      )}

      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 mb-4 text-sm">
        <button
          onClick={() => onNavigate(null)}
          className={`hover:text-indigo-600 transition-colors ${!currentFolderId ? 'font-semibold text-gray-900' : 'text-gray-500'}`}
        >
          Bildbibliotek
        </button>
        {breadcrumbs?.map((bc) => (
          <span key={bc.id} className="flex items-center gap-1.5">
            <span className="text-gray-300">/</span>
            <button
              onClick={() => onNavigate(bc.id)}
              className={`hover:text-indigo-600 transition-colors ${bc.id === currentFolderId ? 'font-semibold text-gray-900' : 'text-gray-500'}`}
            >
              {bc.name}
            </button>
          </span>
        ))}
      </div>

      {/* Actions when inside a folder */}
      {currentFolderId && (
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={handleAddSubfolder}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" />
              <line x1="9" y1="14" x2="15" y2="14" />
            </svg>
            Undermapp
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700 flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Ladda upp bilder
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files, currentFolderId)}
          />
          <button
            onClick={() => handleRenameFolder(currentFolderId)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-600"
          >
            Byt namn
          </button>
          <button
            onClick={() => handleRemoveFolder(currentFolderId)}
            className="px-3 py-1.5 text-sm border border-red-200 text-red-600 rounded-md hover:bg-red-50"
          >
            Ta bort
          </button>
        </div>
      )}

      {/* Drop hint at root level */}
      {!currentFolderId && (
        <div className="mb-4 text-sm text-gray-400 flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          Dra och släpp hela mappar hit för smart bulk-import med auto-taggning
        </div>
      )}

      {/* Folders grid */}
      {displayFolders.length > 0 && (
        <div className="mb-6">
          {currentFolderId && (
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Mappar</h3>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {displayFolders.map((folder) => (
              <FolderCard key={folder.id} folder={folder} onClick={onNavigate} onContextMenu={(id, pos) => setContextMenu({ folderId: id, position: pos })} />
            ))}
          </div>
        </div>
      )}

      {/* Images grid */}
      {displayImages.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Bilder ({displayImages.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {displayImages.map((image) => (
              <ImageCard
                key={image.id}
                image={image}
                onPreview={onPreview}
                onRemove={removeImage}
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {displayFolders.length === 0 && displayImages.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mb-3">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <p className="text-sm">Dra och släpp bilder här, eller klicka "Ladda upp bilder"</p>
        </div>
      )}

      {/* Type assignment wizard after folder import */}
      {importedFolderIds && (
        <TypeAssignmentWizard
          folderIds={importedFolderIds}
          onDone={() => setImportedFolderIds(null)}
        />
      )}

      {/* Folder context menu */}
      {contextMenu && (
        <FolderContextMenu
          folderId={contextMenu.folderId}
          position={contextMenu.position}
          onClose={() => setContextMenu(null)}
          onNavigate={(id) => { setContextMenu(null); onNavigate(id); }}
        />
      )}
    </div>
  );
}
