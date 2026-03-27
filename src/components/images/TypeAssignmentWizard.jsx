import { useState } from 'react';
import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';
import RoleSelect from '../images/RoleSelect';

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

function guessRole(name) {
  const n = name.toLowerCase();
  if (/webshop|shop|e-handel|huvud|main|hero/i.test(n)) return 'main';
  if (/detalj|detail|closeup|close-up/i.test(n)) return 'detail';
  if (/packshot/i.test(n)) return 'packshot';
  if (/livsstil|lifestyle|miljö|miljo|lookbook/i.test(n)) return 'lifestyle';
  if (/variant|färg|color/i.test(n)) return 'variant';
  if (/vinkel|angle|sida|back/i.test(n)) return 'angle';
  if (/grupp|group|set/i.test(n)) return 'group';
  if (/kampanj|campaign|säsong|season/i.test(n)) return 'campaign';
  if (/logo|logotyp|brand|varumärke|ikon/i.test(n)) return 'logo';
  if (/banner|bakgrund|background|cover/i.test(n)) return 'banner';
  return null;
}

// Recursively build flat assignment list from folder tree
function buildAssignments(folder, depth = 0) {
  const guess = guessType(folder.name);
  const roleGuess = guessRole(folder.name);
  let list = [{
    id: folder.id,
    name: folder.name,
    type: guess || '',
    role: roleGuess || '',
    depth,
    childCount: folder.children.length,
    imageCount: folder.images.length,
  }];
  for (const child of folder.children) {
    list = list.concat(buildAssignments(child, depth + 1));
  }
  return list;
}

const typesWithLabels = Object.entries(FOLDER_TYPES);

export default function TypeAssignmentWizard({ folderIds, onDone }) {
  const folders = useImageStore((s) => s.folders);
  const updateFolderTypes = useImageStore((s) => s.updateFolderTypes);
  const updateFolderDefaultRole = useImageStore((s) => s.updateFolderDefaultRole);

  // Build recursive list from all imported root folders
  const [assignments, setAssignments] = useState(() => {
    let list = [];
    for (const id of folderIds) {
      const folder = findFolder(folders, id);
      if (folder) list = list.concat(buildAssignments(folder));
    }
    return list;
  });

  const [expanded, setExpanded] = useState(() => {
    // Auto-expand root folders
    return new Set(folderIds);
  });

  function toggleExpand(id) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function setType(id, type) {
    setAssignments((prev) => prev.map((a) => a.id === id ? { ...a, type } : a));
  }

  function setRole(id, role) {
    setAssignments((prev) => prev.map((a) => a.id === id ? { ...a, role } : a));
  }

  function applyToAllChildren(parentId, type) {
    const folder = findFolder(useImageStore.getState().folders, parentId);
    if (!folder) return;
    const allIds = new Set();
    function collect(f) { allIds.add(f.id); f.children.forEach(collect); }
    folder.children.forEach(collect);
    setAssignments((prev) => prev.map((a) => allIds.has(a.id) ? { ...a, type } : a));
  }

  function handleApply() {
    for (const a of assignments) {
      if (a.type) updateFolderTypes(a.id, [a.type]);
      if (a.role) updateFolderDefaultRole(a.id, a.role);
    }
    onDone();
  }

  // Determine which rows are visible (based on expanded state)
  function isVisible(assignment, idx) {
    if (assignment.depth === 0) return true;
    // Walk backwards to find parent
    for (let i = idx - 1; i >= 0; i--) {
      if (assignments[i].depth < assignment.depth) {
        // This is the immediate parent
        if (!expanded.has(assignments[i].id)) return false;
        // Check parent's visibility recursively
        return isVisible(assignments[i], i);
      }
    }
    return true;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onDone} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Assign Image Types</h2>
          <p className="text-sm text-gray-500 mt-1">
            Set the type for each folder. This determines where images appear in your tables and catalog.
          </p>
        </div>

        {/* Column headers */}
        <div className="flex items-center px-6 py-2 border-b border-gray-50 text-2xs uppercase tracking-wider text-gray-400 font-semibold">
          <div className="flex-1">Mapp</div>
          <div className="w-40">Kategori</div>
          <div className="w-40 ml-2">Standardroll</div>
        </div>

        {/* Folder tree */}
        <div className="flex-1 overflow-y-auto">
          {assignments.map((a, idx) => {
            if (!isVisible(a, idx)) return null;
            const hasChildren = a.childCount > 0;
            const isExpanded = expanded.has(a.id);

            return (
              <div
                key={a.id}
                className="flex items-center px-6 py-2 hover:bg-gray-50/50 transition-colors border-b border-gray-50"
                style={{ paddingLeft: `${24 + a.depth * 24}px` }}
              >
                {/* Expand/collapse + name */}
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  {hasChildren ? (
                    <button onClick={() => toggleExpand(a.id)} className="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-gray-600 shrink-0">
                      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" className={`transition-transform duration-150 ${isExpanded ? '' : '-rotate-90'}`}>
                        <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  ) : (
                    <div className="w-5" />
                  )}
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-indigo-400 shrink-0">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  <div className="min-w-0">
                    <span className="text-[13px] font-medium text-gray-800 truncate block">{a.name}</span>
                    {(a.imageCount > 0 || a.childCount > 0) && (
                      <span className="text-2xs text-gray-400">
                        {a.imageCount > 0 && `${a.imageCount} img`}
                        {a.imageCount > 0 && a.childCount > 0 && ' · '}
                        {a.childCount > 0 && `${a.childCount} sub`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Type selector */}
                <div className="w-40 flex items-center gap-1">
                  <select
                    value={a.type}
                    onChange={(e) => setType(a.id, e.target.value)}
                    className={`flex-1 border rounded-lg px-2 py-1.5 text-xs outline-none transition-colors ${
                      a.type ? 'border-indigo-200 bg-indigo-50/50 text-gray-800' : 'border-gray-200 text-gray-400'
                    } focus:border-indigo-300`}
                  >
                    <option value="">—</option>
                    {typesWithLabels.map(([key, { label }]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                  {hasChildren && a.type && (
                    <button
                      onClick={() => applyToAllChildren(a.id, a.type)}
                      className="text-2xs text-indigo-500 hover:text-indigo-700 whitespace-nowrap px-1 py-1 rounded hover:bg-indigo-50 transition-colors"
                      title={`Applicera på alla undermappar`}
                    >
                      ↓
                    </button>
                  )}
                </div>

                {/* Role selector */}
                <div className="w-40 ml-2">
                  <RoleSelect
                    value={a.role}
                    onChange={(val) => setRole(a.id, val)}
                    className={`w-full border rounded-lg px-2 py-1.5 text-xs outline-none transition-colors ${
                      a.role ? 'border-indigo-200 bg-indigo-50/50 text-gray-800' : 'border-gray-200 text-gray-400'
                    } focus:border-indigo-300`}
                  />
                </div>
              </div>
            );
          })}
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
            onClick={onDone}
            className="px-6 py-2.5 border border-gray-200 rounded-xl text-[13px] text-gray-500 hover:bg-gray-50 transition-colors"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
