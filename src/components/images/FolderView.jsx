import { useState, useRef } from 'react';
import { readImageFiles } from '../../lib/imageUpload';
import { useNavigate } from 'react-router-dom';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { buildIngestPlan, applyIngestPlan } from '../../agent/ingestFolder';
import useGenerationStore from '../../store/useGenerationStore';
import { collectSkus } from '../../lib/autoLinkImages';
import { analyzeImage, extractProductData } from '../../utils/imageAnalyzer';
import RoleSelect from './RoleSelect';
import { hasAiKey } from '../../utils/aiImageAnalyzer';
import { SkuBadge, CategoryBadge, RoleBadge } from './TagBadge';
import FolderContextMenu from './FolderContextMenu';
import ImageContextMenu from './ImageContextMenu';
import TypeAssignmentWizard from './TypeAssignmentWizard';
import AiAnalysisDialog from './AiAnalysisDialog';
import PixabaySearchModal from './PixabaySearchModal';
import { studioBackdrop } from '../../lib/enhanceImage';
import { hasStudioRunsLeft, recordStudioRuns } from '../../lib/studioQuota';
import { ensureFolder } from '../../lib/imageFolders';
import { useT } from '../../i18n/useI18n';
import { notice } from '../../lib/notice';
import { askConfirm, askText } from '../../lib/ask';

