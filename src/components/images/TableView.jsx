import { useState, useMemo } from 'react';
import useImageStore from '../../store/useImageStore';
import { SkuBadge, CategoryBadge, RoleBadge } from './TagBadge';
import FolderContextMenu from './FolderContextMenu';
import ImageContextMenu from './ImageContextMenu';
import { useT } from '../../i18n/useI18n';
import LibraryImg from './LibraryImg';

function flattenFolders(folders, depth = 0, parentPath = '') {
  let result = [];
  for (const f of folders) {
    const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
    result.push({ ...f, depth, path });
    if (f.children.length > 0) {
      result = result.concat(flattenFolders(f.children, depth + 1, path));
    }
  }
  return result;
}

function FolderRow({ folder, depth, expanded, onToggle, onPreview, onRemoveImage, onFolderContextMenu, onImageContextMenu }) {
  const t = useT();
  // Trashed images live in Trash only, never in the folder rows.
  const images = folder.images.filter((img) => !img.deletedAt);
  const hasContent = images.length > 0 || folder.children.length > 0;
  const imageCount = images.length;
  const defaults = folder.defaults || { roles: [], skus: [], categories: [], tags: [] };

  return (
    <>
      {/* Folder header row */}
      <tr
        className="border-b border-gray-100 hover:bg-gray-50/50"
        onContextMenu={(e) => {
          e.preventDefault();
          onFolderContextMenu?.(folder.id, { x: e.clientX, y: e.clientY });
        }}
      >
        <td className="py-2 px-3" style={{ paddingLeft: `${depth * 24 + 12}px` }}>
          <button
            onClick={() => onToggle(folder.id)}
            className="flex items-center gap-2 text-[13px] font-medium text-gray-800 w-full"
          >
            {hasContent ? (
              <svg
                width="14" height="14" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="2"
                className={`transition-transform flex-shrink-0 ${expanded ? 'rotate-90' : ''}`}
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            ) : (
              <span className="w-3.5" />
            )}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-gray-400 flex-shrink-0">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span>{folder.name}</span>
          </button>
        </td>
        <td className="py-2 px-3">
          <div className="flex flex-wrap gap-1">
            {defaults.roles.length > 0
              ? defaults.roles.map((r) => <RoleBadge key={r} role={r} size="xs" />)
              : <span className="text-2xs text-gray-300 italic">—</span>}
          </div>
        </td>
        <td className="py-2 px-3 text-xs text-gray-400">{folder.path}</td>
        <td className="py-2 px-3">
          <div className="flex flex-wrap gap-1">
            {defaults.categories.map((c) => <CategoryBadge key={c} category={c} size="xs" />)}
          </div>
        </td>
        <td className="py-2 px-3 text-xs text-gray-500 text-right">{imageCount}</td>
        <td className="py-2 px-3" />
      </tr>

      {/* Image rows */}
      {expanded &&
        images.map((image) => {
          const tags = image.tags || {};
          return (
            <tr
              key={image.id}
              className="border-b border-gray-50 hover:bg-gray-50/30"
              onContextMenu={(e) => {
                e.preventDefault();
                onImageContextMenu?.({ ...image, folderId: folder.id }, { x: e.clientX, y: e.clientY });
              }}
            >
              <td className="py-1.5 px-3" style={{ paddingLeft: `${(depth + 1) * 24 + 12}px` }}>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => onPreview(image)}
                    className="flex-shrink-0 w-10 h-10 rounded-lg border border-gray-100 overflow-hidden hover:ring-2 hover:ring-gray-300 transition-all cursor-pointer"
                  >
                    <LibraryImg compact src={image.src} alt={image.name} className="w-full h-full object-cover" />
                  </button>
                  <span className="text-xs text-gray-700 truncate">{image.name}</span>
                  {image.linked && (
                    <span className="text-[10px] flex-shrink-0" title={t('libLinkedFromWeb')}>🔗</span>
                  )}
                </div>
              </td>
              <td className="py-1.5 px-3">
                <div className="flex flex-wrap gap-1">
                  {(tags.roles || []).map((r) => <RoleBadge key={r} role={r} size="xs" />)}
                </div>
              </td>
              <td className="py-1.5 px-3 text-xs text-gray-400">{folder.path}</td>
              <td className="py-1.5 px-3">
                <div className="flex flex-wrap gap-1">
                  {(tags.skus || []).map((s) => <SkuBadge key={s} sku={s} size="xs" />)}
                  {(tags.categories || []).map((c) => <CategoryBadge key={c} category={c} size="xs" />)}
                </div>
              </td>
              <td className="py-1.5 px-3" />
              <td className="py-1.5 px-3 text-right">
                <button
                  onClick={() => onRemoveImage(image.id)}
                  className="text-gray-300 hover:text-red-500 transition-colors"
                  title="Remove"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              </td>
            </tr>
          );
        })}
    </>
  );
}

export default function TableView({ onPreview }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const removeImage = useImageStore((s) => s.removeImage);
  const [folderCtx, setFolderCtx] = useState(null);
  const [imageCtx, setImageCtx] = useState(null);
  const [expanded, setExpanded] = useState(() => {
    const initial = {};
    folders.forEach((f) => { initial[f.id] = true; });
    return initial;
  });

  const flatFolders = useMemo(() => flattenFolders(folders), [folders]);

  function toggleFolder(id) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function expandAll() {
    const all = {};
    flatFolders.forEach((f) => { all[f.id] = true; });
    setExpanded(all);
  }

  function collapseAll() {
    setExpanded({});
  }

  function isVisible(folder) {
    if (folder.depth === 0) return true;
    const parts = folder.path.split(' / ');
    let current = folders;
    for (let i = 0; i < parts.length - 1; i++) {
      const parent = current.find((f) => f.name === parts[i]);
      if (!parent || !expanded[parent.id]) return false;
      current = parent.children;
    }
    return true;
  }

  const visibleFolders = flatFolders.filter(isVisible);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <button onClick={expandAll} className="text-xs text-gray-900 hover:underline">
          {t('libExpandAll')}
        </button>
        <span className="text-gray-300">|</span>
        <button onClick={collapseAll} className="text-xs text-gray-900 hover:underline">
          {t('libCollapseAll')}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider">Name</th>
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider w-44">Role</th>
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider">Path</th>
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider w-44">Links</th>
              <th className="text-right py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider w-16">Img</th>
              <th className="py-2.5 px-3 w-10" />
            </tr>
          </thead>
          <tbody>
            {visibleFolders.map((folder) => (
              <FolderRow
                key={folder.id}
                folder={folder}
                depth={folder.depth}
                expanded={!!expanded[folder.id]}
                onToggle={toggleFolder}
                onPreview={onPreview}
                onRemoveImage={removeImage}
                onFolderContextMenu={(id, pos) => setFolderCtx({ folderId: id, position: pos })}
                onImageContextMenu={(img, pos) => setImageCtx({ image: img, folderId: img.folderId, position: pos })}
              />
            ))}
          </tbody>
        </table>
      </div>

      {folderCtx && (
        <FolderContextMenu
          folderId={folderCtx.folderId}
          position={folderCtx.position}
          onClose={() => setFolderCtx(null)}
          onNavigate={() => setFolderCtx(null)}
        />
      )}
      {imageCtx && (
        <ImageContextMenu
          image={imageCtx.image}
          folderId={imageCtx.folderId}
          position={imageCtx.position}
          onClose={() => setImageCtx(null)}
          onPreview={(img) => { setImageCtx(null); onPreview(img); }}
        />
      )}
    </div>
  );
}
