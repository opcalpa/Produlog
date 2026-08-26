import { useCallback, useMemo, useRef, useState } from 'react';
import { INTERNAL_DRAG_TYPE } from '../../lib/dragTypes';

// Drag a FIELD on a card to reorder every card (catalog-direct-manipulation).
//
// Three constraints shaped this, and breaking any one of them is a real bug:
//
// 1. THE FIELDS ARE ALREADY CLICK-TO-SELECT. A drag must therefore never start
//    on a plain mousedown on the text — only from the grip that appears on
//    hover. Otherwise every attempt to select a price becomes an accidental
//    reorder.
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
// 🔑 FYRA FEL SOM GJORDE GREPPET OGRIPBART (Calle 2026-08-26, på live: "nej
// det funkar inte och nej det är inte tydligt visuellt heller"):
//
//   a. ETT 3 PX TOMRUM. Greppet låg på left:-15 med bredd 12 → högerkant vid
//      -3. Det renderas bara medan pekaren är över fältet, och mouseleave
//      eldar så fort pekaren lämnar fältet OCH alla dess barn. Att korsa
//      tomrummet lämnade fältet → greppet avmonterades innan man nådde det.
//      Mätt på prod: fält.left=374, grepp.right=371. Nu ligger greppets
//      högerkant EXAKT på fältets vänsterkant — ingen luft att falla i.
//   b. HOVER SLÄCKTES SYNKRONT. Även utan tomrum kan en snabb rörelse ge ett
//      mouseleave före greppets mouseenter. Avmonteringen är nu fördröjd
//      (120 ms) och avbryts om pekaren når greppet.
//   c. TEXTEN VAR DRAGBAR. Att dra i själva ordet startade webbläsarens eget
//      text-drag (blå markering i Calles skärmbild) — som dessutom var det
//      som tände tolknings-overlayen (dragTypes.js). Fältet har nu
//      user-select:none och avbryter native dragstart; greppet stoppar
//      propagation så dess eget drag går fri.
//   d. OSYNLIGT. 12 px grå glyf utan bakgrund mot ett beige papper. Nu en
//      liten pill med kontrastbakgrund och egen färg som INTE ärver mallens
//      typografi, och hela radhöjden som träffyta.
//
// `onReorder(fromColumnIndex, toColumnIndex)` is called on drop; when it is
// absent the hook is inert and renders nothing (the PDF and measuring passes).

const GRIP_W = 16;      // träffytans bredd
// 🔑 Hur långt UTANFÖR fältets vänsterkant greppet får sticka. Första
// versionen la hela greppet i marginalen (left: -16) — och på mallar där
// kortet saknar inre marginal (mätt på prod 2026-08-26: fält = kort = rutnät
// = x 408) låg det helt utanför rutnätet, som klipper med overflow:hidden.
// Lokalt hade kortet 10 px marginal, därför "fungerade" det där. En rännsten
// finns inte på alla mallar; greppets MITT måste ligga inne i fältets ruta,
// där ingen förfader kan klippa bort den (fältets egen klippning lyfts vid
// hover, se fieldStyle). 4 px utanför, 12 px över textens början.
const GRIP_OUTSET = 4;
const HOVER_LINGER = 120;

