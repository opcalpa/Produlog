import { useState, useEffect, useRef, Fragment } from 'react';
import { productsInCategory } from '../../../utils/deriveCategories';

// Right-rail inspector for a category-table row. Edits a category's
// metadata (image / description / custom fields) and lists its products.
// Lifted out of TablePage so Catalog Inspector can reuse it via a
// Style|Data flip toggle when a category header is selected on canvas.
//
// Props: see TablePage caller. `hideChrome` strips the aside / footer
// for embedding inside another inspector shell.
export default function CategoryRowInspector({
  cat, rows, headers, image, onImageChange, description, onDescriptionChange,
  extraColumns = [], extraData = {}, updateExtraData = () => {}, addTextColumn = () => {},
  onClearSelection,
  // Catalog embed passes this so the category name itself is editable
  // (cascade-renames every product cell + migrates metadata keys).
  // Tables uses CategoryTable's own rename UI, so this stays unset there.
  onNameChange = null,
  hideChrome = false,
  // Catalog embed: data lives in TablePage local state, so we don't have
  // access to custom fields. Suppress that section instead of crashing on
  // undefined props.
  hideCustomFields = false,
  hideProductsList = false,
}) {
  const [nameDraft, setNameDraft] = useState(cat.name);
  // Vad omdöpningen svarade. `renameCategoryValue` returnerar sedan 2026-09-03
  // en ORSAK i stället för att tiga — och den orsaken hör hemma här, bredvid
  // fältet, inte i en konsol ingen öppnar.
  const [renameError, setRenameError] = useState('');
  // Keep draft in sync if cat switches under us (e.g. user clicks a
  // different category on canvas).
  useEffect(() => { setNameDraft(cat.name); setRenameError(''); }, [cat.name]);
  function commitName() {
    const v = (nameDraft || '').trim();
    if (!v || v === cat.name) { setNameDraft(cat.name); setRenameError(''); return; }
    const res = onNameChange?.(v);
    // Bakåtkompatibelt: en anropare som inte returnerar något behandlas som
    // lyckad (Tables-vägen gjorde så före kortet).
    if (res && res.ok === false && res.reason !== 'unchanged') {
      setRenameError(res.reason === 'column-not-found'
        ? 'Could not find the column this chapter comes from — the name was not saved.'
        : 'The name could not be saved.');
      setNameDraft(cat.name);
      return;
    }
    setRenameError('');
  }
  // Etiketten läsaren ser. För bucketen med tomma celler är `name` tomt (det
  // ÄR värdet i cellerna) medan `display` bär "(Uncategorized)" — se
  // uncategorizedBucket. Allt som bara VISAR något använder den här.
  const shownName = cat.display || cat.name;
  const [urlValue, setUrlValue] = useState('');
  const fileRef = useRef(null);

  const L = { fontSize: 9, color: 'var(--fg-3)' };
  const sectionPad = { padding: '14px 18px', borderBottom: '1px solid var(--rule)' };
  const lineBtn = { fontSize: 9, flex: 1, justifyContent: 'center', padding: '7px 4px', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--mono)', background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', cursor: 'pointer' };

  const nameIdx = Math.max(0, headers.findIndex((h) => h.type !== 'image' && h.type !== 'image-library' && h.type !== 'category'));
  const imgIdx = headers.findIndex((h) => h.type === 'image' || h.type === 'image-library');
  const products = productsInCategory(rows, cat);
  const textCols = extraColumns.filter((c) => c.type === 'text');

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImageChange(reader.result);
    reader.readAsDataURL(file);
    e.target.value = '';
  }
  function submitUrl() {
    if (!urlValue.trim()) return;
    onImageChange(urlValue.trim());
    setUrlValue('');
  }

  const body = (
    <>
      {!hideChrome && (
        <div style={{ ...sectionPad, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 56, flexShrink: 0, border: '1px solid var(--rule-2)', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {image
              ? <img src={image} alt={shownName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontStyle: 'italic', color: 'var(--fg-4)' }}>{shownName.charAt(0)}</span>}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="pl-mono pl-caps" style={{ ...L }}>Editing category</div>
            <div className="pl-display" style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--fg)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shownName}</div>
            <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 3 }}>{cat.count} products · {cat.type}</div>
          </div>
        </div>
      )}

      {onNameChange && (
        <div style={sectionPad}>
          <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 6 }}>Name</div>
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.target.blur(); } }}
            data-category-name-input
            // Tomrummet har inget namn att skriva över — det ska NAMNGES.
            // Att förifylla "(Uncategorized)" var precis vad som fick det att
            // se ut som ett vanligt namnbyte som tyst misslyckades.
            placeholder={cat.isUncategorized ? 'Name this chapter' : ''}
            style={{ width: '100%', padding: '7px 10px', fontSize: 13, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
          />
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6, lineHeight: 1.5 }}>
            {cat.isUncategorized
              ? `Names ${cat.count} product row${cat.count === 1 ? '' : 's'} that have no category yet.`
              : `Renames ${cat.count} product row${cat.count === 1 ? '' : 's'} on save.`}
          </div>
          {renameError && (
            <div className="pl-mono" data-category-rename-error style={{ fontSize: 9, color: '#f87171', marginTop: 6, lineHeight: 1.5 }}>
              {renameError}
            </div>
          )}
        </div>
      )}

      <div style={sectionPad}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Category image</div>
        <div style={{ marginBottom: 8, aspectRatio: '3 / 2', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
          {image
            ? <img src={image} alt={shownName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <span style={{ fontFamily: 'Fraunces, serif', fontSize: 52, fontStyle: 'italic', color: 'var(--fg-4)', opacity: 0.6 }}>{shownName.charAt(0)}</span>}
          {image && (
            <button onClick={() => onImageChange('')} className="pl-mono pl-caps" style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 9, padding: '3px 7px', border: 0, cursor: 'pointer' }}>Remove</button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button style={lineBtn} onClick={() => fileRef.current?.click()}>↑ Upload</button>
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
          <input
            type="text"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitUrl()}
            placeholder="Paste image URL"
            className="pl-mono"
            style={{ flex: 1, minWidth: 0, padding: '6px 8px', fontSize: 10, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none' }}
          />
          {urlValue && (
            <button onClick={submitUrl} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '0 8px', background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer' }}>Set</button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
        <div className="pl-mono" style={{ fontSize: 10, marginTop: 10, padding: 10, background: 'rgba(212,237,31,0.04)', border: '1px solid rgba(212,237,31,0.3)', lineHeight: 1.5, color: 'var(--fg-3)' }}>
          ↳ This image is used on every <strong style={{ color: 'var(--accent)' }}>{shownName}</strong> divider page and category header. Set once, used everywhere.
        </div>
      </div>

      <div style={sectionPad}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Description</div>
        <textarea
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Shown under the category name on divider pages"
          style={{ width: '100%', minHeight: 76, resize: 'vertical', padding: 10, fontSize: 12, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none', fontFamily: 'Inter Tight, sans-serif' }}
        />
      </div>

      {!hideCustomFields && (
      <div style={sectionPad}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Custom fields</div>
        {textCols.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 8, columnGap: 10, alignItems: 'center' }}>
            {textCols.map((col) => (
              <Fragment key={col.id}>
                <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{col.name}</span>
                <input
                  value={extraData[col.id] || ''}
                  onChange={(e) => updateExtraData(cat.key, col.id, e.target.value)}
                  className="pl-mono"
                  style={{ padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none', minWidth: 0 }}
                />
              </Fragment>
            ))}
          </div>
        ) : (
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>No custom fields yet.</div>
        )}
        <button onClick={addTextColumn} className="pl-mono pl-caps" style={{ fontSize: 10, marginTop: 10, color: 'var(--accent)', background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}>+ Add custom field</button>
      </div>
      )}

      {!hideProductsList && (
      <div style={{ padding: '14px 18px' }}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Products · {products.length}</div>
        {products.length === 0 ? (
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>No products in this category.</div>
        ) : (
          products.slice(0, 40).map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule)', marginBottom: 4 }}>
              {imgIdx >= 0 && (p.cells[imgIdx] || '').trim()
                ? <img src={p.cells[imgIdx]} alt="" style={{ width: 26, height: 32, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--rule-2)' }} />
                : <span style={{ width: 26, height: 32, flexShrink: 0, background: 'var(--bg-2)', border: '1px solid var(--rule-2)' }} />}
              <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {(p.cells[nameIdx] || '—')}
              </div>
            </div>
          ))
        )}
        {products.length > 40 && (
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 4 }}>+ {products.length - 40} more</div>
        )}
      </div>
      )}

    </>
  );

  if (hideChrome) {
    return body;
  }

  return (
    <aside style={{ width: 280, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
      {body}
      <div style={{ flex: 1 }} />
      <div style={{ padding: '12px 18px', borderTop: '1px solid var(--rule)' }}>
        <button className="pl-mono pl-caps" style={{ fontSize: 10, padding: '8px 10px', width: '100%', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', background: 'transparent', cursor: 'pointer' }} onClick={onClearSelection}>
          Clear selection
        </button>
      </div>
    </aside>
  );
}
