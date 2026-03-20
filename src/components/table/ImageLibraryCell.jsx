import { useMemo } from 'react';
import useImageStore from '../../store/useImageStore';

// Collect all images from a folder and its children
function collectFromFolder(folder) {
  let result = [...folder.images];
  for (const child of folder.children) {
    result = result.concat(collectFromFolder(child));
  }
  return result;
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

export default function ImageLibraryCell({ matchValue, folderId, matchField = 'sku', onPreview }) {
  const folders = useImageStore((s) => s.folders);

  const matchedImage = useMemo(() => {
    if (!matchValue || !folderId) return null;
    const folder = findFolder(folders, folderId);
    if (!folder) return null;

    const allImages = collectFromFolder(folder);
    const valueLower = matchValue.toLowerCase();

    // Try exact tag match first
    for (const img of allImages) {
      if (!img.tags) continue;
      if (matchField === 'sku' && img.tags.productSku === matchValue) return img;
      if (matchField === 'category' && img.tags.productCategory === matchValue) return img;
    }

    // Fallback: fuzzy filename match
    for (const img of allImages) {
      const nameLower = img.name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]/g, ' ');
      if (nameLower.includes(valueLower) || valueLower.includes(nameLower)) return img;
    }

    return null;
  }, [folders, matchValue, folderId, matchField]);

  if (!matchValue) {
    return <span className="text-gray-300 text-xs">—</span>;
  }

  if (!matchedImage) {
    return (
      <div className="flex items-center justify-center w-10 h-10 bg-gray-50 rounded border border-dashed border-gray-200" title="Ingen bild kopplad">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
    );
  }

  return (
    <button
      onClick={() => onPreview?.(matchedImage)}
      className="flex-shrink-0 w-10 h-10 rounded border border-gray-200 overflow-hidden hover:ring-2 hover:ring-indigo-300 transition-all cursor-pointer"
      title={matchedImage.name}
    >
      <img
        src={matchedImage.src}
        alt={matchedImage.name}
        className="w-full h-full object-cover"
      />
    </button>
  );
}
