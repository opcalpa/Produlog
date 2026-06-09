import { useEffect, useMemo, useRef, useState } from 'react';
import useTableStore from '../../store/useTableStore';
import StockImagePicker from '../catalog/StockImagePicker';
import { useT } from '../../i18n/useI18n';
import { deriveCollections } from '../../utils/deriveCollections';

// Multi-Collection Fas 1 — the auto-derived Collections table, stacked under the
// Categories table on the data page. Deliberately mirrors CategoryTable's module
// band + grid styling + inline edit + image cell so the two read as sibling
// modules. Trimmed vs categories: no "Type" column (collections have a single
// role) and no extra-columns "+", which keeps the core Name / Products /
// Description / Image structure the user asked for. The per-collection metadata
// lives in collection{Images,Descriptions} (keyed by name) — the same slices
// Fas 2's per-collection intro pages will read.
export default function CollectionsTable({ hideTitle = false, compact = false, selectedKey = null, onSelect }) {
  const t = useT();
  const { headers, rows, collectionImages, updateCollectionImage, collectionDescriptions, updateCollectionDescription, renameCollectionValue } =
    useTableStore();
  const headCls = compact ? 'px-2 py-1' : 'px-3 py-2';
  const [collapsed, setCollapsed] = useState(false);

  const collections = useMemo(() => deriveCollections(headers, rows), [headers, rows]);

  if (collections.length === 0) return null;

  return (
    <div id="collection-images" className="pl-data-grid scroll-mt-4">
      {!hideTitle && (
        <div className="flex items-center gap-2" style={{ background: 'var(--bg-2)', borderTop: '1px solid var(--rule)', borderBottom: collapsed ? 0 : '1px solid var(--rule)', padding: '0 14px', minHeight: 42 }}>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="flex items-center gap-2 cursor-pointer select-none"
            style={{ background: 'transparent', border: 0, padding: 0, color: 'inherit' }}
            title={collapsed ? t('expandTable') : t('collapseTable')}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 120ms' }}><polyline points="6 9 12 15 18 9" /></svg>
            <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>collections / {collections.length}</span>
          </button>
          <span className="relative group/info" style={{ display: 'inline-flex' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2" className="cursor-help" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
            <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-1.5 text-[11px] rounded-lg opacity-0 pointer-events-none group-hover/info:opacity-100 transition-opacity z-50 max-w-[240px] whitespace-normal leading-relaxed" style={{ background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
              {t('collectionTableInfo')}
            </span>
          </span>
        </div>
      )}
      <div style={{ display: collapsed ? 'none' : undefined }}>
        <table className={`app-themed border-collapse border w-full ${compact ? 'text-xs' : 'text-sm'}`}>
          <thead>
            <tr>
              <th className={`border text-center w-16 sticky top-0 z-20 ${compact ? 'px-2 py-1' : 'px-2 py-2'}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mx-auto text-gray-400"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
              </th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>Collection Name</th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>Products</th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>Description</th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>Image</th>
            </tr>
          </thead>
          <tbody>
            {collections.map((coll) => (
              <CollectionRow
                key={coll.key}
                coll={coll}
                compact={compact}
                selected={selectedKey === coll.key}
                onSelect={() => onSelect?.(coll.key)}
                image={collectionImages[coll.name] || ''}
                onImageChange={(val) => updateCollectionImage(coll.name, val)}
                description={collectionDescriptions[coll.name] || ''}
                onDescriptionChange={(val) => updateCollectionDescription(coll.name, val)}
                onRename={(val) => renameCollectionValue(coll.name, val)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CollectionRow({ coll, compact = false, selected, onSelect, image, onImageChange, description, onDescriptionChange, onRename }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(coll.name);
  useEffect(() => { setNameDraft(coll.name); }, [coll.name]);
  function commitName() {
    const v = (nameDraft ?? '').trim();
    if (!v || v === coll.name) { setNameDraft(coll.name); return; }
    onRename?.(v);
  }
  const cellCls = compact ? 'border px-2 py-0.5' : 'border px-3 py-2';

  return (
    <tr
      onClick={onSelect}
      className="cursor-pointer transition-colors"
      style={selected ? { background: 'rgba(212,237,31,0.06)', boxShadow: 'inset 2px 0 0 var(--accent)' } : undefined}
    >
      <td className={`border text-center w-16 ${compact ? 'px-2 py-0.5' : 'px-2 py-1'}`}>
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); setEditing(!editing); }}
            className="p-1 rounded transition-colors"
            style={{ color: editing ? 'var(--accent)' : 'var(--fg-3)' }}
            title={editing ? 'Done editing' : 'Edit collection'}
          >
            {editing ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
            )}
          </button>
        </div>
      </td>
      <td className={`${cellCls} font-medium`} style={{ color: 'var(--fg)' }}>
        {editing ? (
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { commitName(); e.currentTarget.blur(); }
              if (e.key === 'Escape') { setNameDraft(coll.name); e.currentTarget.blur(); }
            }}
            onClick={(e) => e.stopPropagation()}
            title={t('renameCollectionHint')}
            className="pl-mono px-1.5 py-0.5 text-xs w-full focus:outline-none"
            style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
            autoFocus
          />
        ) : (
          coll.name
        )}
      </td>
      <td className={`${cellCls} pl-mono text-center`} style={{ color: 'var(--accent)' }}>
        {coll.count}
      </td>
      <td className={cellCls}>
        {editing ? (
          <input
            type="text"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder="Collection description"
            className="pl-mono px-1.5 py-0.5 text-xs w-full focus:outline-none"
          />
        ) : (
          <span className="text-xs" style={{ color: 'var(--fg-2)' }}>{description || <span className="italic" style={{ color: 'var(--fg-4)' }}>No description</span>}</span>
        )}
      </td>
      <td className={cellCls}>
        <CollectionImageCell
          image={image}
          onImageChange={onImageChange}
          name={coll.name}
          editing={editing}
        />
      </td>
    </tr>
  );
}

// Mirrors CategoryImageCell: thumbnail when set (with editing-only remove), and
// a popover (URL / upload / stock photos) when empty.
function CollectionImageCell({ image, onImageChange, name, editing }) {
  const [showInput, setShowInput] = useState(false);
  const [urlValue, setUrlValue] = useState('');
  const [stockOpen, setStockOpen] = useState(false);
  const fileRef = useRef(null);

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { onImageChange(reader.result); setShowInput(false); };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleUrlSubmit() {
    if (!urlValue.trim()) return;
    onImageChange(urlValue.trim());
    setShowInput(false);
    setUrlValue('');
  }

  if (image) {
    return (
      <div className="relative group/img">
        <img src={image} alt={name} className="h-10 w-10 object-cover rounded cursor-pointer transition-all" style={{ border: '1px solid var(--rule-2)' }} />
        {editing && (
          <button
            onClick={() => onImageChange('')}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity shadow-sm"
            title="Remove image"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
      {!showInput ? (
        <div
          className="flex items-center justify-center w-10 h-10 rounded cursor-pointer transition-colors group"
          style={{ background: 'var(--bg-3)', border: '1px dashed var(--rule-2)' }}
          onClick={() => setShowInput(true)}
          title="Click to add image"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="1.5"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
        </div>
      ) : (
        <div className="pl-grid-menu absolute z-20 top-0 left-0 border rounded-lg p-2 w-48 space-y-1.5">
          <div className="flex gap-1">
            <input
              type="text"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
              placeholder="Paste image URL"
              className="pl-mono flex-1 px-1.5 py-1 text-xs outline-none"
              style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
              autoFocus
            />
            {urlValue && (
              <button onClick={handleUrlSubmit} className="text-xs px-1" style={{ color: 'var(--accent)' }}>Add</button>
            )}
          </div>
          <button onClick={() => fileRef.current?.click()} className="w-full text-xs py-1 rounded transition-colors" style={{ color: 'var(--fg-2)' }}>Upload file</button>
          <button onClick={() => { setStockOpen(true); setShowInput(false); }} className="w-full text-xs py-1 rounded transition-colors" style={{ color: 'var(--accent)' }}>Stock photos</button>
          <button onClick={() => { setShowInput(false); setUrlValue(''); }} className="w-full text-xs py-0.5" style={{ color: 'var(--fg-3)' }}>Cancel</button>
        </div>
      )}
      <StockImagePicker
        open={stockOpen}
        onClose={() => setStockOpen(false)}
        onSelect={({ url }) => { onImageChange(url); setStockOpen(false); }}
        defaultQuery={name}
        preferOrientation="landscape"
      />
    </div>
  );
}
