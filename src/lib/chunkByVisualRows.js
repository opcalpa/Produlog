// chunkByVisualRows — sidbrytningen som REN funktion.
//
// Vandringen låg ordagrant duplicerad i useCardPagination och useGridPagination
// (samma 45 rader, två filer). Så länge den satt inne i en hook gick den varken
// att testa utan DOM eller att köra per KAPITEL — och kapitel med egen layout
// (`chapter-scoped-layout`) behöver exakt den här logiken, en gång per körning.
//
// Funktionen är lyft utan ändring i beteende (samma 1 px-tolerans, samma
// keep-with-next, samma oversized-flagga). Den ENDA avsiktliga skillnaden är
// dokumenterad vid `carriedHeight` nedan.
//
// En "visuell rad" definieras av `top`: element som delar top (inom 1 px) hör
// till samma rad i CSS-gridet och bryts aldrig isär — annars hade ett 2×2-kort
// kunnat delas mitt itu.

/**
 * @param items [{ top, bottom, row }] i DOM-ordning, mätt i px relativt griden
 * @param contentHeight användbar höjd per sida i px
 * @returns { chunks: row[][], oversized: boolean[] }
 */
export function chunkByVisualRows(items, contentHeight) {
  if (!items || items.length === 0) return { chunks: [], oversized: [] };

  const chunks = [];
  const oversized = [];
  // Chunken bär ITEMS (rad + geometri) och plockas ned till rader först när den
  // pushas — annars går måtten förlorade precis där keep-with-next behöver dem.
  let current = [];
  let currentOversized = false;
  let pageTopOffset = items[0].top;

  const push = (list, over) => {
    if (!list.length) return;
    chunks.push(list.map((it) => it.row));
    oversized.push(over);
  };

  for (let i = 0; i < items.length; ) {
    // Samla alla element som hör till den här visuella raden.
    const rowTop = items[i].top;
    let rowBottom = items[i].bottom;
    let j = i + 1;
    while (j < items.length && Math.abs(items[j].top - rowTop) < 1) {
      rowBottom = Math.max(rowBottom, items[j].bottom);
      j += 1;
    }

    const heightIfIncluded = rowBottom - pageTopOffset;

    if (current.length > 0 && heightIfIncluded > contentHeight) {
      // Keep-with-next: en gruppheader får aldrig bli ensam kvar längst ned —
      // den följer med sina produkter till nästa sida.
      const carried = [];
      while (current.length > 0 && current[current.length - 1]?.row?._groupHeader) {
        carried.unshift(current.pop());
      }
      push(current, currentOversized);

      // 🔑 KEEP-WITH-NEXT FÅR INTE BLI ETT LÖFTE SOM INTE GÅR ATT HÅLLA.
      // Är kapitelrubriken så hög att den + första produktraden ändå inte ryms
      // (mätt i prod 2026-08-26: editorial-rubrik med kategoribild 589 px +
      // kort 555 px = 1144 mot 1067 användbara), bar den gamla koden rubriken
      // framåt om och om igen och packade dem tillsammans ändå — resultatet
      // blev en sida där korten stack ut 107 px UTANFÖR papperet, utan att
      // någon flagga tändes. Rätt tryckbeteende är då att rubriken får en egen
      // sida, precis som `full-page`-arketypen redan gör.
      const carriedHeight = carried.length
        ? carried[carried.length - 1].bottom - carried[0].top
        : 0;
      if (carried.length && carriedHeight + (rowBottom - rowTop) > contentHeight) {
        push(carried, false);
        current = [];
        pageTopOffset = rowTop;
      } else {
        current = carried;
        pageTopOffset = carried.length ? carried[0].top : rowTop;
      }
      currentOversized = false;
    }

    // En enskild visuell rad som är högre än hela sidan kan inte delas — flagga
    // sidan så renderaren släpper klippningen i stället för att tyst kapa den.
    if (current.length === 0 && rowBottom - rowTop > contentHeight) {
      currentOversized = true;
    }

    for (let k = i; k < j; k += 1) current.push(items[k]);
    i = j;
  }

  push(current, currentOversized);
  return { chunks, oversized };
}

/** Läs mätta tal ur en gridcontainers barn. Enda DOM-beroende steget. */
export function measureItems(container, rows) {
  const children = Array.from(container.children);
  if (children.length !== rows.length) return null; // mismatch → anroparen faller tillbaka
  return children.map((el, i) => ({
    top: el.offsetTop,
    bottom: el.offsetTop + el.offsetHeight,
    row: rows[i],
  }));
}
