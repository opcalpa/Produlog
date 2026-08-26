import { useCallback, useMemo, useState } from 'react';
import { INTERNAL_DRAG_TYPE } from '../../lib/dragTypes';

// Drag a FIELD on a card to reorder every card (catalog-direct-manipulation).
//
// Three constraints shaped this, and breaking any one of them is a real bug:
//
// 1. THE FIELDS ARE ALREADY CLICK-TO-EDIT. A drag must therefore never start on
//    a plain mousedown on the text — only from the grip that appears on hover.
//    Otherwise every attempt to edit a price becomes an accidental reorder.
// 2. THE HANDLE MUST NOT TAKE UP LAYOUT SPACE. Card height is MEASURED in a
//    separate off-screen pass to paginate (see reference_measure_dont_derive);
//    an inline grip would make the editor's cards taller than the measured
//    ones and push the last row onto a phantom page. It is absolutely
//    positioned, and the disabled hook returns nothing at all.
// 3. IT IS A CATALOG RULE, NOT A PER-CARD ONE. Dragging on one card reorders
//    all of them — so the drop indicator is drawn on every card at that field,
//    not just the one under the cursor. If it only lit up locally, the user
//    would reasonably expect a single card to change.
//
// `onReorder(fromColumnIndex, toColumnIndex)` is called on drop; when it is
// absent the hook is inert and renders nothing (the PDF and measuring passes).
export default function useFieldDrag(onReorder, labels = {}, onFieldContextMenu) {
  const enabled = typeof onReorder === 'function';
  const [hover, setHover] = useState(null);   // { rowId, ci } — which grip shows
  const [dragCi, setDragCi] = useState(null); // the column being dragged
  const [dropCi, setDropCi] = useState(null); // the column it would land on

  const end = useCallback(() => { setDragCi(null); setDropCi(null); }, []);

  return useMemo(() => {
    if (!enabled) {
      return { fieldProps: () => ({}), fieldStyle: () => ({}), handle: () => null, active: false };
    }

    return {
      active: dragCi !== null,

      fieldProps: (rowId, ci) => ({
        // Right-click the field itself, not the page beneath it: the menu is
        // about THIS field (hide it, reorder them), so the canvas menu for
        // free objects must not win here.
        onContextMenu: onFieldContextMenu
          ? (e) => { e.preventDefault(); e.stopPropagation(); onFieldContextMenu(ci, e.clientX, e.clientY); }
          : undefined,
        onMouseEnter: () => setHover({ rowId, ci }),
        onMouseLeave: () => setHover((h) => (h && h.rowId === rowId && h.ci === ci ? null : h)),
        onDragOver: (e) => {
          if (dragCi === null) return;
          e.preventDefault();          // without this the drop never fires
          e.dataTransfer.dropEffect = 'move';
          if (dropCi !== ci) setDropCi(ci);
        },
        onDrop: (e) => {
          if (dragCi === null) return;
          e.preventDefault();
          e.stopPropagation();         // the page below also accepts drops
          if (dragCi !== ci) onReorder(dragCi, ci);
          end();
        },
      }),

      // Drawn on EVERY card at the target field, because the reorder applies
      // to every card. position:relative is layout-neutral.
      fieldStyle: (rowId, ci) => ({
        position: 'relative',
        ...(dragCi !== null && dropCi === ci && dragCi !== ci
          ? { boxShadow: 'inset 0 2px 0 0 var(--accent, #b6ff3a)' }
          : null),
        ...(dragCi === ci ? { opacity: 0.45 } : null),
      }),

      handle: (rowId, ci) => {
        const showing = hover && hover.rowId === rowId && hover.ci === ci;
        if (!showing && dragCi !== ci) return null;
        return (
          <span
            key="pl-field-grip"
            draggable
            role="button"
            tabIndex={-1}
            aria-label={labels.reorder || 'Reorder field'}
            title={labels.reorder || 'Reorder field'}
            // Stop the mousedown before the canvas's own selection/drag logic
            // sees it — otherwise grabbing the grip also selects the card.
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
            onDragStart={(e) => {
              e.stopPropagation();
              e.dataTransfer.effectAllowed = 'move';
              // 🔑 MARKÖREN MÅSTE SÄTTAS FÖRST. Utan den trodde tolknings-
              // overlayen (BrandIngestOverlay) att detta var en URL/fil som
              // släpptes i fönstret: den räknar `text/plain` som nyttolast, och
              // raden under sätter just text/plain. Följden var att ett försök
              // att flytta ett fält tände "släpp för att tolka"-läget, och ett
              // släpp som missade fältet gav ett import-fel. Mätt 2026-08-26.
              e.dataTransfer.setData(INTERNAL_DRAG_TYPE, '1');
              // Firefox refuses to start a drag without a text payload.
              e.dataTransfer.setData('text/plain', String(ci));
              setDragCi(ci);
            }}
            onDragEnd={end}
            style={{
              position: 'absolute',
              left: -15,
              top: 1,
              width: 12,
              lineHeight: '12px',
              fontSize: 11,
              textAlign: 'center',
              cursor: 'grab',
              userSelect: 'none',
              color: 'var(--fg-3, #8b8b96)',
              // The grip is chrome, not catalog content — never let it inherit
              // the brand font or colour of the field it sits beside.
              fontFamily: 'ui-sans-serif, system-ui, sans-serif',
              opacity: dragCi === ci ? 1 : 0.75,
            }}
          >
            ⠿
          </span>
        );
      },
    };
  }, [enabled, hover, dragCi, dropCi, onReorder, end, labels.reorder, onFieldContextMenu]);
}
