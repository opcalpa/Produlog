import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { useT } from '../../i18n/useI18n';
import { groupImagesByProduct } from '../../lib/productImages';
import {
  addFilesToProduct, addFilesByFileName, addUrlToProduct, attachLibraryImageToProduct,
} from '../../lib/productImageAdd';
import { notice } from '../../lib/notice';
import LibraryImg from './LibraryImg';
import { askText } from '../../lib/ask';
import { resolveRole } from '../../utils/imageAnalyzer';
import RoleSelect from './RoleSelect';
import LibraryPickerModal from './LibraryPickerModal';

// Bilder-sidans standardvy (specen specs/bibliotek-produkt-forst-2026-11-03.md
// §2). En rad per produkt med dess bilder, huvudbilden först och utskriven med
// ord. Kort `lib-products-view` (läsdelen) + `lib-products-view-add`: släpp på
// raden eller på ytan, "+ Lägg till" på raden, klick = huvudbild, rollen rättas
// på bilden. Mappar, roller och täckning finns kvar under Mappar (skyddsräcke 1).

const THUMB = 72;
const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
const imageFilesOf = (list) => Array.from(list || []).filter((f) => f.type?.startsWith('image/'));
const linkBtn = { padding: 0, border: 0, background: 'none', cursor: 'pointer', textDecoration: 'underline' };

