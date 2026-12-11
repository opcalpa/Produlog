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

// 🔑 FEMTE FELET: GREPPET LÅG ÖVER DE FÖRSTA BOKSTÄVERNA. Cowork 2026-08-26
// (persona Vanessa, allvarligt): "LINA BEDLINEN SET" lästes som "▪NA BEDLINEN
// SET", och på Nordbrenn försvann B:et. Det var priset för fix (a)+(d) ovan —
// greppets mitt måste ligga INNE i fältet på mallar utan inre marginal, annars
// klipps det bort. Två sanna krav som ser motstridiga ut.
//
// De är bara motstridiga när rännstenen SAKNAS. Så vi slutar gissa och MÄTER
// den (reference_measure_dont_derive): finns det plats till vänster om fältet
// innan någon förfader klipper, läggs greppet HELT utanför texten — det är
// fallet på tabellrubrikerna (<th> har px-3) och på alla mallar med kortmarginal,
// och där gör produkten redan rätt enligt Cowork. Saknas plats SKAPAR vi den i
// stället för att täcka text: det hovrade fältet får en vänstermarginal lika
// bred som greppet, mjukt animerad. Texten flyttar sig, ingen bokstav göms.
const GRIP_GAP = 2;
const GRIP_LANE = GRIP_W + GRIP_GAP;

/**
 * Ledigt utrymme till vänster om fältet innan första KLIPPANDE förfadern, i
 * layout-pixlar.
 *
 * offsetLeft-kedjan, inte getBoundingClientRect: canvasen är zoomad, så gBCR
 * ger skalade pixlar som inte går att jämföra med greppets egen bredd (samma
 * fälla som gav ~70 px fel i fältgreppets e2e-test). offsetLeft är alltid
 * olayoutade CSS-pixlar.
 */
function gutterBeforeClip(el) {
  let x = 0;
  let node = el;
  // Ett djup-tak: en trasig/frikopplad nod ska aldrig kunna snurra här.
  for (let i = 0; i < 24 && node?.offsetParent; i += 1) {
    x += node.offsetLeft;
    const parent = node.offsetParent;
    const cs = getComputedStyle(parent);
    const clips = cs.overflow !== 'visible' || cs.overflowX !== 'visible';
    if (clips || parent.hasAttribute('data-page')) return x;
    node = parent;
  }
  return x;
}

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
          ? (e) => { e.preventDefault(); e.stopPropagation(); onFieldContextMenu(ci, e.clientX, e.clientY, { rowId, elementId: (e.target?.closest?.('[data-element-id^="row-"]') || e.currentTarget?.querySelector?.('[data-element-id^="row-"]'))?.getAttribute('data-element-id') || null }); }
          : undefined,
        // Rännstenen mäts på det FÄLT pekaren faktiskt är på — den skiljer sig
        // mellan mallar, mellan kort- och tabell-läget, och mellan första
        // kolumnen och de andra. Ett tal som stämmer på det första testfallet
        // är det farligaste av alla (reference_measure_dont_derive).
        onMouseEnter: (e) => {
          cancelLeave();
          let lane = 0;
          try { lane = gutterBeforeClip(e.currentTarget); } catch { lane = 0; }
          setHover({ rowId, ci, roomy: lane >= GRIP_LANE });
        },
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
        // 🔑 TRANSFORM, ALDRIG MARGIN/PADDING. En marginal hade krympt fältets
        // innehållsbredd → ett långt produktnamn kan radbryta → kortet växer →
        // PAGINERINGEN flyttar sig. Att hovra ett fält får aldrig kunna ändra
        // hur många sidor katalogen har. transform ritar om utan att röra
        // layouten alls, och eftersom den skapar ett containing block följer
        // greppet med fältet — greppet landar därför exakt på fältets
        // ursprungliga vänsterkant, alltså precis innanför klippgränsen.
        //
        // 🔑 OCH INGEN ÖVERGÅNG. Första versionen mjukanimerade skiftet i
        // 120 ms. Det såg bättre ut och var mätbart SÄMRE: greppet sitter inne i
        // fältet, så en animerad förflyttning gör greppet till ett RÖRLIGT MÅL.
        // E2E-testet siktade på x=408 och greppet hade hunnit till 418–434 när
        // pekaren kom fram — en hand hade missat likadant. Ett reglage som varit
        // ogripbart i veckor ska inte glida undan; skiftet sker på en gång, så
        // greppet står stilla från första bildrutan.
        ...((hover && hover.rowId === rowId && hover.ci === ci) || dragCi === ci
          ? { overflow: 'visible' }
          : null),
        // Ingen rännsten på den här mallen → skapa en, hellre än att lägga
        // greppet över bokstäverna (Cowork-fynd 1).
        ...(hover && hover.rowId === rowId && hover.ci === ci && !hover.roomy
          ? { transform: `translateX(${GRIP_LANE}px)` }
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
              // Båda hovrade fallen ger samma tal, och det är hela poängen:
              // finns en rännsten hamnar −18 i den, saknas den har fieldStyle
              // just skjutit fältet 18 px åt höger så att −18 landar på fältets
              // URSPRUNGLIGA vänsterkant — alltså precis innanför klippgränsen,
              // aldrig utanför den. Utan hover (dvs. mitt i ett drag) faller vi
              // tillbaka på det gamla säkra läget: mitten inne i fältet, som
              // ingen förfader kan klippa bort (fel a + d40e723).
              left: showing ? -GRIP_LANE : -GRIP_OUTSET,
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
