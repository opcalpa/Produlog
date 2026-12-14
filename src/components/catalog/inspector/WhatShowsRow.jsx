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

const ELLIPSIS = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };
const BTN = {
  flex: '1 1 0', minWidth: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  padding: '7px 8px', fontSize: 12, borderRadius: 6, border: '1px solid var(--rule-2)',
  background: 'var(--bg-2)', color: 'var(--fg)', cursor: 'pointer',
};

export function EyeOff({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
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

  return (
    <div data-what-shows style={{ padding: '10px 16px 12px', borderBottom: '1px solid var(--rule)' }}>
      <div data-what-shows-label style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg)', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {productName}{header ? <span style={{ color: 'var(--fg-3)', fontWeight: 400 }}>{` · ${header.name}`}</span> : null}
      </div>
      {/* Ögat är konventionen för dölj (Figma, Photoshop): knappen säger bara VAD. */}
      <div style={{ display: 'flex', gap: 6 }}>
        {colShown && (
          <button type="button" data-hide-column style={BTN} title={t('wsHideColumnTitle', header.name)}
            aria-label={t('wsHideNamed', header.name)} onClick={() => hideColumn(colIndex)}>
            <EyeOff /><span style={ELLIPSIS}>{header.name}</span>
          </button>
        )}
        {!productHidden && (
          <button type="button" data-hide-product style={BTN} title={t('wsHideProductTitle', productName)}
            aria-label={t('wsHideProduct')} onClick={() => hideProduct(row.id)}>
            <EyeOff /><span style={ELLIPSIS}>{t('wsProduct')}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* Det dolda bor under Vad visas (Calle 2026-12-14: "varför står det Hidden
   columns när jag tittar på Look?"). Under Utseende står bara en rad som säger
   hur mycket som är dolt och tar dig dit med ett klick, så det dolda aldrig
   blir osynligt för gott. */
export function HiddenPointer({ visibility, onOpen }) {
  const t = useT();
  const rows = useTableStore((s) => s.rows);
  if (!visibility) return null;
  const { hiddenColumns = [], excludedProductIds } = visibility;
  const total = hiddenColumns.length + rows.filter((r) => excludedProductIds.has(r.id)).length;
  if (total === 0) return null;
  return (
    <button type="button" data-hidden-pointer onClick={onOpen}
      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--fg)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--fg-3)'; }}
      style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 16px', border: 0, borderBottom: '1px solid var(--rule)', background: 'transparent', color: 'var(--fg-3)', fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
      <EyeOff size={12} />
      <span>{t('wsHiddenPointer', total)}</span>
    </button>
  );
}
