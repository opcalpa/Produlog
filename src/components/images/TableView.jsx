import { useState, useMemo, useRef, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { FOLDER_TYPES } from '../../store/useImageStore';
import TagBadge, { SkuBadge, CategoryBadge } from './TagBadge';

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

function FolderTypeSelector({ folderId, types = [] }) {
  const updateFolderTypes = useImageStore((s) => s.updateFolderTypes);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  function toggle(typeKey) {
    const next = types.includes(typeKey)
      ? types.filter((t) => t !== typeKey)
      : [...types, typeKey];
    updateFolderTypes(folderId, next);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="flex flex-wrap gap-1 min-h-[24px] items-center cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5 w-full"
      >
        {types.length > 0 ? (
          types.map((t) => {
            const config = FOLDER_TYPES[t];
            return config ? (
              <span key={t} className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${config.color}`}>
                {config.label}
              </span>
            ) : null;
          })
        ) : (
          <span className="text-xs text-gray-400 italic">Choose type...</span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl ring-1 ring-black/5 py-1 min-w-[180px] z-50">
          {Object.entries(FOLDER_TYPES).map(([key, { label, color }]) => (
            <label
              key={key}
              className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={types.includes(key)}
                onChange={() => toggle(key)}
                className="rounded"
              />
              <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${color}`}>{label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function FolderRow({ folder, depth, expanded, onToggle, onPreview, onRemoveImage }) {
  const hasContent = folder.images.length > 0 || folder.children.length > 0;
  const imageCount = folder.images.length;

  // Effective type for images in this folder
  const folderType = folder.types?.[0] || null;

  return (
    <>
      {/* Folder header row */}
      <tr className="border-b border-gray-100 hover:bg-gray-50/50">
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-indigo-400 flex-shrink-0">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span>{folder.name}</span>
          </button>
        </td>
        <td className="py-2 px-3">
          <FolderTypeSelector folderId={folder.id} types={folder.types || []} />
        </td>
        <td className="py-2 px-3 text-xs text-gray-400">{folder.path}</td>
        <td className="py-2 px-3">
          <div className="flex flex-wrap gap-1">
            {/* Product links show here for folder-level */}
          </div>
        </td>
        <td className="py-2 px-3 text-xs text-gray-500 text-right">{imageCount}</td>
        <td className="py-2 px-3" />
      </tr>

      {/* Image rows */}
      {expanded &&
        folder.images.map((image) => {
          const tags = image.tags || {};
          // Image inherits folder type if not individually overridden
          const effectiveType = (tags.type && tags.type !== 'uncategorized') ? tags.type : folderType;

          return (
            <tr key={image.id} className="border-b border-gray-50 hover:bg-gray-50/30">
              <td className="py-1.5 px-3" style={{ paddingLeft: `${(depth + 1) * 24 + 12}px` }}>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => onPreview(image)}
                    className="flex-shrink-0 w-10 h-10 rounded-lg border border-gray-100 overflow-hidden hover:ring-2 hover:ring-indigo-300 transition-all cursor-pointer"
                  >
                    <img src={image.src} alt={image.name} className="w-full h-full object-cover" />
                  </button>
                  <span className="text-xs text-gray-700 truncate">{image.name}</span>
                </div>
              </td>
              <td className="py-1.5 px-3">
                {effectiveType ? (
                  <TagBadge type={effectiveType} size="xs" />
                ) : (
                  <span className="text-2xs text-gray-300 italic">Inherited</span>
                )}
              </td>
              <td className="py-1.5 px-3 text-xs text-gray-400">{folder.path}</td>
              <td className="py-1.5 px-3">
                <div className="flex flex-wrap gap-1">
                  {tags.productSku && <SkuBadge sku={tags.productSku} size="xs" />}
                  {tags.productCategory && <CategoryBadge category={tags.productCategory} size="xs" />}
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
  const folders = useImageStore((s) => s.folders);
  const removeImage = useImageStore((s) => s.removeImage);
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
        <button onClick={expandAll} className="text-xs text-indigo-600 hover:underline">
          Expand all
        </button>
        <span className="text-gray-300">|</span>
        <button onClick={collapseAll} className="text-xs text-indigo-600 hover:underline">
          Collapse all
        </button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider">Name</th>
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider w-44">Type</th>
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider">Path</th>
              <th className="text-left py-2.5 px-3 text-2xs font-semibold text-gray-400 uppercase tracking-wider w-36">Links</th>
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
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
