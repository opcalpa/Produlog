// Dörr 3 till Custom-studion (kort custom-editions-menu): right-click on a
// product card in the catalog editor → "Make a custom edition of this…".
// Mounted only while the menu is open, so the catalog's cards (also used in
// the share view and the PDF) never need a router or this menu.

import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useDemoMode } from '../demo/DemoContext';
import { useT } from '../../i18n/useI18n';
import CatalogContextMenu from '../catalog/CatalogContextMenu';

export default function CardCustomMenu({ rowId, x, y, onClose }) {
  const t = useT();
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const items = [{
    label: t('rowMakeCustomEdition'),
    fn: () => navigate(`${isDemo ? '/demo' : ''}/custom?row=${encodeURIComponent(rowId)}&via=canvas`),
  }];
  // Portal: the catalog preview is zoomed with a transform, which would make
  // a fixed menu inside it position against the page instead of the window.
  return createPortal(
    <div data-card-custom-menu><CatalogContextMenu x={x} y={y} items={items} onClose={onClose} /></div>,
    document.body,
  );
}
