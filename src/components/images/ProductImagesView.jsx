import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { useT } from '../../i18n/useI18n';
import { groupImagesByProduct } from '../../lib/productImages';
import { resolveRole } from '../../utils/imageAnalyzer';

// Bilder-sidans standardvy (kort `lib-products-view`, specen
// specs/bibliotek-produkt-forst-2026-11-03.md §2). En rad per produkt med
// dess bilder, huvudbilden först och utskriven med ord. Läsdelen: att lägga
// till, släppa och välja huvudbild på raden kommer i `lib-products-view-add`.
// Mappar, roller och täckning finns kvar under Mappar (skyddsräcke 1).

const THUMB = 72;

function Thumb({ image, label, roleLabel, onPreview, title }) {
  return (
    <div style={{ width: THUMB, flex: '0 0 auto' }} data-product-image={image.id}>
      <button
        type="button"
        onClick={() => onPreview?.(image)}
        title={title || image.name}
        style={{ width: THUMB, height: THUMB, padding: 0, border: '1px solid var(--rule-2)', background: 'var(--bg-3)', cursor: 'zoom-in', display: 'block', overflow: 'hidden' }}
      >
        <img src={image.src} alt={image.name || ''} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </button>
      {(label || roleLabel) && (
        <div style={{ fontSize: 10, lineHeight: 1.3, marginTop: 3, color: label ? 'var(--fg)' : 'var(--fg-3)', fontWeight: label ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {label || roleLabel}
        </div>
      )}
    </div>
  );
}

function EmptyNote({ text, action, onAction }) {
  return (
    <div style={{ padding: '48px 4px', maxWidth: 460, fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.5 }} data-products-empty>
      <p style={{ margin: 0 }}>{text}</p>
      {action && (
        <button type="button" onClick={onAction} style={{ marginTop: 10, padding: 0, border: 0, background: 'none', color: 'var(--accent)', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}>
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
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const onlyMissing = useUiPrefsStore((s) => s.imagesOnlyMissing);
  const setPref = useUiPrefsStore((s) => s.setPref);

  const g = useMemo(
    () => groupImagesByProduct(headers, rows, folders, imageSelections),
    [headers, rows, folders, imageSelections],
  );
  const imageColumns = headers.filter((h) => h?.type === 'image-library').length;
  const roleLabel = (img) => {
    const r = (img.tags?.roles || [])[0];
    return r ? resolveRole(r, customRoles, t)?.label : '';
  };

  const toTables = () => navigate(window.location.pathname.startsWith('/demo') ? '/demo/' : '/');

  if (!g.products.length) {
    return <EmptyNote text={t('libNoProducts')} action={t('libGoToTables')} onAction={toTables} />;
  }

  const visible = onlyMissing ? g.products.filter((p) => !p.images.length) : g.products;

  return (
    <div data-products-view>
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
          <button type="button" onClick={onShowCoverage} style={{ padding: 0, border: 0, background: 'none', color: 'var(--fg-3)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}>
            {t('libCoverageByRole')}
          </button>
        )}
      </div>

      {g.skuColumnIndex < 0 && (
        <p style={{ fontSize: 13, color: 'var(--fg-2)', margin: '0 0 16px' }} data-products-nosku>
          {t('libNoSkuColumn')}{' '}
          <button type="button" onClick={toTables} style={{ padding: 0, border: 0, background: 'none', color: 'var(--accent)', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}>
            {t('libBuildSkusInTables')}
          </button>
        </p>
      )}

      {onlyMissing && !visible.length && <EmptyNote text={t('libNoneMissing')} />}

      <div>
        {visible.map((p) => (
          <div
            key={p.rowId}
            data-product-row={p.sku || p.rowId}
            className="flex items-start gap-4"
            style={{ padding: '12px 0', borderTop: '1px solid var(--rule)' }}
          >
            <div style={{ width: 200, flex: '0 0 200px', minWidth: 0 }}>
              <div style={{ fontSize: 13, color: 'var(--fg)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.name}>
                {p.name || '—'}
              </div>
              {p.sku && <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 2 }}>{p.sku}</div>}
            </div>
            <div className="flex gap-2 flex-wrap" style={{ minWidth: 0, flex: 1 }}>
              {p.images.length ? p.images.map((img) => (
                <Thumb
                  key={img.id}
                  image={img}
                  label={img === p.hero ? t('libMainImage') : ''}
                  roleLabel={img.fromCell ? '' : roleLabel(img)}
                  title={img.fromCell ? t('libFromCell') : img.name}
                  onPreview={onPreview}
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
          </div>
        ))}
      </div>

      {g.unassigned.length > 0 && !onlyMissing && (
        <div style={{ marginTop: 28, paddingTop: 16, borderTop: '1px solid var(--rule)' }} data-products-unassigned>
          <div style={{ fontSize: 13, color: 'var(--fg-2)', marginBottom: 10 }}>{t('libUnassigned', g.unassigned.length)}</div>
          <div className="flex gap-2 flex-wrap">
            {g.unassigned.map((img) => (
              <Thumb key={img.id} image={img} roleLabel={roleLabel(img)} onPreview={onPreview} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
