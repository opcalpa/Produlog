// Högerklick på en produkt i katalogeditorn: kort eller tabellrad.
// Dörr 3 till Custom-studion (kort custom-editions-menu) + Vad visas (kort
// insp-what-then-how): Dölj kolumnen / Dölj produkten, samma ord och samma
// väg som inspektorn. Det högerklickade markeras, så inspektorn visar samma sak.
// Mounted only while the menu is open, so the catalog's cards (also used in
// the share view and the PDF) never need a router or this menu.

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useDemoMode } from '../demo/DemoContext';
import { useT } from '../../i18n/useI18n';
import CatalogContextMenu from '../catalog/CatalogContextMenu';
import useCatalogVisibility from '../../store/useCatalogVisibility';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useTableStore from '../../store/useTableStore';
import { cellParts } from '../catalog/inspector/WhatShowsRow';

/** Det högerklickade objektets id (`row-<id>::…`), närmast musen. */
export function surfaceMenuTarget(e) {
  return e?.target?.closest?.('[data-element-id^="row-"]')?.getAttribute('data-element-id') || null;
}

export default function CardCustomMenu({ rowId, x, y, elementId, onClose }) {
  const t = useT();
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const visibility = useCatalogVisibility((s) => s.v);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);

  useEffect(() => {
    if (!elementId) return;
    const el = document.querySelector(`[data-element-id="${CSS.escape(elementId)}"]`);
    useCatalogSelectionStore.getState().select(elementId, el?.getAttribute('data-role') || null);
  }, [elementId]);

  const items = [];
  if (visibility) {
    const { headerId } = cellParts(elementId);
    const colIndex = headerId ? headers.findIndex((h) => String(h?.id) === String(headerId)) : -1;
    const row = rows.find((r) => String(r.id) === String(rowId));
    if (colIndex >= 0 && visibility.selectedColumns.includes(colIndex)) {
      items.push({ label: t('wsHideNamed', headers[colIndex]?.name || ''), fn: () => visibility.hideColumn(colIndex) });
    }
    if (row) items.push({ label: t('wsHideProduct'), fn: () => visibility.hideProduct(row.id) });
    if (items.length) items.push({ divider: true });
  }
  items.push({
    label: t('rowMakeCustomEdition'),
    fn: () => navigate(`${isDemo ? '/demo' : ''}/custom?row=${encodeURIComponent(rowId)}&via=canvas`),
  });
  // Portal: the catalog preview is zoomed with a transform, which would make
  // a fixed menu inside it position against the page instead of the window.
  return createPortal(
    <div data-card-custom-menu><CatalogContextMenu x={x} y={y} items={items} onClose={onClose} /></div>,
    document.body,
  );
}
