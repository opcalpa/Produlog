import useTableStore from '../../../store/useTableStore';
import { rowNames } from '../../../lib/tableHealth';
import { rowIdFromElementId } from './helpers';
import { useT } from '../../../i18n/useI18n';

/* VAD VISAS vid markeringen (kort `insp-what-then-how`, steg 1, 2026-12-11).
   Calle klickade på en cell och frågade "hur filtrerar jag enkelt bort den?".
   Förut: dölj kolumn = Filter → Produktinfo → bock (3 klick), dölj produkt =
   Filter → Produkter → Enskilda → bock bland 89 (4 klick), från cellen ingen väg.

   Här säger inspektorn i ord vad som är klickat ("Bottle Bag · Bild") och ger
   de två handlingarna direkt. Skyddsräcke 1: inget nytt sparas, raden skriver
   genom samma två vägar som Filter-menyn (kolumnurvalet och
   productFilter.excluded), så delningslänken, PDF:en och ångra följer med.

   Dolt försvinner inte ur sikte: det står kvar som "Dold: … · Visa igen" så
   länge något i samma produkt eller kolumn är markerat. */

const COL_RE = /::col-(.+)$/;

export function cellParts(id) {
  const rowSlug = rowIdFromElementId(id);
  const m = COL_RE.exec(id || '');
  return { rowSlug, headerId: m ? m[1] : null };
}

export default function WhatShowsRow({ elementId, visibility }) {
  const t = useT();
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  if (!visibility || !elementId) return null;
  const { rowSlug, headerId } = cellParts(elementId);
  if (!rowSlug) return null;
  const row = rows.find((r) => String(r.id) === String(rowSlug));
  if (!row) return null;
  const colIndex = headerId ? headers.findIndex((h) => String(h?.id) === String(headerId)) : -1;
  const header = colIndex >= 0 ? headers[colIndex] : null;
  const productName = rowNames(headers, rows, [row.id])[0];
  const { selectedColumns, hideColumn, excludedProductIds, hideProduct } = visibility;
  const colShown = colIndex >= 0 && selectedColumns.includes(colIndex);
  const productHidden = excludedProductIds.has(row.id);

  const btn = {
    flex: '1 1 0', minWidth: 0, padding: '7px 8px', fontSize: 12, borderRadius: 6,
    border: '1px solid var(--rule-2)', background: 'var(--bg-2)', color: 'var(--fg)', cursor: 'pointer',
    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
  };
  return (
    <div data-what-shows style={{ padding: '10px 16px 12px', borderBottom: '1px solid var(--rule)' }}>
      <div data-what-shows-label style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg)', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {productName}{header ? <span style={{ color: 'var(--fg-3)', fontWeight: 400 }}>{` · ${header.name}`}</span> : null}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        {colShown && (
          <button type="button" data-hide-column style={btn} title={t('wsHideColumnTitle', header.name)}
            onClick={() => hideColumn(colIndex)}>
            {t('wsHideColumn')}
          </button>
        )}
        {!productHidden && (
          <button type="button" data-hide-product style={btn} title={t('wsHideProductTitle', productName)}
            onClick={() => hideProduct(row.id)}>
            {t('wsHideProduct')}
          </button>
        )}
      </div>
    </div>
  );
}

/* Det som dolts härifrån, med vägen tillbaka. Visas när inget är markerat
   (inspektorns rot), så att det dolda aldrig blir osynligt för gott. */
export function HiddenList({ visibility }) {
  const t = useT();
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  if (!visibility) return null;
  const { hiddenColumns = [], showColumn, excludedProductIds, showProduct } = visibility;
  const prodIds = rows.filter((r) => excludedProductIds.has(r.id)).map((r) => r.id);
  if (hiddenColumns.length === 0 && prodIds.length === 0) return null;
  const names = rowNames(headers, rows, prodIds);
  const item = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '4px 0', fontSize: 12, color: 'var(--fg-3)' };
  const link = { background: 'none', border: 0, padding: 0, color: 'var(--accent)', fontSize: 12, cursor: 'pointer', flexShrink: 0 };
  return (
    <div data-hidden-list style={{ padding: '10px 16px 12px', borderBottom: '1px solid var(--rule)' }}>
      {hiddenColumns.map((i) => (
        <div key={`c${i}`} style={item} data-hidden-column={headers[i]?.name}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t('wsHiddenColumn', headers[i]?.name || '')}</span>
          <button type="button" style={link} onClick={() => showColumn(i)}>{t('wsShowAgain')}</button>
        </div>
      ))}
      {prodIds.map((id, k) => (
        <div key={`p${id}`} style={item} data-hidden-product={names[k]}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t('wsHiddenProduct', names[k])}</span>
          <button type="button" style={link} onClick={() => showProduct(id)}>{t('wsShowAgain')}</button>
        </div>
      ))}
    </div>
  );
}
