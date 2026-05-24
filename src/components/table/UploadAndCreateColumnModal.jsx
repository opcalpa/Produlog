import { useState, useRef, useMemo, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS } from '../../utils/imageAnalyzer';
import { useT } from '../../i18n/useI18n';

// Flatten folders tree to a flat list with indent depth for the dropdown.
function flattenFolders(folders, depth = 0, out = []) {
  for (const f of folders) {
    out.push({ id: f.id, name: f.name, depth });
    if (f.children?.length) flattenFolders(f.children, depth + 1, out);
  }
  return out;
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export default function UploadAndCreateColumnModal({ onClose, initialFiles = null }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const addFolder = useImageStore((s) => s.addFolder);
  const addImage = useImageStore((s) => s.addImage);
  const addTypedColumn = useTableStore((s) => s.addTypedColumn);

  const [files, setFiles] = useState(initialFiles ? Array.from(initialFiles) : []);
  const [folderMode, setFolderMode] = useState('new'); // 'new' | 'existing'
  const [newFolderName, setNewFolderName] = useState('');
  const [existingFolderId, setExistingFolderId] = useState('');
  const [roleKey, setRoleKey] = useState('main');
  const [columnName, setColumnName] = useState('');
  const [columnNameTouched, setColumnNameTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const flatFolders = useMemo(() => flattenFolders(folders), [folders]);
  const roleLabel = IMAGE_ROLES[roleKey] ? t(IMAGE_ROLES[roleKey].labelKey) : roleKey;

  // Auto-suggest column name from folder + role
  useEffect(() => {
    if (columnNameTouched) return;
    const folderLabel = folderMode === 'new'
      ? (newFolderName || 'Images')
      : (flatFolders.find((f) => f.id === existingFolderId)?.name || 'Images');
    setColumnName(`${folderLabel} (${roleLabel})`);
  }, [folderMode, newFolderName, existingFolderId, roleLabel, columnNameTouched, flatFolders]);

  const canSave = !busy && files.length > 0 && (
    (folderMode === 'new' && newFolderName.trim().length > 0) ||
    (folderMode === 'existing' && existingFolderId)
  ) && columnName.trim().length > 0;

  function onFilesPicked(picked) {
    if (!picked) return;
    const imageFiles = Array.from(picked).filter((f) => f.type.startsWith('image/'));
    setFiles((prev) => [...prev, ...imageFiles]);
  }

  function removeFile(idx) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSave() {
    if (!canSave) return;
    setBusy(true);
    try {
      let targetFolderId = existingFolderId;
      if (folderMode === 'new') {
        targetFolderId = addFolder(null, newFolderName.trim());
      }
      // Read + add images sequentially (small UI; bulk-add could be added later).
      for (const file of files) {
        const src = await readFileAsDataURL(file);
        addImage(targetFolderId, {
          name: file.name,
          src,
          tags: { roles: [roleKey], skus: [], categories: [], tags: [], autoTagged: false },
        });
      }
      addTypedColumn(columnName.trim(), 'image-library', targetFolderId, roleKey);
      onClose();
    } catch (e) {
      console.error('Upload-and-create failed:', e);
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg"
        style={{
          background: 'var(--bg-2)',
          border: '1px solid var(--rule-2)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
      >
        <div
          className="flex items-center justify-between"
          style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)' }}
        >
          <h2
            className="pl-mono pl-caps"
            style={{ fontSize: 11, letterSpacing: '0.22em', color: 'var(--fg)', margin: 0 }}
          >
            Upload images &amp; create column
          </h2>
          <button
            onClick={onClose}
            style={{ color: 'var(--fg-3)', padding: 4, background: 'transparent', border: 'none', cursor: 'pointer' }}
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Files */}
          <div>
            <div className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.22em', color: 'var(--fg-3)', marginBottom: 8 }}>
              Files
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => { onFilesPicked(e.target.files); e.target.value = ''; }}
              style={{ display: 'none' }}
            />
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                onFilesPicked(e.dataTransfer.files);
              }}
              style={{
                cursor: 'pointer',
                padding: '24px 16px',
                textAlign: 'center',
                border: `1px dashed ${dragOver ? 'var(--accent)' : 'var(--rule-2)'}`,
                background: dragOver ? 'var(--accent-tint)' : 'var(--bg-3)',
                color: 'var(--fg-2)',
                fontSize: 13,
                transition: 'background 0.12s, border-color 0.12s',
              }}
            >
              {files.length === 0
                ? <>Drop images here, or <span style={{ color: 'var(--fg)', textDecoration: 'underline' }}>click to choose</span></>
                : <>{files.length} file{files.length === 1 ? '' : 's'} selected · click to add more</>}
            </div>
            {files.length > 0 && (
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {files.map((f, i) => (
                  <span
                    key={i}
                    className="pl-mono"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 8px',
                      background: 'var(--bg-3)',
                      border: '1px solid var(--rule)',
                      fontSize: 11,
                      color: 'var(--fg-2)',
                      maxWidth: 220,
                    }}
                    title={f.name}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                      style={{ background: 'transparent', border: 'none', color: 'var(--fg-3)', cursor: 'pointer', padding: 0, lineHeight: 1 }}
                      aria-label="Remove file"
                    >×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Folder destination */}
          <div>
            <div className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.22em', color: 'var(--fg-3)', marginBottom: 8 }}>
              Save to
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--fg)', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={folderMode === 'new'}
                  onChange={() => setFolderMode('new')}
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span>New folder</span>
              </label>
              {folderMode === 'new' && (
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name (e.g. SS27 Products)"
                  autoFocus
                  style={{
                    marginLeft: 26,
                    padding: '8px 10px',
                    background: 'var(--bg)',
                    color: 'var(--fg)',
                    border: '1px solid var(--rule-2)',
                    fontSize: 13,
                    outline: 'none',
                  }}
                />
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--fg)', cursor: flatFolders.length > 0 ? 'pointer' : 'not-allowed', opacity: flatFolders.length > 0 ? 1 : 0.4 }}>
                <input
                  type="radio"
                  checked={folderMode === 'existing'}
                  onChange={() => setFolderMode('existing')}
                  disabled={flatFolders.length === 0}
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span>Existing folder</span>
              </label>
              {folderMode === 'existing' && (
                <select
                  value={existingFolderId}
                  onChange={(e) => setExistingFolderId(e.target.value)}
                  style={{
                    marginLeft: 26,
                    padding: '8px 10px',
                    background: 'var(--bg)',
                    color: 'var(--fg)',
                    border: '1px solid var(--rule-2)',
                    fontSize: 13,
                    outline: 'none',
                  }}
                >
                  <option value="">Pick a folder…</option>
                  {flatFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {'  '.repeat(f.depth)}{f.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Role */}
          <div>
            <div className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.22em', color: 'var(--fg-3)', marginBottom: 8 }}>
              Image role
            </div>
            <select
              value={roleKey}
              onChange={(e) => setRoleKey(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                background: 'var(--bg)',
                color: 'var(--fg)',
                border: '1px solid var(--rule-2)',
                fontSize: 13,
                outline: 'none',
              }}
            >
              {IMAGE_ROLE_GROUPS.map((group) => (
                <optgroup key={group.key} label={t(group.labelKey)}>
                  {group.roles.map((k) => (
                    <option key={k} value={k}>{t(IMAGE_ROLES[k].labelKey)}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Column name */}
          <div>
            <div className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.22em', color: 'var(--fg-3)', marginBottom: 8 }}>
              Column name
            </div>
            <input
              type="text"
              value={columnName}
              onChange={(e) => { setColumnName(e.target.value); setColumnNameTouched(true); }}
              placeholder="Column name in table"
              style={{
                width: '100%',
                padding: '8px 10px',
                background: 'var(--bg)',
                color: 'var(--fg)',
                border: '1px solid var(--rule-2)',
                fontSize: 13,
                outline: 'none',
              }}
            />
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
            padding: '12px 18px',
            borderTop: '1px solid var(--rule)',
          }}
        >
          <button
            onClick={onClose}
            className="pl-mono pl-caps"
            style={{
              padding: '8px 14px',
              fontSize: 10,
              letterSpacing: '0.22em',
              background: 'transparent',
              color: 'var(--fg-3)',
              border: '1px solid var(--rule-2)',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="pl-mono pl-caps"
            style={{
              padding: '8px 16px',
              fontSize: 10,
              letterSpacing: '0.22em',
              background: canSave ? 'var(--accent)' : 'var(--bg-3)',
              color: canSave ? 'var(--bg)' : 'var(--fg-4)',
              border: '1px solid ' + (canSave ? 'var(--accent)' : 'var(--rule-2)'),
              cursor: canSave ? 'pointer' : 'not-allowed',
            }}
          >
            {busy ? 'Saving…' : `Save & create column`}
          </button>
        </div>
      </div>
    </div>
  );
}
