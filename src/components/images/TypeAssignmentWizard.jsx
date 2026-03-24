import { useState } from 'react';
import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';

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

function collectFolderIds(folder) {
  let ids = [folder.id];
  for (const child of folder.children) {
    ids = ids.concat(collectFolderIds(child));
  }
  return ids;
}

// Guess folder type from name
function guessType(name) {
  const n = name.toLowerCase();
  if (/produkt|product/i.test(n)) return 'product';
  if (/kategori|category/i.test(n)) return 'category';
  if (/katalog|catalog|asset/i.test(n)) return 'catalog';
  if (/inspir/i.test(n)) return 'inspiration';
  if (/livsstil|lifestyle|miljö/i.test(n)) return 'lifestyle';
  if (/kampanj|campaign/i.test(n)) return 'campaign';
  if (/logo|brand|varumärke/i.test(n)) return 'brand';
  if (/bakgrund|background/i.test(n)) return 'catalog';
  if (/webshop|shop|e-handel/i.test(n)) return 'product';
  return null;
}

export default function TypeAssignmentWizard({ folderIds, onDone }) {
  const folders = useImageStore((s) => s.folders);
  const updateFolderTypes = useImageStore((s) => s.updateFolderTypes);

  // Build folder list with initial type guesses
  const [assignments, setAssignments] = useState(() => {
    return folderIds.map((id) => {
      const folder = findFolder(folders, id);
      const guess = folder ? guessType(folder.name) : null;
      return {
        id,
        name: folder?.name || id,
        type: guess || '',
        applyToChildren: true,
        childCount: folder ? folder.children.length : 0,
        imageCount: folder ? folder.images.length : 0,
      };
    });
  });

  function setType(id, type) {
    setAssignments((prev) => prev.map((a) => a.id === id ? { ...a, type } : a));
  }

  function setApplyToChildren(id, val) {
    setAssignments((prev) => prev.map((a) => a.id === id ? { ...a, applyToChildren: val } : a));
  }

  function handleApply() {
    for (const a of assignments) {
      if (!a.type) continue;
      const folder = findFolder(useImageStore.getState().folders, a.id);
      if (!folder) continue;

      updateFolderTypes(a.id, [a.type]);

      if (a.applyToChildren && folder.children.length > 0) {
        const childIds = collectFolderIds(folder).filter((cid) => cid !== a.id);
        childIds.forEach((cid) => updateFolderTypes(cid, [a.type]));
      }
    }
    onDone();
  }

  function handleSkip() {
    onDone();
  }

  const typesWithLabels = Object.entries(FOLDER_TYPES);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={handleSkip} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Assign Image Types</h2>
          <p className="text-sm text-gray-500 mt-1">
            Choose what type of images each folder contains. This helps Produlog show them in the right places.
          </p>
        </div>

        {/* Folder list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {assignments.map((a) => (
            <div key={a.id} className="bg-gray-50 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-indigo-400 shrink-0">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  <div className="min-w-0">
                    <span className="text-[13px] font-medium text-gray-800 block truncate">{a.name}</span>
                    <span className="text-2xs text-gray-400">
                      {a.imageCount > 0 && `${a.imageCount} images`}
                      {a.childCount > 0 && a.imageCount > 0 && ' · '}
                      {a.childCount > 0 && `${a.childCount} subfolders`}
                    </span>
                  </div>
                </div>
              </div>

              <select
                value={a.type}
                onChange={(e) => setType(a.id, e.target.value)}
                className={`w-full border rounded-lg px-3 py-2 text-[13px] outline-none transition-colors ${
                  a.type
                    ? 'border-indigo-200 bg-indigo-50/50 text-gray-800'
                    : 'border-gray-200 text-gray-400'
                } focus:border-indigo-300 focus:ring-1 focus:ring-indigo-100`}
              >
                <option value="">Unassigned — choose type...</option>
                {typesWithLabels.map(([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>

              {a.childCount > 0 && a.type && (
                <label className="flex items-center gap-2 text-xs text-gray-500 pl-1">
                  <input
                    type="checkbox"
                    checked={a.applyToChildren}
                    onChange={(e) => setApplyToChildren(a.id, e.target.checked)}
                    className="rounded"
                  />
                  Apply to all {a.childCount} subfolder{a.childCount > 1 ? 's' : ''}
                </label>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 flex gap-3">
          <button
            onClick={handleApply}
            className="flex-1 bg-gray-900 text-white py-2.5 rounded-xl text-[13px] font-medium hover:bg-gray-800 transition-colors"
          >
            Apply Types
          </button>
          <button
            onClick={handleSkip}
            className="px-6 py-2.5 border border-gray-200 rounded-xl text-[13px] text-gray-500 hover:bg-gray-50 transition-colors"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
