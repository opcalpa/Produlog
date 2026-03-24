import useImageStore from '../../store/useImageStore';

function collectFoldersByType(folders, type) {
  let result = [];
  for (const f of folders) {
    if (f.types?.includes(type)) result.push(f);
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, type));
  }
  return result;
}

function collectImages(folder) {
  let imgs = [...folder.images];
  for (const c of folder.children) imgs = imgs.concat(collectImages(c));
  return imgs;
}

export default function CatalogAssetsPanel() {
  const folders = useImageStore((s) => s.folders);
  const catalogFolders = collectFoldersByType(folders, 'catalog');

  const allImages = catalogFolders.flatMap((f) => collectImages(f));

  if (allImages.length === 0) {
    return (
      <div className="text-xs text-gray-400 space-y-2">
        <p>No catalog assets yet.</p>
        <p className="text-2xs">
          Go to <strong>Images</strong> and set folder type to <strong>Catalog Assets</strong> to make backgrounds, banners and logos available here.
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-2xs text-gray-400 mb-2">
        Drag these onto catalog pages as backgrounds or decorative elements.
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {allImages.slice(0, 20).map((img) => (
          <div
            key={img.id}
            className="aspect-square rounded-lg border border-gray-100 overflow-hidden cursor-pointer hover:ring-2 hover:ring-indigo-300 transition-all"
            title={img.name}
          >
            <img src={img.src} alt={img.name} className="w-full h-full object-cover" />
          </div>
        ))}
      </div>
      {allImages.length > 20 && (
        <p className="text-2xs text-gray-400 mt-1.5 text-center">
          +{allImages.length - 20} more in Images library
        </p>
      )}
    </div>
  );
}
