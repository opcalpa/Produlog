import { useMemo, useState } from 'react';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import { resolveHeroImage, collectFolderImages } from '../../lib/imageResolve';
import { IMAGE_ROLES } from '../../utils/imageAnalyzer';
import ImageLibraryCell from '../table/ImageLibraryCell';

// A direct image URL pasted into a cell counts as "has an image" — same rule
// the data-table "missing image" filter uses.
const URL_RE = /^https?:\/\/\S+$/i;

// Coverage report for the image library: every product SKU × every tracked
// image role, surfacing which (SKU, role) pairs have no image. Reuses
// ImageLibraryCell for each cell so a gap can be filled in place (pick /
// upload / paste URL) and resolution exactly matches the table.
//
// Tracked roles come from the product table's image-library columns when it
// has any (those are what the user will actually export). When it has none, we
// fall back to the product-group roles that are actually tagged in the library
// so the report is still useful instead of empty.
export default function CoverageView({ onPreview }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const imageSelections = useImageStore((s) => s.imageSelections);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const [onlyGaps, setOnlyGaps] = useState(true);

  const skuColumnIndex = useMemo(
    () => headers.findIndex((h) => h.name.toLowerCase() === 'sku' || h.name.toLowerCase() === 'artikelnr'),
    [headers],
  );
  const nameColumnIndex = useMemo(
    () => Math.max(0, headers.findIndex((h) => h.type !== 'image' && h.type !== 'image-library')),
    [headers],
  );

  // Normalize tracked columns to { id, name, imageType, imageRole, colIndex }.
  // colIndex is null for synthetic (library-derived) columns.
  const { trackedColumns, fromLibrary } = useMemo(() => {
    const cols = headers
      .map((h, i) => ({ h, i }))
      .filter(({ h }) => h.type === 'image-library')
      .map(({ h, i }) => ({ id: h.id, name: h.name, imageType: h.imageType, imageRole: h.imageRole || undefined, colIndex: i }));
    if (cols.length) return { trackedColumns: cols, fromLibrary: false };

    // Fallback: product-group roles present on SKU-linked images in the library.
    const all = collectFolderImages(folders, '__all__');
    const present = new Set();
    for (const img of all) {
      if (!(img.tags?.skus || []).length) continue;
      for (const r of img.tags?.roles || []) {
        if (IMAGE_ROLES[r]?.group === 'product') present.add(r);
      }
    }
    const ordered = Object.keys(IMAGE_ROLES).filter((r) => present.has(r));
    return {
      trackedColumns: ordered.map((r) => ({ id: `role:${r}`, name: t(IMAGE_ROLES[r].labelKey), imageType: '__all__', imageRole: r, colIndex: null })),
      fromLibrary: true,
    };
  }, [headers, folders, t]);

  // Per-row, per-column coverage. A cell is covered when its value is a direct
  // URL (column-driven only) or the shared resolver finds an image.
  const report = useMemo(() => {
    const skuRows = skuColumnIndex >= 0
      ? rows.filter((r) => String(r.cells[skuColumnIndex] ?? '').trim())
      : [];
    const perColumnGaps = trackedColumns.map(() => 0);
    const items = skuRows.map((row) => {
      const sku = String(row.cells[skuColumnIndex] ?? '').trim();
      const name = String(row.cells[nameColumnIndex] ?? '').trim();
      const cells = trackedColumns.map((col, ci) => {
        const raw = col.colIndex != null ? (row.cells[col.colIndex] ?? '') : '';
        const hasUrl = typeof raw === 'string' && URL_RE.test(raw.trim());
        const covered = hasUrl
          || !!resolveHeroImage(folders, { matchValue: sku, folderId: col.imageType, matchField: 'sku', roleFilter: col.imageRole, selections: imageSelections }).image;
        if (!covered) perColumnGaps[ci] += 1;
        return { covered };
      });
      const gapCount = cells.filter((c) => !c.covered).length;
      return { row, sku, name, cells, gapCount };
    });
    const totalSkus = items.length;
    const completeSkus = items.filter((it) => it.gapCount === 0).length;
    return { items, totalSkus, completeSkus, perColumnGaps };
  }, [rows, trackedColumns, skuColumnIndex, nameColumnIndex, folders, imageSelections]);

  const visibleItems = onlyGaps ? report.items.filter((it) => it.gapCount > 0) : report.items;

  // Empty states.
  if (trackedColumns.length === 0) {
    return (
      <div className="pl-mono" style={{ fontSize: 12, color: 'var(--fg-3)', padding: '40px 8px', maxWidth: 480 }}>
        {t('coverageNoColumns')}
      </div>
    );
  }
  if (report.totalSkus === 0) {
    return (
      <div className="pl-mono" style={{ fontSize: 12, color: 'var(--fg-3)', padding: '40px 8px' }}>
        {t('coverageNoProducts')}
      </div>
    );
  }

  const cellPad = { padding: '8px 12px', borderBottom: '1px solid var(--rule)', textAlign: 'left', verticalAlign: 'middle' };
  const headPad = { ...cellPad, position: 'sticky', top: 0, background: 'var(--bg-2)', zIndex: 1, fontSize: 9, letterSpacing: '0.1em', color: 'var(--fg-3)', whiteSpace: 'nowrap' };

  return (
    <div>
      {/* Summary strip */}
      <div className="flex items-center flex-wrap gap-x-6 gap-y-3 mb-5">
        <div>
          <div className="pl-display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--fg)' }}>
            {report.completeSkus}<span style={{ color: 'var(--fg-4)' }}> / {report.totalSkus}</span>
          </div>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', letterSpacing: '0.1em' }}>
            {t('coverageCompleteSkus')}
          </div>
        </div>
        {trackedColumns.map((col, ci) => {
          const gaps = report.perColumnGaps[ci];
          const covered = report.totalSkus - gaps;
          const pct = report.totalSkus ? Math.round((covered / report.totalSkus) * 100) : 0;
          return (
            <div key={col.id} style={{ minWidth: 120 }}>
              <div className="pl-mono" style={{ fontSize: 11, color: gaps ? 'var(--fg)' : 'var(--fg-2)', marginBottom: 4, whiteSpace: 'nowrap' }}>
                {col.name} · {pct}%
              </div>
              <div style={{ height: 4, background: 'var(--rule-2)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)' }} />
              </div>
              <div className="pl-mono" style={{ fontSize: 9, color: gaps ? 'var(--warn)' : 'var(--fg-4)', marginTop: 3 }}>
                {gaps ? t('coverageMissing', gaps) : t('coverageAllSet')}
              </div>
            </div>
          );
        })}
        <button
          onClick={() => setOnlyGaps((v) => !v)}
          className="pl-mono pl-caps"
          style={{
            marginLeft: 'auto',
            fontSize: 10,
            padding: '6px 11px',
            border: '1px solid ' + (onlyGaps ? 'var(--accent)' : 'var(--rule-2)'),
            color: onlyGaps ? 'var(--accent)' : 'var(--fg-2)',
            background: onlyGaps ? 'var(--accent-tint)' : 'transparent',
          }}
        >
          {onlyGaps ? t('coverageOnlyGaps') : t('coverageAllSkus')}
        </button>
      </div>

      {fromLibrary && (
        <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginBottom: 12 }}>
          {t('coverageFromLibrary')}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="pl-mono" style={{ fontSize: 12, color: 'var(--fg-3)', padding: '24px 8px' }}>
          {t('coverageNoGaps')}
        </div>
      ) : (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th className="pl-mono pl-caps" style={headPad}>SKU</th>
              <th className="pl-mono pl-caps" style={headPad}>{t('coverageProduct')}</th>
              {trackedColumns.map((col) => (
                <th key={col.id} className="pl-mono pl-caps" style={{ ...headPad, textAlign: 'center' }}>{col.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((it) => (
              <tr key={it.row.id}>
                <td className="pl-mono" style={{ ...cellPad, fontSize: 11, color: 'var(--fg)', whiteSpace: 'nowrap' }}>{it.sku}</td>
                <td style={{ ...cellPad, fontSize: 12, color: 'var(--fg-2)', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name || '—'}</td>
                {trackedColumns.map((col, ci) => (
                  <td key={col.id} style={{ ...cellPad, textAlign: 'center' }}>
                    <div className="inline-flex justify-center" style={it.cells[ci].covered ? undefined : { outline: '1px dashed var(--warn)', outlineOffset: 2, borderRadius: 4 }}>
                      <ImageLibraryCell
                        matchValue={it.sku}
                        folderId={col.imageType}
                        matchField="sku"
                        roleFilter={col.imageRole}
                        onPreview={onPreview}
                      />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
