import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/useI18n';
import { openProductImages } from '../../lib/openImages';

// Hälsoraden ovanför tabellen (kort `tbl-health-strip`): vad som fattas för en
// snygg katalog, i ord. Varje del filtrerar tabellen till just de raderna.
// EN framhävd handling (WOW-grinden): "Låt Kaisa korta dem", och bara när det
// finns något Kaisa faktiskt kan laga. Priser och bilder hittar hon inte på.
//
// Raden syns bara när något finns att säga. Den äger inget tillstånd: DataTable
// räknar (lib/tableHealth) och äger filtren.

const LABEL = {
  missingPrice: (t, n) => t('healthMissingPrice', n),
  missingImage: (t, n) => t('healthMissingImage', n),
  longDescription: (t, n) => (n === 1 ? t('healthLongDescriptionOne') : t('healthLongDescription', n)),
};

export default function TableHealthStrip({ items: allItems, activeId, onFilter, onClear, onKaisa, onShown }) {
  const t = useT();
  const navigate = useNavigate();
  const shownRef = useRef(false);
  useEffect(() => {
    if (allItems?.length && !shownRef.current) { shownRef.current = true; onShown?.(allItems); }
  }, [allItems, onShown]);

  // Raden står bara medan ett filter är på (Calle 2026-11-16: hjälpen bor i
  // cellerna och hos Kaisa, inte i en ruta ovanför tabellen). Då säger den vad
  // som visas och hur man kommer tillbaka, inget mer.
  if (!activeId) return null;
  const items = (allItems || []).filter((x) => x.id === activeId);
  const long = items.find((x) => x.id === 'longDescription');

  return (
    <div
      data-table-health
      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 mb-2 text-xs"
      style={{ background: 'var(--bg-2)', border: '1px solid var(--rule)', borderRadius: 6, color: 'var(--fg-2)' }}
    >
      {items.map((x, i) => (
        <span key={x.id} className="flex items-center gap-3">
          {i > 0 && <span aria-hidden style={{ color: 'var(--fg-3)' }}>·</span>}
          <button
            type="button"
            data-health-item={x.id}
            onClick={() => onFilter(x)}
            title={t('healthFilterHint')}
            className="underline-offset-2 hover:underline"
            style={{
              color: activeId === x.id ? 'var(--fg)' : 'var(--fg-2)',
              fontWeight: activeId === x.id ? 600 : 400,
              background: 'transparent', border: 0, padding: 0, cursor: 'pointer',
            }}
          >
            {LABEL[x.id](t, x.count)}
          </button>
          {/* Bilder läggs på i Bilder › Produkter, inte i tabellen (lib-products-view-add). */}
          {x.id === 'missingImage' && (
            <button
              type="button"
              data-health-add-images
              onClick={() => openProductImages(navigate, { onlyMissing: true })}
              className="hover:underline"
              style={{ color: 'var(--fg-3)', background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}
            >
              {t('healthAddImages')}
            </button>
          )}
        </span>
      ))}
      {activeId && (
        <button
          type="button"
          onClick={onClear}
          className="hover:underline"
          style={{ color: 'var(--fg-3)', background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}
        >
          {t('healthShowAll')}
        </button>
      )}
      <span style={{ flex: 1 }} />
      {long && (
        <button
          type="button"
          data-health-kaisa
          onClick={() => onKaisa(long)}
          title={t('healthKaisaShortenHint')}
          className="pl-mono pl-caps"
          style={{
            fontSize: 10, letterSpacing: '0.06em', padding: '5px 10px', borderRadius: 4, cursor: 'pointer',
            background: 'var(--accent)', color: '#0a0a0a', border: 0, fontWeight: 600,
          }}
        >
          {t('healthKaisaShorten')}
        </button>
      )}
    </div>
  );
}