export default function useFieldDrag(onReorder, labels = {}, onFieldContextMenu) {
  const enabled = typeof onReorder === 'function';
  const [hover, setHover] = useState(null);   // { rowId, ci } — which grip shows
  const [dragCi, setDragCi] = useState(null); // the column being dragged
  const [dropCi, setDropCi] = useState(null); // the column it would land on
  const leaveTimer = useRef(null);

  const end = useCallback(() => { setDragCi(null); setDropCi(null); }, []);

  const cancelLeave = useCallback(() => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }
  }, []);

  // Fördröjd avmontering (fel b): ger pekaren tid att landa på greppet.
  const scheduleLeave = useCallback((rowId, ci) => {
    cancelLeave();
    leaveTimer.current = setTimeout(() => {
      leaveTimer.current = null;
      setHover((h) => (h && h.rowId === rowId && h.ci === ci ? null : h));
    }, HOVER_LINGER);
  }, [cancelLeave]);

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
        onMouseEnter: () => { cancelLeave(); setHover({ rowId, ci }); },
        onMouseLeave: () => scheduleLeave(rowId, ci),
        // Fel c: ett drag som börjar på TEXTEN är webbläsarens eget text-drag,
        // inte vårt. Greppet stoppar propagation i sin egen onDragStart, så
        // det här når bara drag som INTE kom från greppet.
        onDragStart: (e) => { e.preventDefault(); },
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
      // to every card. position:relative is layout-neutral; user-select:none
      // stops the blue text highlight that made a drag look like a selection.
      //
      // 🔑 DET RIKTIGA SKÄLET TILL ATT GREPPET ALDRIG GICK ATT TA I (mätt
      // 2026-08-26, efter att tre andra hypoteser fallit — glappet, hovern,
      // sidopanelen): fälten klampar texten med `overflow: hidden` +
      // -webkit-line-clamp. Greppet ligger i marginalen UTANFÖR fältets box
      // och KLIPPTES BORT — det fanns i DOM:en, räknades som synligt, men gick
      // inte att träffa (elementFromPoint vid dess egen mitt gav fältets
      // förälder). Så länge fältet hovras släpper vi klippningen. Uppmätt
      // säkert: boxens höjd är identisk med hidden och visible (13→13 px, ett
      // fyra raders namn 26→26), och texten spiller inte utanför boxen —
      // klampningen sköts av -webkit-box-layouten, inte av overflow. Alltså
      // noll layoutpåverkan, och mätpasset (där hooken är inert) är orört.
      fieldStyle: (rowId, ci) => ({
        position: 'relative',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...((hover && hover.rowId === rowId && hover.ci === ci) || dragCi === ci
          ? { overflow: 'visible' }
          : null),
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
            // Greppet är ett barn av fältet: att nå det räknas som att stanna
            // kvar i fältet — men bara om det inte finns luft emellan (fel a).
            onMouseEnter={cancelLeave}
            // Stop the mousedown before the canvas's own selection/drag logic
            // sees it — otherwise grabbing the grip also selects the card.
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
            onDragStart={(e) => {
              // Stoppa propagation FÖRST: fältets egen onDragStart ovanför
              // avbryter alla drag som inte kommer härifrån.
              e.stopPropagation();
              e.dataTransfer.effectAllowed = 'move';
              // Märket måste sättas först, annars tror tolknings-overlayen att
              // detta är en URL som släpps i fönstret (dragTypes.js).
              e.dataTransfer.setData(INTERNAL_DRAG_TYPE, '1');
              // Firefox refuses to start a drag without a text payload.
              e.dataTransfer.setData('text/plain', String(ci));
              setDragCi(ci);
            }}
            onDragEnd={end}
            style={{
              position: 'absolute',
              // Mitten INNE i fältet (se GRIP_OUTSET) — inget tomrum att falla
              // i (fel a), och ingen förfader som kan klippa bort träffytan.
              left: -GRIP_OUTSET,
              top: 0,
              bottom: 0,
              width: GRIP_W,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'grab',
              userSelect: 'none',
              // Grip = chrome, never catalog content: own font, own colour,
              // own contrast — never the brand's serif or paper tone (fel d).
              fontFamily: 'ui-sans-serif, system-ui, sans-serif',
              fontSize: 11,
              lineHeight: 1,
              color: dragCi === ci ? 'var(--bg, #fff)' : 'var(--fg, #16161a)',
              background: dragCi === ci ? 'var(--accent, #4b4bd6)' : 'rgba(255,255,255,0.92)',
              boxShadow: '0 0 0 1px rgba(0,0,0,0.18), 0 1px 2px rgba(0,0,0,0.12)',
              borderRadius: 3,
              opacity: 1,
              zIndex: 2,
            }}
          >
            ⠿
          </span>
        );
      },
    };
  }, [enabled, hover, dragCi, dropCi, onReorder, end, cancelLeave, scheduleLeave, labels.reorder, onFieldContextMenu]);
}