function FolderCard({ folder, onClick, onContextMenu }) {
  const t = useT();
  const imageCount = countImages(folder);
  const taggedCount = countProductTagged(folder);
  return (
    <button
      onClick={() => onClick(folder.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(folder.id, { x: e.clientX, y: e.clientY });
      }}
      className="group flex flex-col items-center gap-2 p-4 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all cursor-pointer text-left w-full bg-white"
    >
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" className="text-gray-400 group-hover:text-gray-700 transition-colors">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[13px] font-medium text-gray-800 text-center truncate w-full">{folder.name}</span>
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs text-gray-400">
          {folder.children.length > 0 && t('foldersCount', folder.children.length)}
          {folder.children.length > 0 && imageCount > 0 && ' · '}
          {imageCount > 0 && t('imagesCount', imageCount)}
          {folder.children.length === 0 && imageCount === 0 && t('empty')}
        </span>
        {taggedCount > 0 && (
          <span className="text-2xs text-gray-700 font-medium">{t('products', taggedCount)}</span>
        )}
        {folder.defaults?.roles?.length > 0 && (
          <div className="flex flex-wrap gap-0.5 justify-center">
            {folder.defaults.roles.map((r) => <RoleBadge key={r} role={r} size="xs" />)}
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

function countProductTagged(folder) {
  const skus = new Set();
  function collect(f) {
    for (const img of f.images) {
      for (const sku of img.tags?.skus || []) skus.add(sku);
    }
    for (const child of f.children) collect(child);
  }
  collect(folder);
  return skus.size;
}

function ImageCard({ image, folderId, onPreview, onRemove, onRestore, isTrash, onContextMenu, isSelecting, isSelected, onToggleSelect }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(image.name);
  const renameImage = useImageStore((s) => s.renameImage);
  const inputRef = useRef(null);
  const tags = image.tags || {};

  function handleStartRename(e) {
    e.stopPropagation();
    setEditName(image.name);
    setEditing(true);
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        // Select filename without extension
        const dotIndex = image.name.lastIndexOf('.');
        inputRef.current.setSelectionRange(0, dotIndex > 0 ? dotIndex : image.name.length);
      }
    }, 0);
  }

  function handleConfirmRename() {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== image.name) {
      renameImage(folderId, image.id, trimmed);
    }
    setEditing(false);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') handleConfirmRename();
    if (e.key === 'Escape') setEditing(false);
  }

  return (
    <div
      className={`group relative rounded-lg border overflow-hidden transition-colors ${isSelected ? 'border-gray-500 ring-2 ring-gray-300' : 'border-gray-200 hover:border-gray-300'}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!isSelecting) onContextMenu?.(image, { x: e.clientX, y: e.clientY });
      }}
    >
      <button
        onClick={() => isSelecting ? onToggleSelect?.(image.id) : onPreview({ ...image, folderId })}
        className="block w-full aspect-square bg-gray-100 cursor-pointer relative"
      >
        <img
          src={image.src}
          alt={image.name}
          className="w-full h-full object-cover"
        />
        {/* Linked-from-URL marker — a URL-imported library citizen */}
        {image.linked && (
          <span
            className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white/85 flex items-center justify-center text-[10px] shadow-sm"
            title="Linked from a URL"
          >
            🔗
          </span>
        )}
        {/* Selection checkbox overlay */}
        {isSelecting && (
          <span className={`absolute top-2 left-2 w-5 h-5 rounded border-2 flex items-center justify-center ${isSelected ? 'bg-gray-900 border-gray-600' : 'bg-white/80 border-gray-400'}`}>
            {isSelected && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </span>
        )}
        {/* Auto-tag indicator */}
        {!isSelecting && tags.autoTagged && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-gray-900 rounded-full" title={t('autoTagged')} />
        )}
      </button>
      <div className="p-2">
        <div className="flex items-center justify-between gap-1 mb-1">
          {editing ? (
            <input
              ref={inputRef}
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={handleConfirmRename}
              className="text-xs text-gray-600 flex-1 min-w-0 border border-gray-300 rounded px-1 py-0.5 outline-none focus:ring-1 focus:ring-gray-200"
            />
          ) : (
            <button
              onClick={handleStartRename}
              className="text-xs text-gray-600 truncate flex-1 text-left hover:text-gray-900 cursor-text"
              title={t('clickToRename')}
            >
              {image.name}
            </button>
          )}
          {isTrash ? (
            <div className="flex items-center gap-0.5 flex-shrink-0">
              <button
                onClick={() => onRestore?.(image.id)}
                className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-900 transition-all p-0.5"
                title={t('restore')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 7v6h6" />
                  <path d="M3 13a9 9 0 1 0 3-7.7L3 8" />
                </svg>
              </button>
              <button
                onClick={() => onRemove(image.id)}
                className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all p-0.5"
                title={t('deleteForever')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </div>
          ) : (
            <button
              onClick={() => onRemove(image.id)}
              className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all p-0.5 flex-shrink-0"
              title={t('moveToTrash')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
          )}
        </div>
        {image._folderPath && (
          <div className="text-[10px] text-gray-400 truncate mb-1" title={image._folderPath}>
            {image._folderPath}
          </div>
        )}
        <div className="flex flex-wrap gap-1">
          {[
            (tags.roles?.[0])
              ? <RoleBadge key="role" role={tags.roles[0]} size="xs" />
              : null,
            (tags.skus?.[0])
              ? <SkuBadge key="sku" sku={tags.skus[0]} size="xs" />
              : (tags.categories?.[0])
                ? <CategoryBadge key="sku" category={tags.categories[0]} size="xs" />
                : null,
          ].filter(Boolean).map((el) => (
            <button
              key={el.key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onContextMenu?.(image, { x: e.clientX, y: e.clientY });
              }}
              className="cursor-pointer hover:opacity-80 transition-opacity"
              title={t('clickToEdit') || 'Klicka för att redigera'}
            >
              {el}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function collectAllImages(folder) {
  let imgs = folder.images.map((img) => ({ ...img, _folderId: folder.id }));
  for (const child of folder.children) {
    imgs = imgs.concat(collectAllImages(child));
  }
  return imgs;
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

export default function FolderView({ currentFolderId, onNavigate, onPreview, imageFilter }) {
  const t = useT();
  const navigate = useNavigate();
  const folders = useImageStore((s) => s.folders);
  const addFolder = useImageStore((s) => s.addFolder);
  const addImage = useImageStore((s) => s.addImage);
  const addImages = useImageStore((s) => s.addImages);
  const removeImage = useImageStore((s) => s.removeImage);
  const softDeleteImage = useImageStore((s) => s.softDeleteImage);
  const restoreImage = useImageStore((s) => s.restoreImage);
  const bulkSoftDeleteImages = useImageStore((s) => s.bulkSoftDeleteImages);
  const bulkRestoreImages = useImageStore((s) => s.bulkRestoreImages);
  const getTrashedImages = useImageStore((s) => s.getTrashedImages);
  const removeFolder = useImageStore((s) => s.removeFolder);
  const renameFolder = useImageStore((s) => s.renameFolder);
  const autoLinkImagesBySku = useImageStore((s) => s.autoLinkImagesBySku);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const updateImageTags = useImageStore((s) => s.updateImageTags);
  const updateImageDescription = useImageStore((s) => s.updateImageDescription);
  const bulkUpdateImageTags = useImageStore((s) => s.bulkUpdateImageTags);
  const bulkRemoveImages = useImageStore((s) => s.bulkRemoveImages);
  const bulkMoveImages = useImageStore((s) => s.bulkMoveImages);
  const bulkApplyEnhancement = useImageStore((s) => s.bulkApplyEnhancement);
  const [bulkAssignResult, setBulkAssignResult] = useState(null);
  const [bulkActionResult, setBulkActionResult] = useState(null);
  const [bulkStudio, setBulkStudio] = useState(null); // null | { done, total }
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false);
  const [showMoveToPicker, setShowMoveToPicker] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [imageContextMenu, setImageContextMenu] = useState(null);
  const [importedFolderIds, setImportedFolderIds] = useState(null);
  const [pendingAiFolderIds, setPendingAiFolderIds] = useState(null); // folders to AI-analyze after wizard
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [importProgress, setImportProgress] = useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedImages, setSelectedImages] = useState(new Set());
  const [showPixabay, setShowPixabay] = useState(false);
  const setFolderTypes = useImageStore((s) => s.setFolderTypes);
  const [bulkRole, setBulkRole] = useState('');
  const [aiPromptFiles, setAiPromptFiles] = useState(null); // files pending AI prompt
  const [aiPromptFolderId, setAiPromptFolderId] = useState(null);
  const [aiDialogFiles, setAiDialogFiles] = useState(null); // files sent to AI dialog
  const [aiDialogFolderId, setAiDialogFolderId] = useState(null);
  const [aiSkipMode, setAiSkipMode] = useState(false);

  const currentFolder = currentFolderId ? findFolder(folders, currentFolderId) : null;
  // At root with an active search/role filter, walk the entire tree and surface
  // matching images flat (with folder path). Otherwise show only the current
  // folder's immediate images.
  const isTrashView = imageFilter?.view === 'trash';
  const isGlobalSearch = !currentFolderId && (imageFilter?.search || imageFilter?.role);
  // Hide folder cards while a global root-level search is active so the user
  // can scan the flat result list without parallel folder browsing. The Trash
  // view is global/folder-agnostic, so no folder cards there either.
  const displayFolders = (isGlobalSearch || isTrashView)
    ? []
    : currentFolder
      ? currentFolder.children
      : folders;
  // Image matcher used by both per-folder browsing and root-level global search.
  // Indexes filename + SKUs + categories + custom tags + AI description so the
  // free-text "meraki" (printed on a bottle) and "lifestyle beige" (caption
  // language) both surface. Roles are filtered separately via imageFilter.role.
  function imageMatches(img) {
    // Trashed images never appear in active browse/search — only in Trash view.
    if (img.deletedAt) return false;
    if (imageFilter?.role) {
      if (!(img.tags?.roles || []).includes(imageFilter.role)) return false;
    }
    if (imageFilter?.search) {
      const q = imageFilter.search.toLowerCase();
      const fields = [
        img.name || '',
        img.description || '',
        ...(img.tags?.skus || []),
        ...(img.tags?.categories || []),
        ...(img.tags?.tags || []),
      ];
      if (!fields.some((s) => String(s).toLowerCase().includes(q))) return false;
    }
    return true;
  }

  function collectMatchingImages(list, parentPath = '') {
    const out = [];
    for (const f of list) {
      const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
      for (const img of f.images) {
        if (imageMatches(img)) out.push({ ...img, _folderPath: path, _folderId: f.id });
      }
      if (f.children?.length) out.push(...collectMatchingImages(f.children, path));
    }
    return out;
  }
  const displayImages = isTrashView
    ? getTrashedImages().map((img) => ({ ...img, _folderPath: img.folderPath, _folderId: img.folderId }))
    : isGlobalSearch
      ? collectMatchingImages(folders)
      : (currentFolder ? currentFolder.images : []).filter(imageMatches);
  const breadcrumbs = currentFolderId ? getBreadcrumbs(folders, currentFolderId) : null;

  function getProductData() {
    return extractProductData(headers, rows);
  }

  function autoTag(fileName, folderId) {
    const folderPath = getFolderPath(folders, folderId);
    return analyzeImage(fileName, folderPath, getProductData());
  }

  // Deterministic image→SKU linking: tag untagged images whose filename
  // contains a product SKU; leftovers stay for a manual eye (0 credits).
  function handleAutoLinkSkus() {
    const skus = collectSkus(headers, rows);
    if (skus.length === 0) { notice(t('autoLinkNoSku')); return; }
    const { linked, unmatched } = autoLinkImagesBySku(skus);
    if (linked > 0) {
      notice(t('autoLinkDone', linked) + (unmatched > 0 ? ' ' + t('autoLinkLeft', unmatched) : ''));
    } else {
      notice(unmatched > 0 ? t('autoLinkNone', unmatched) : t('autoLinkAllDone'));
    }
  }

  // Door 3 — "Build catalog from this folder": reuse the SHARED ingest engine
  // on images that already live in the library. Synthesizes a product table from
  // the folder (categories from subfolders, SKU from filenames), points the
  // catalog's product-image source at this folder, and lands in the editor.
  async function buildCatalogFromFolder() {
    const folder = findFolder(folders, currentFolderId);
    if (!folder) return;
    const base = getFolderPath(folders, currentFolderId).split('/').filter(Boolean);
    const imgs = [];
    const walk = (f, segs) => {
      for (const im of f.images) if (!im.deletedAt) imgs.push({ name: im.name, path: segs, dataUrl: im.src });
      for (const c of f.children) walk(c, [...segs, c.name]);
    };
    walk(folder, base);
    if (!imgs.length) { notice(t('folderNoImagesYet')); return; }
    if (!(await askConfirm({ title: t('buildCatalogConfirm'), confirmLabel: t('askBuildCatalog') }))) return;
    const plan = buildIngestPlan({ images: imgs, sheets: [], others: [] }, {});
    const result = await applyIngestPlan(plan, { skipImages: true, productFolderIds: [currentFolderId] });
    useGenerationStore.getState().setDecisions(result.decisions || [], '', result.gaps || []);
    navigate('/catalog');
  }

  function handleFileUpload(files, targetFolderId) {
    const folderId = targetFolderId || currentFolderId;
    if (!folderId) {
      notice(t('selectFolderFirst'));
      return;
    }

    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    // If AI key is available, show prompt before uploading
    if (hasAiKey()) {
      setAiPromptFiles(imageFiles);
      setAiPromptFolderId(folderId);
      return;
    }

    uploadFilesNormally(imageFiles, folderId);
  }

  // Every file goes through the shared reader (downscaled to 1600 px, 25 MB
  // cap, refused files named in a notice) and the drop lands as ONE addImages,
  // so the library is persisted once per drop instead of once per file.
  async function uploadFilesNormally(imageFiles, folderId) {
    setImportProgress({ total: imageFiles.length, done: 0, tagged: 0 });
    const read = await readImageFiles(imageFiles, {
      onEach: (done) => setImportProgress((p) => ({ ...(p || {}), total: imageFiles.length, done })),
    });
    const imagesData = read.map(({ file, dataUrl }) => ({ name: file.name, src: dataUrl, tags: autoTag(file.name, folderId) }));
    if (imagesData.length) addImages(folderId, imagesData);
    const tagged = imagesData.filter(({ tags }) =>
      (tags.roles?.length || 0) > 0 || (tags.skus?.length || 0) > 0 || (tags.categories?.length || 0) > 0).length;
    setImportProgress({ total: imageFiles.length, done: imageFiles.length, tagged });
    setTimeout(() => setImportProgress(null), 3000);
  }

  function handleAiPromptYes() {
    const files = aiPromptFiles;
    const folderId = aiPromptFolderId;
    setAiPromptFiles(null);
    setAiPromptFolderId(null);
    setAiDialogFiles(files);
    setAiDialogFolderId(folderId);
  }

  function handleAiPromptNo() {
    const files = aiPromptFiles;
    const folderId = aiPromptFolderId;
    setAiPromptFiles(null);
    setAiPromptFolderId(null);
    uploadFilesNormally(files, folderId);
  }

  function handleAiApply(analyzedImages) {
    const folderId = aiDialogFolderId;
    setAiDialogFiles(null);
    setAiDialogFolderId(null);

    // Check if images already exist (folder import path) or need to be added (file upload path)
    const existingIds = new Set();
    if (analyzedImages[0]?.imageId) {
      // Update existing images' tags + description
      for (const img of analyzedImages) {
        if (img.imageId) {
          existingIds.add(img.imageId);
          updateImageTags(img.imageId, {
            roles: img.tags?.roles || [],
            skus: img.tags?.skus || [],
            categories: img.tags?.categories || [],
          });
          if (img.description) updateImageDescription(img.imageId, img.description);
        }
      }
    }

    // Add new images (file upload path)
    const newImages = analyzedImages.filter((img) => !img.imageId);
    if (newImages.length > 0 && folderId) {
      addImages(folderId, newImages);
    }

    const total = analyzedImages.length;
    setImportProgress({ total, done: total, tagged: total });
    setTimeout(() => setImportProgress(null), 3000);
  }

  function handleAiDialogClose() {
    // User closed AI dialog — fall back to normal upload
    const files = aiDialogFiles;
    const folderId = aiDialogFolderId;
    setAiDialogFiles(null);
    setAiDialogFolderId(null);
    if (files && folderId) {
      uploadFilesNormally(files, folderId);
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
        const read = await readImageFiles(files);
        const imagesData = read.map(({ file, dataUrl }) => ({
          name: file.name, src: dataUrl, tags: analyzeImage(file.name, folderPath, productData),
        }));
        if (imagesData.length) addImages(newFolder.id, imagesData);
        setImportProgress((prev) => ({
          total: (prev?.total || 0) + files.length,
          done: (prev?.done || 0) + files.length,
          tagged: (prev?.tagged || 0) + imagesData.filter((d) =>
            (d.tags?.roles?.length || 0) > 0 || (d.tags?.skus?.length || 0) > 0 || (d.tags?.categories?.length || 0) > 0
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

  // eslint-disable-next-line no-unused-vars -- kept for a planned "add subfolder" action; not wired yet
  async function handleAddSubfolder() {
    const name = await askText({ title: t('folderNamePrompt'), confirmLabel: t('askCreateFolder') });
    if (name) addFolder(currentFolderId, name);
  }

  async function handleRenameFolder(folderId) {
    const folder = findFolder(folders, folderId);
    if (!folder) return;
    const name = await askText({ title: t('newNamePrompt'), value: folder.name, confirmLabel: t('askRename') });
    if (name && name !== folder.name) {
      renameFolder(folderId, name);
    }
  }

  async function handleRemoveFolder(folderId) {
    if (await askConfirm({ title: t('deleteConfirm'), confirmLabel: t('askDelete'), danger: true })) {
      removeFolder(folderId);
      if (currentFolderId === folderId) onNavigate(null);
    }
  }

  function toggleImageSelection(imageId) {
    setSelectedImages((prev) => {
      const next = new Set(prev);
      if (next.has(imageId)) next.delete(imageId);
      else next.add(imageId);
      return next;
    });
  }

  function handleBulkAssignRole() {
    if (!bulkRole || selectedImages.size === 0) return;
    const requested = selectedImages.size;
    const matched = bulkUpdateImageTags(Array.from(selectedImages), { roles: [bulkRole] });
    setBulkAssignResult({ matched, requested, role: bulkRole });
    setTimeout(() => setBulkAssignResult(null), 3500);
    setSelectedImages(new Set());
    setSelectMode(false);
    setBulkRole('');
  }

  // AI Image Studio (Tier 1) — apply a uniform studio backdrop across the whole
  // selection so a mixed set of phone photos becomes one coherent set. 0
  // credits, client-side; the enhancement runs per image (progress), then a
  // single atomic store write. Failures are skipped, not fatal (honest count).
  async function handleBulkStudioBackdrop() {
    const ids = Array.from(selectedImages);
    if (ids.length === 0 || bulkStudio) return;
    // Free-taste gate (shared quota): once the free runs are spent, route to
    // /pricing instead of running the batch.
    if (!hasStudioRunsLeft()) { navigate('/pricing'); return; }
    const byId = new Map();
    for (const f of folders) for (const img of (f.images || [])) byId.set(img.id, img);
    const entries = [];
    setBulkStudio({ done: 0, total: ids.length });
    for (let i = 0; i < ids.length; i++) {
      const img = byId.get(ids[i]);
      if (img) {
        try {
          const src = img.originalSrc || img.src;
          const dataUrl = await studioBackdrop(src, { backdrop: 'white', aspect: 'square' });
          entries.push({ id: ids[i], src: dataUrl, meta: { type: 'studio-backdrop', backdrop: 'white' } });
        } catch { /* skip this image, keep going */ }
      }
      setBulkStudio({ done: i + 1, total: ids.length });
    }
    const matched = bulkApplyEnhancement(entries);
    if (matched > 0) recordStudioRuns(matched);
    setBulkStudio(null);
    setBulkActionResult({ action: 'enhanced', matched, requested: ids.length });
    setTimeout(() => setBulkActionResult(null), 3500);
    setSelectedImages(new Set());
    setSelectMode(false);
  }

  // Active view: per-image delete = move to Trash (recoverable, no confirm).
  function handleSoftDelete(id) {
    softDeleteImage(id);
  }
  // Trash view: per-image restore + permanent delete (the latter confirmed).
  function handleRestore(id) {
    restoreImage(id);
  }
  async function handlePermanentDelete(id) {
    if (!(await askConfirm({ title: t('deleteForeverConfirm'), confirmLabel: t('askDeleteForever'), danger: true }))) return;
    removeImage(id);
  }

  function handleBulkDelete() {
    if (selectedImages.size === 0) return;
    const requested = selectedImages.size;
    if (isTrashView) {
      // Permanent — keep the two-step confirm since it can't be undone.
      if (!confirmingBulkDelete) { setConfirmingBulkDelete(true); return; }
      const matched = bulkRemoveImages(Array.from(selectedImages));
      setBulkActionResult({ action: 'deleteForever', matched, requested });
    } else {
      // Recoverable → straight to Trash, no confirm.
      const matched = bulkSoftDeleteImages(Array.from(selectedImages));
      setBulkActionResult({ action: 'trashed', matched, requested });
    }
    setTimeout(() => setBulkActionResult(null), 3500);
    setSelectedImages(new Set());
    setSelectMode(false);
    setConfirmingBulkDelete(false);
  }

  function handleBulkRestore() {
    if (selectedImages.size === 0) return;
    const requested = selectedImages.size;
    const matched = bulkRestoreImages(Array.from(selectedImages));
    setBulkActionResult({ action: 'restored', matched, requested });
    setTimeout(() => setBulkActionResult(null), 3500);
    setSelectedImages(new Set());
    setSelectMode(false);
  }

  function handleBulkMove(toFolderId) {
    if (selectedImages.size === 0 || !toFolderId) return;
    const requested = selectedImages.size;
    const matched = bulkMoveImages(Array.from(selectedImages), toFolderId);
    setBulkActionResult({ action: 'move', matched, requested });
    setTimeout(() => setBulkActionResult(null), 3500);
    setSelectedImages(new Set());
    setSelectMode(false);
    setShowMoveToPicker(false);
  }

  async function handleBulkDownload() {
    if (selectedImages.size === 0) return;
    const targets = displayImages.filter((img) => selectedImages.has(img.id));
    const requested = targets.length;
    let matched = 0;
    for (const img of targets) {
      try {
        const resp = await fetch(img.src);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const ext = ((blob.type.split('/')[1] || 'png').split('+')[0]) || 'png';
        const base = (img.name || 'image').replace(/\.[a-z0-9]+$/i, '');
        a.download = `${base}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        matched += 1;
        // Brief stagger so the browser doesn't throttle/cancel a burst
        // of programmatic downloads.
        await new Promise((r) => setTimeout(r, 150));
      } catch {
        /* skip sources that are unreachable or CORS-blocked */
      }
    }
    setBulkActionResult({ action: 'download', matched, requested });
    setTimeout(() => setBulkActionResult(null), 3500);
    setSelectedImages(new Set());
    setSelectMode(false);
  }

  function handleCancelSelect() {
    setSelectMode(false);
    setSelectedImages(new Set());
    setBulkRole('');
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`min-h-full ${dragOver ? 'ring-2 ring-gray-400 ring-inset bg-gray-50/30 rounded-lg' : ''}`}
    >
      {/* Bulk delete/move result toast */}
      {bulkActionResult && (() => {
        const { action, matched, requested } = bulkActionResult;
        const message = action === 'delete' || action === 'deleteForever'
          ? t('bulkDeleted', matched, requested)
          : action === 'trashed'
            ? t('bulkTrashed', matched, requested)
            : action === 'restored'
              ? t('bulkRestored', matched, requested)
              : action === 'download'
                ? t('bulkDownloaded', matched, requested)
                : action === 'enhanced'
                  ? t('enhanceBatchDone', matched, requested)
                  : t('bulkMoved', matched, requested);
        return (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-900 rounded-lg p-3 flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <span className="text-sm">{message}</span>
          </div>
        );
      })()}

      {/* Bulk-assign result toast */}
      {bulkAssignResult && (() => {
        const { matched, requested, role } = bulkAssignResult;
        const skipped = requested - matched;
        const isPartial = skipped > 0;
        const message = isPartial
          ? t('bulkAssignPartial', matched, requested, skipped)
          : t('bulkAssignSuccess', matched, requested, role);
        return (
          <div
            className={`mb-4 border rounded-lg p-3 flex items-center gap-2 ${
              isPartial
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-green-50 border-green-200 text-green-900'
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
              {isPartial ? (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </>
              ) : (
                <>
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </>
              )}
            </svg>
            <span className="text-sm">{message}</span>
          </div>
        );
      })()}

      {/* Import progress */}
      {importProgress && (
        <div className="mb-4 bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center gap-3">
          {importProgress.scanning ? (
            <span className="text-sm text-gray-700">{t('scanning')}</span>
          ) : importProgress.done < importProgress.total ? (
            <>
              <div className="flex-1 bg-gray-200 rounded-full h-2">
                <div
                  className="bg-gray-900 rounded-full h-2 transition-all"
                  style={{ width: `${(importProgress.done / importProgress.total) * 100}%` }}
                />
              </div>
              <span className="text-sm text-gray-700">
                {importProgress.done}/{importProgress.total} {t('images').toLowerCase()}
              </span>
            </>
          ) : (
            <span className="text-sm text-gray-700">
              {t('importDone', importProgress.done, importProgress.tagged)}
            </span>
          )}
        </div>
      )}

      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 mb-4 text-sm">
        <button
          onClick={() => onNavigate(null)}
          className={`hover:text-gray-900 transition-colors ${!currentFolderId ? 'font-semibold text-gray-900' : 'text-gray-500'}`}
        >
          {t('imageLibrary')}
        </button>
        {breadcrumbs?.map((bc) => (
          <span key={bc.id} className="flex items-center gap-1.5">
            <span className="text-gray-300">/</span>
            <button
              onClick={() => onNavigate(bc.id)}
              className={`hover:text-gray-900 transition-colors ${bc.id === currentFolderId ? 'font-semibold text-gray-900' : 'text-gray-500'}`}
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
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 text-sm bg-gray-900 text-white rounded-md hover:bg-gray-800 flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {t('uploadImages')}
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
            onClick={buildCatalogFromFolder}
            className="px-3 py-1.5 text-sm border border-gray-900 bg-gray-900 text-white rounded-md hover:bg-gray-800 flex items-center gap-1.5"
            title="Build a catalog from this folder — synthesizes products from these images (subfolders → categories)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
            </svg>
            Build catalog from folder
          </button>
          <button
            onClick={() => setShowPixabay(true)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-700 flex items-center gap-1.5"
            title="Search Pixabay — mood & background images"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span>Search Pixabay</span>
            <span style={{ fontSize: 10, color: 'var(--fg-4)', marginLeft: 2 }}>· mood &amp; bg</span>
          </button>
          <button
            onClick={() => handleRenameFolder(currentFolderId)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-600"
          >
            {t('rename')}
          </button>
          <button
            onClick={() => handleRemoveFolder(currentFolderId)}
            className="px-3 py-1.5 text-sm border border-red-200 text-red-600 rounded-md hover:bg-red-50"
          >
            {t('delete')}
          </button>
          {displayImages.length > 0 && !selectMode && (
            <button
              onClick={handleAutoLinkSkus}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1.5 ml-auto"
              title="Match images to products by filename → SKU (0 credits)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              Auto-link SKUs
            </button>
          )}
          {displayImages.length > 0 && !selectMode && (
            <button
              onClick={() => setSelectMode(true)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1.5"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 11 12 14 22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
              {t('selectMode')}
            </button>
          )}
        </div>
      )}

      {/* Root-level actions: Upload + Pixabay are always reachable so an
          empty/new user can add images without first creating a folder
          manually. Default targets are auto-created on first use ("Uploads"
          for raw uploads, "Mood & Backgrounds" for Pixabay) — same
          ensureFolder pattern that CanvasContextMenu uses from Design view. */}
      {!currentFolderId && (
        <>
          <div className="mb-3 flex items-center gap-2 flex-wrap">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 text-sm bg-gray-900 text-white rounded-md hover:bg-gray-800 flex items-center gap-1.5"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              {t('uploadImages')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const files = e.target.files;
                if (!files || files.length === 0) return;
                const fid = ensureFolder(folders, addFolder, 'Uploads');
                handleFileUpload(files, fid);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => setShowPixabay(true)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-700 flex items-center gap-1.5"
              title="Search Pixabay — mood & background images"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>Search Pixabay</span>
              <span style={{ fontSize: 10, color: 'var(--fg-4)', marginLeft: 2 }}>· mood &amp; bg</span>
            </button>
          </div>
          <div className="mb-4 text-sm text-gray-400 flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {t('dragDropHint')}
          </div>
        </>
      )}

      {/* Folders grid */}
      {displayFolders.length > 0 && (
        <div className="mb-6">
          {currentFolderId && (
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{t('foldersLabel')}</h3>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {displayFolders.map((folder) => (
              <FolderCard key={folder.id} folder={folder} onClick={onNavigate} onContextMenu={(id, pos) => setContextMenu({ folderId: id, position: pos })} />
            ))}
          </div>
        </div>
      )}

      {/* Bulk selection toolbar */}
      {selectMode && displayImages.length > 0 && (
        <div className="mb-4 bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium text-gray-700">
            {t('selected', selectedImages.size)}
          </span>
          {!isTrashView && (
            <>
              <RoleSelect
                value={bulkRole}
                onChange={setBulkRole}
                className="text-sm border border-gray-300 rounded-md px-2 py-1 bg-white focus:ring-1 focus:ring-gray-400 outline-none"
              />
              <button
                onClick={handleBulkAssignRole}
                disabled={!bulkRole || selectedImages.size === 0}
                className="px-3 py-1 text-sm bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('assignRole')}
              </button>
              <button
                onClick={() => setShowMoveToPicker(true)}
                disabled={selectedImages.size === 0}
                className="px-3 py-1 text-sm border border-gray-300 text-gray-700 rounded-md hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('bulkMove')}
              </button>
              <button
                onClick={handleBulkDownload}
                disabled={selectedImages.size === 0}
                className="px-3 py-1 text-sm border border-gray-300 text-gray-700 rounded-md hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('bulkDownload')}
              </button>
              <button
                onClick={handleBulkStudioBackdrop}
                disabled={selectedImages.size === 0 || !!bulkStudio}
                className="px-3 py-1 text-sm border border-indigo-300 text-indigo-700 rounded-md hover:bg-indigo-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                title={t('studioBackdrop')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M12 3l1.9 4.3L18 9l-4.1 1.7L12 15l-1.9-4.3L6 9l4.1-1.7L12 3z" /></svg>
                {bulkStudio ? t('enhancingBatch', bulkStudio.done, bulkStudio.total) : t('studioBackdrop')}
              </button>
            </>
          )}
          {isTrashView && (
            <button
              onClick={handleBulkRestore}
              disabled={selectedImages.size === 0}
              className="px-3 py-1 text-sm bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t('restore')}
            </button>
          )}
          <button
            onClick={handleBulkDelete}
            disabled={selectedImages.size === 0}
            className={`px-3 py-1 text-sm rounded-md border ${
              confirmingBulkDelete
                ? 'bg-red-600 text-white border-red-600 hover:bg-red-700'
                : 'border-red-200 text-red-700 hover:bg-red-50'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {confirmingBulkDelete
              ? t('bulkDeleteConfirm', selectedImages.size)
              : (isTrashView ? t('deleteForever') : t('bulkDelete'))}
          </button>
          <button
            onClick={() => setSelectedImages(new Set(displayImages.map((img) => img.id)))}
            className="px-3 py-1 text-sm border border-gray-300 text-gray-700 rounded-md hover:bg-gray-100"
          >
            {t('selectAll')}
          </button>
          <button
            onClick={() => setSelectedImages(new Set())}
            className="px-3 py-1 text-sm border border-gray-300 text-gray-700 rounded-md hover:bg-gray-100"
          >
            {t('deselectAll')}
          </button>
          <button
            onClick={() => { handleCancelSelect(); setConfirmingBulkDelete(false); }}
            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 ml-auto"
          >
            {t('cancel')}
          </button>
        </div>
      )}

      {/* Images grid */}
      {displayImages.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            {t('imagesCount', displayImages.length)}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {displayImages.map((image) => (
              <ImageCard
                key={image.id}
                image={image}
                folderId={image._folderId || currentFolderId}
                onPreview={onPreview}
                onRemove={isTrashView ? handlePermanentDelete : handleSoftDelete}
                onRestore={handleRestore}
                isTrash={isTrashView}
                onContextMenu={(img, pos) => setImageContextMenu({ image: img, folderId: image._folderId || currentFolderId, position: pos })}
                isSelecting={selectMode}
                isSelected={selectedImages.has(image.id)}
                onToggleSelect={toggleImageSelection}
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty state — global search returned no hits */}
      {isGlobalSearch && displayImages.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-gray-300 mb-3">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <p className="text-sm text-gray-500">{t('noRowsMatch')}</p>
          <p className="text-xs text-gray-400 mt-1 max-w-xs">{t('searchAcrossFolders')}</p>
        </div>
      )}

      {/* Empty state — Trash is empty */}
      {isTrashView && displayImages.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="text-gray-300 mb-3">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" /><path d="M14 11v6" />
          </svg>
          <h3 className="text-base font-semibold text-gray-700 mb-1">{t('trashEmpty')}</h3>
          <p className="text-sm text-gray-400 max-w-xs">{t('trashEmptyDesc')}</p>
        </div>
      )}

      {/* Empty state — root level (no folders, no active search) */}
      {!isTrashView && !isGlobalSearch && !currentFolderId && displayFolders.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" className="text-gray-300 mb-4">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="8.5" cy="13.5" r="1.5" stroke="currentColor" strokeWidth="1.3" />
            <polyline points="21 17 16 12 9 19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h3 className="text-base font-semibold text-gray-700 mb-1">{t('noFoldersYet')}</h3>
          <p className="text-sm text-gray-400 mb-4 max-w-xs text-center">{t('noFoldersDesc')}</p>
          <button
            onClick={async () => {
              const name = await askText({ title: t('newRootFolderPrompt'), confirmLabel: t('askCreateFolder') });
              if (name) addFolder(null, name);
            }}
            className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 font-medium flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" />
              <line x1="9" y1="14" x2="15" y2="14" />
            </svg>
            {t('createFolder')}
          </button>
        </div>
      )}

      {/* Empty state — inside a folder (no images, no subfolders) */}
      {!isTrashView && currentFolderId && displayFolders.length === 0 && displayImages.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" className="text-gray-300 mb-4" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" />
            <circle cx="8.5" cy="8.5" r="1.5" stroke="currentColor" />
            <polyline points="21 15 16 10 5 21" stroke="currentColor" />
          </svg>
          <h3 className="text-base font-semibold text-gray-700 mb-1">{t('noImagesInFolder')}</h3>
          <p className="text-sm text-gray-400 mb-4 max-w-xs text-center">{t('noImagesInFolderDesc')}</p>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 font-medium flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {t('uploadImages')}
          </button>
        </div>
      )}

      {/* Type assignment wizard after folder import */}
      {importedFolderIds && (
        <TypeAssignmentWizard
          folderIds={importedFolderIds}
          onDone={() => {
            const folderIds = importedFolderIds;
            setImportedFolderIds(null);
            // After folder types are set, offer AI analysis if key exists
            if (hasAiKey()) {
              setPendingAiFolderIds(folderIds);
            }
          }}
        />
      )}

      {/* Tag images prompt after folder import wizard */}
      {pendingAiFolderIds && (() => {
        function collectAndOpenDialog(useAi) {
          const allFolders = useImageStore.getState().folders;
          const allImages = [];
          for (const fid of pendingAiFolderIds) {
            const folder = findFolder(allFolders, fid);
            if (folder) allImages.push(...collectAllImages(folder));
          }
          if (allImages.length > 0) {
            const filesForDialog = allImages.map((img) => ({
              base64: img.src,
              fileName: img.name,
              imageId: img.id,
              folderId: img._folderId,
            }));
            setAiDialogFiles(filesForDialog);
            setAiDialogFolderId(pendingAiFolderIds[0]);
            if (!useAi) setAiSkipMode(true);
          }
          setPendingAiFolderIds(null);
        }
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="bg-white rounded-xl shadow-xl p-6 max-w-md mx-4 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-gray-50 flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800">{t('aiReview')}</h3>
              <p className="text-sm text-gray-500">{t('aiAnalyzePrompt')}</p>
              <div className="flex flex-col gap-2">
                {hasAiKey() && (
                  <button
                    onClick={() => collectAndOpenDialog(true)}
                    className="w-full px-4 py-2.5 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 font-medium"
                  >
                    {t('aiAnalyze')}
                  </button>
                )}
                <button
                  onClick={() => collectAndOpenDialog(false)}
                  className="w-full px-4 py-2.5 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                >
                  {t('selectMode')} — {t('editTags')}
                </button>
                <button
                  onClick={() => setPendingAiFolderIds(null)}
                  className="w-full px-4 py-2 text-sm text-gray-400 hover:text-gray-600"
                >
                  {t('aiSkip')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Folder context menu */}
      {contextMenu && (
        <FolderContextMenu
          folderId={contextMenu.folderId}
          position={contextMenu.position}
          onClose={() => setContextMenu(null)}
          onNavigate={(id) => { setContextMenu(null); onNavigate(id); }}
        />
      )}

      {/* Image context menu */}
      {imageContextMenu && (
        <ImageContextMenu
          image={imageContextMenu.image}
          folderId={imageContextMenu.folderId}
          position={imageContextMenu.position}
          onClose={() => setImageContextMenu(null)}
          onPreview={(img) => { setImageContextMenu(null); onPreview(img); }}
        />
      )}

      {/* AI analysis prompt */}
      {aiPromptFiles && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm mx-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-gray-800 flex items-center justify-center mx-auto mb-4">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.58-3.25 3.93" />
                <path d="M8.24 4.47A4 4 0 0 1 12 2" />
                <circle cx="12" cy="12" r="3" />
                <path d="M17.66 17.66A8 8 0 1 1 6.34 6.34" />
                <path d="M12 22a8 8 0 0 0 5.66-2.34" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-gray-900 mb-1">{t('aiAnalyze')}</h3>
            <p className="text-sm text-gray-500 mb-5">{t('aiAnalyzePrompt')}</p>
            <p className="text-xs text-gray-400 mb-5">{aiPromptFiles.length} {t('images').toLowerCase()}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={handleAiPromptNo}
                className="px-5 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                {t('aiSkip')}
              </button>
              <button
                onClick={handleAiPromptYes}
                className="px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-gray-700 to-violet-600 rounded-lg hover:from-gray-800 hover:to-violet-700 shadow-sm transition-all"
              >
                {t('aiAnalyzeConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI analysis dialog */}
      {aiDialogFiles && (
        <AiAnalysisDialog
          images={aiDialogFiles}
          context={getProductData()}
          folderName={currentFolder?.name || ''}
          skipAi={aiSkipMode}
          onApply={(results) => { setAiSkipMode(false); handleAiApply(results); }}
          onClose={() => { setAiSkipMode(false); handleAiDialogClose(); }}
        />
      )}

      {/* Move-to folder picker */}
      {showMoveToPicker && (
        <FolderPickerModal
          folders={folders}
          excludeIds={selectedImages}
          currentFolderId={currentFolderId}
          onPick={handleBulkMove}
          onClose={() => setShowMoveToPicker(false)}
          t={t}
        />
      )}

      {/* Pixabay search — mood/background/decorative imagery, never product photos.
          Picks always land in the canonical "Catalog Assets" folder (auto-typed
          as 'catalog' so CatalogAssetsPanel in the Design view surfaces them
          automatically). User can rearrange folders later if desired. */}
      {showPixabay && (
        <PixabaySearchModal
          mode="library"
          onClose={() => setShowPixabay(false)}
          onPick={(payload) => {
            const target = currentFolderId
              || ensureFolder(folders, addFolder, 'Catalog Assets', { types: ['catalog'], setFolderTypes });
            const cat = payload.category || 'mood';
            addImage(target, {
              name: payload.name,
              src: payload.src,
              source: payload.source,
              sourceId: payload.sourceId,
              fetchedAt: payload.fetchedAt,
              naturalWidth: payload.width,
              naturalHeight: payload.height,
              tags: { roles: [], skus: [], categories: [], tags: [cat], autoTagged: false },
            });
          }}
        />
      )}
    </div>
  );
}

function FolderPickerModal({ folders, currentFolderId, onPick, onClose, t }) {
  function FolderRow({ folder, depth }) {
    const isCurrent = folder.id === currentFolderId;
    return (
      <>
        <button
          onClick={() => !isCurrent && onPick(folder.id)}
          disabled={isCurrent}
          className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${
            isCurrent ? '' : 'cursor-pointer'
          }`}
          style={{ paddingLeft: `${12 + depth * 16}px` }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-gray-400 flex-shrink-0">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
          <span className="truncate">{folder.name}</span>
          {isCurrent && <span className="text-[10px] text-gray-400 ml-auto">{t('selected', '✓')}</span>}
        </button>
        {folder.children?.map((c) => <FolderRow key={c.id} folder={c} depth={depth + 1} />)}
      </>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[70vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">{t('moveToFolder')}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {folders.length === 0 ? (
            <p className="text-sm text-gray-400 italic text-center py-8">{t('noFoldersYet')}</p>
          ) : (
            folders.map((f) => <FolderRow key={f.id} folder={f} depth={0} />)
          )}
        </div>
      </div>
    </div>
  );
}
