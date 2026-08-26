// chunkByVisualRows — sidbrytningen som REN funktion.
//
// Vandringen låg ordagrant duplicerad i useCardPagination och useGridPagination
// (samma 45 rader, två filer). Så länge den satt inne i en hook gick den varken
// att testa utan DOM eller att köra per KAPITEL — och kapitel med egen layout
// (`chapter-scoped-layout`) behöver exakt den här logiken, en gång per kapitel.
//
// Funktionen är lyft UTAN ändring i beteende: samma tolerans (1 px), samma
// keep-with-next på gruppheaders, samma oversized-flagga. Enda skillnaden är
// att den tar mätta tal i stället för DOM-noder, så den kan testas med siffror.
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
  let currentChunk = [];
  let currentOversized = false;
  let pageTopOffset = items[0].top;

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

    if (currentChunk.length > 0 && heightIfIncluded > contentHeight) {
      // Keep-with-next: en gruppheader får aldrig bli ensam kvar längst ned —
      // den följer med sina produkter till nästa sida.
      const carried = [];
      while (currentChunk.length > 0 && currentChunk[currentChunk.length - 1]?._groupHeader) {
        carried.unshift(currentChunk.pop());
      }
      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
        oversized.push(currentOversized);
      }
      currentChunk = carried;
      currentOversized = false;
      pageTopOffset = rowTop;
    }

    // En enskild visuell rad som är högre än hela sidan kan inte delas — flagga
    // sidan så renderaren släpper klippningen i stället för att tyst kapa den.
    if (currentChunk.length === 0 && rowBottom - rowTop > contentHeight) {
      currentOversized = true;
    }

    for (let k = i; k < j; k += 1) currentChunk.push(items[k].row);
    i = j;
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
    oversized.push(currentOversized);
  }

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