function Thumb({ image, isHero, roleLabel, onMakeHero, onPreview, onRole, t }) {
  const [editingRole, setEditingRole] = useState(false);
  const fromCell = !!image.fromCell;
  return (
    <div style={{ width: THUMB, flex: '0 0 auto' }} data-product-image={image.id}>
      <button
        type="button"
        onClick={() => (fromCell || isHero ? onPreview?.(image) : onMakeHero?.(image))}
        onDoubleClick={() => onPreview?.(image)}
        title={fromCell ? t('libFromCell') : (isHero ? image.name : t('libThumbHint'))}
        style={{ width: THUMB, height: THUMB, padding: 0, border: `1px solid ${isHero ? 'var(--fg-2)' : 'var(--rule-2)'}`, background: 'var(--bg-3)', cursor: 'pointer', display: 'block', overflow: 'hidden' }}
      >
        <LibraryImg src={image.src} alt={image.name || ''} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </button>
      {isHero ? (
        <div style={{ fontSize: 10, lineHeight: 1.3, marginTop: 3, color: 'var(--fg)', fontWeight: 600 }}>{t('libMainImage')}</div>
      ) : editingRole ? (
        <RoleSelect
          value={(image.tags?.roles || [])[0] || ''}
          includeEmpty={false}
          onChange={(v) => { setEditingRole(false); if (v) onRole?.(image, v); }}
          className="pl-mono border text-[10px] mt-1 w-full"
        />
      ) : !fromCell && (
        <button
          type="button"
          data-role-chip
          onClick={() => setEditingRole(true)}
          title={t('libRoleHint')}
          style={{ ...linkBtn, textDecoration: 'none', fontSize: 10, lineHeight: 1.3, marginTop: 3, color: 'var(--fg-3)', display: 'block', maxWidth: THUMB, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {roleLabel || '—'}
        </button>
      )}
    </div>
  );
}

function AddMenu({ product, onDone, onPickFromLibrary, t }) {
  const fileRef = useRef(null);
  const boxRef = useRef(null);
  // Stängs av ett klick bredvid eller Escape, som andra menyer i appen.
  useEffect(() => {
    const away = (e) => { if (!boxRef.current?.contains(e.target) && !e.target.closest?.('[data-add-image]')) onDone(); };
    const esc = (e) => { if (e.key === 'Escape') onDone(); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [onDone]);
  return (
    <div
      ref={boxRef}
      className="pl-grid-menu"
      style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 20, minWidth: 220, padding: '4px 0', border: '1px solid var(--rule-2)', background: 'var(--bg)', boxShadow: '0 8px 24px rgba(0,0,0,0.18)' }}
      data-add-menu
    >
      {[
        ['files', t('libAddFiles'), () => fileRef.current?.click()],
        ['url', t('libAddPasteUrl'), async () => {
          onDone();
          const url = await askText({ title: t('libPasteUrlTitle'), placeholder: 'https://…', confirmLabel: t('libAddImage').replace('+ ', '') });
          if (url) addUrlToProduct(url, product.sku);
        }],
        ['library', t('libAddFromLibrary'), () => { onDone(); onPickFromLibrary(product); }],
      ].map(([id, label, act]) => (
        <button key={id} type="button" onClick={act} data-add={id}
          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 12px', fontSize: 12, color: 'var(--fg)', background: 'none', border: 0, cursor: 'pointer' }}>
          {label}
        </button>
      ))}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-add-input
        onChange={async (e) => {
          const files = imageFilesOf(e.target.files);
          e.target.value = '';
          onDone();
          if (files.length) await addFilesToProduct(files, product.sku);
        }}
      />
    </div>
  );
}

function EmptyNote({ text, action, onAction }) {
  return (
    <div style={{ padding: '48px 4px', maxWidth: 460, fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.5 }} data-products-empty>
      <p style={{ margin: 0 }}>{text}</p>
      {action && (
        <button type="button" onClick={onAction} style={{ ...linkBtn, marginTop: 10, color: 'var(--accent)', fontSize: 13 }}>
          {action}
        </button>
      )}
    </div>
  );
}

export default function ProductImagesView({ onPreview, onShowCoverage }) {
  const t = useT();
  const navigate = useNavigate();
  const folders = useImageStore((s) => s.folders);
  const imageSelections = useImageStore((s) => s.imageSelections);
  const customRoles = useImageStore((s) => s.customRoles);
  const setProductMainImage = useImageStore((s) => s.setProductMainImage);
  const updateImageTags = useImageStore((s) => s.updateImageTags);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const onlyMissing = useUiPrefsStore((s) => s.imagesOnlyMissing);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const [dragRow, setDragRow] = useState(null);
  const [dragSurface, setDragSurface] = useState(false);
  const [menuFor, setMenuFor] = useState(null);
  const [pickFor, setPickFor] = useState(null);
  const surfaceFileRef = useRef(null);

  const g = useMemo(
    () => groupImagesByProduct(headers, rows, folders, imageSelections),
    [headers, rows, folders, imageSelections],
  );
  const skus = useMemo(() => g.products.map((p) => p.sku).filter(Boolean), [g]);
  const canAttach = g.skuColumnIndex >= 0;
  const imageColumns = headers.filter((h) => h?.type === 'image-library').length;
  const roleLabel = (img) => {
    const r = (img.tags?.roles || [])[0];
    return r ? resolveRole(r, customRoles, t)?.label : '';
  };
  const toTables = () => navigate(window.location.pathname.startsWith('/demo') ? '/demo/' : '/');

  async function placeByFileName(files) {
    if (!files.length || !canAttach) return;
    const r = await addFilesByFileName(files, skus);
    if (!r.added) return;
    notice(t('libLanded', r.added - r.unmatched, r.products) + (r.unmatched ? ' ' + t('libUnmatchedNote', r.unmatched) : ''));
  }

  function makeHero(product, image) {
    setProductMainImage(product.sku, image.id);
    notice(t('libMainFor', product.name || product.sku));
  }

  function changeRole(product, image, role) {
    if (role === 'main') { makeHero(product, image); return; }
    updateImageTags(image.id, { roles: [role] });
  }

  if (!g.products.length) {
    return <EmptyNote text={t('libNoProducts')} action={t('libGoToTables')} onAction={toTables} />;
  }

  const visible = onlyMissing ? g.products.filter((p) => !p.images.length) : g.products;

  return (
    <div
      data-products-view
      onDragOver={(e) => { if (canAttach && hasFiles(e)) { e.preventDefault(); setDragSurface(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setDragSurface(false); setDragRow(null); } }}
      onDrop={(e) => {
        if (!canAttach || !hasFiles(e)) return;
        e.preventDefault();
        setDragSurface(false); setDragRow(null);
        placeByFileName(imageFilesOf(e.dataTransfer.files));
      }}
    >
      {/* Huvudraden ÄR hälsoraden: hur många, och hur många som saknar bild. */}
      <div className="flex items-center flex-wrap gap-x-5 gap-y-2" style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 15, color: 'var(--fg)' }} data-products-summary>
          <strong>{t('libProductsCount', g.products.length)}</strong>
          <span style={{ color: 'var(--fg-3)' }}> · {g.withoutImage ? t('libProductsMissing', g.withoutImage) : t('libAllHaveImage')}</span>
        </div>
        {g.withoutImage > 0 && (
          <label className="flex items-center gap-2" style={{ fontSize: 12, color: 'var(--fg-2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={!!onlyMissing} onChange={(e) => setPref('imagesOnlyMissing', e.target.checked)} />
            {t('libOnlyMissing')}
          </label>
        )}
        {imageColumns >= 2 && (
          <button type="button" onClick={onShowCoverage} style={{ ...linkBtn, color: 'var(--fg-3)', fontSize: 12 }}>
            {t('libCoverageByRole')}
          </button>
        )}
      </div>

      {!canAttach && (
        <p style={{ fontSize: 13, color: 'var(--fg-2)', margin: '0 0 16px' }} data-products-nosku>
          {t('libNoSkuColumn')}{' '}
          <button type="button" onClick={toTables} style={{ ...linkBtn, color: 'var(--accent)', fontSize: 13 }}>
            {t('libBuildSkusInTables')}
          </button>
        </p>
      )}

      {/* EN promotad handling (WOW-grinden): bara när någon produkt saknar bild. */}
      {canAttach && g.withoutImage > 0 && (
        <div
          data-products-dropzone
          style={{
            marginBottom: 20, padding: '22px 20px', textAlign: 'center',
            border: `2px dashed ${dragSurface && !dragRow ? 'var(--accent)' : 'var(--rule-2)'}`,
            background: dragSurface && !dragRow ? 'var(--accent-tint)' : 'transparent',
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)' }}>{t('libDropTitle')}</div>
          <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>{t('libDropSub')}</div>
          <button type="button" onClick={() => surfaceFileRef.current?.click()} style={{ ...linkBtn, marginTop: 8, fontSize: 12, color: 'var(--fg-2)' }}>
            {t('libChooseFiles')}
          </button>
          <input
            ref={surfaceFileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            data-surface-input
            onChange={(e) => { const files = imageFilesOf(e.target.files); e.target.value = ''; placeByFileName(files); }}
          />
        </div>
      )}

      {onlyMissing && !visible.length && <EmptyNote text={t('libNoneMissing')} />}

      <div>
        {visible.map((p) => {
          const over = dragRow === p.rowId;
          return (
            <div
              key={p.rowId}
              data-product-row={p.sku || p.rowId}
              className="flex items-start gap-4"
              style={{ padding: '12px 8px', margin: '0 -8px', borderTop: '1px solid var(--rule)', background: over ? 'var(--accent-tint)' : 'transparent', outline: over ? '1px solid var(--accent)' : 'none' }}
              onDragOver={(e) => { if (p.sku && hasFiles(e)) { e.preventDefault(); e.stopPropagation(); setDragRow(p.rowId); setDragSurface(true); } }}
              onDrop={(e) => {
                if (!p.sku || !hasFiles(e)) return;
                e.preventDefault(); e.stopPropagation();
                setDragRow(null); setDragSurface(false);
                addFilesToProduct(imageFilesOf(e.dataTransfer.files), p.sku);
              }}
            >
              <div style={{ width: 200, flex: '0 0 200px', minWidth: 0 }}>
                <div style={{ fontSize: 13, color: 'var(--fg)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.name}>
                  {p.name || '—'}
                </div>
                {p.sku && <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 2 }}>{p.sku}</div>}
                {over && <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 6 }} data-drop-hint>{t('libDropHere', p.name || p.sku)}</div>}
              </div>
              <div className="flex gap-2 flex-wrap" style={{ minWidth: 0, flex: 1 }}>
                {p.images.length ? p.images.map((img) => (
                  <Thumb
                    key={img.id}
                    image={img}
                    isHero={img === p.hero}
                    roleLabel={roleLabel(img)}
                    onMakeHero={(im) => makeHero(p, im)}
                    onRole={(im, role) => changeRole(p, im, role)}
                    onPreview={onPreview}
                    t={t}
                  />
                )) : (
                  <div
                    style={{ width: THUMB, height: THUMB, border: '1px dashed var(--rule-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 9, lineHeight: 1.2, color: 'var(--fg-4)', padding: 4 }}
                    data-product-noimage
                  >
                    {t('libNoImageYet')}
                  </div>
                )}
              </div>
              {p.sku && (
                <div style={{ position: 'relative', flex: '0 0 auto' }}>
                  <button
                    type="button"
                    data-add-image
                    onClick={() => setMenuFor(menuFor === p.rowId ? null : p.rowId)}
                    style={{ ...linkBtn, textDecoration: 'none', fontSize: 12, color: 'var(--fg-2)', padding: '4px 0' }}
                  >
                    {t('libAddImage')}
                  </button>
                  {menuFor === p.rowId && (
                    <AddMenu product={p} t={t} onDone={() => setMenuFor(null)} onPickFromLibrary={setPickFor} />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {g.unassigned.length > 0 && !onlyMissing && (
        <div style={{ marginTop: 28, paddingTop: 16, borderTop: '1px solid var(--rule)' }} data-products-unassigned>
          <div style={{ fontSize: 13, color: 'var(--fg-2)', marginBottom: 10 }}>{t('libUnassigned', g.unassigned.length)}</div>
          <div className="flex gap-2 flex-wrap">
            {g.unassigned.map((img) => (
              <div key={img.id} style={{ width: THUMB }} data-product-image={img.id}>
                <button type="button" onClick={() => onPreview?.(img)} title={img.name}
                  style={{ width: THUMB, height: THUMB, padding: 0, border: '1px solid var(--rule-2)', background: 'var(--bg-3)', cursor: 'zoom-in', display: 'block', overflow: 'hidden' }}>
                  <LibraryImg src={img.src} alt={img.name || ''} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </button>
                {roleLabel(img) && <div style={{ fontSize: 10, marginTop: 3, color: 'var(--fg-3)' }}>{roleLabel(img)}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {pickFor && (
        <LibraryPickerModal
          title={t('libPickFor', pickFor.name || pickFor.sku)}
          onClose={() => setPickFor(null)}
          onSelect={(img) => { attachLibraryImageToProduct(img, pickFor.sku); setPickFor(null); }}
        />
      )}
    </div>
  );
}
