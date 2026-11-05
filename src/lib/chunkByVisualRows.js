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

/**
 * Lägg ut ALLA körningars sidor — även när en körning inte gick att mäta.
 *
 * 🔑 VARFÖR DEN HÄR FUNKTIONEN FINNS (mätt 2026-09-05, Calles goatlane-katalog).
 * Kapitel-hooken hade `if (!items) return;` mitt i sin loop, med kommentaren
 * "containern inte redo — vänta på nästa mätning". Någon nästa mätning fanns
 * inte: effekten kör bara om när dess beroenden ändras, och `measuring` var
 * redan `true`. Resultatet var en PERMANENT låsning där `pages` behöll sitt
 * startvärde — `[rows]`, alltså HELA sortimentet på EN sida. Sidan renderade
 * de sex kort som fick plats och klippte resten; innehållsförteckningen pekade
 * på samma sidnummer för varje kapitel, eftersom det bara fanns en produktsida.
 * 18 av 24 produkter försvann utan ett ord.
 *
 * Regeln som följer: **en körning som inte gick att mäta ska bidra med sina
 * rader ändå**, flaggad som oversized så renderaren släpper klippningen i
 * stället för att tyst kapa den. Att tappa en sidbrytning är ett formfel; att
 * tappa arton produkter är ett datafel, och det är alltid värre.
 *
 * @param runs [{ rows }] körningar i dokumentordning
 * @param measured items-array per körning, eller null där mätningen uteblev
 * @param contentHeight användbar höjd per sida i px
 * @returns { pages, oversized, pageRuns, unmeasured } — `unmeasured` är index
 *          på de körningar som föll tillbaka, så anroparen kan säga VARFÖR.
 */
export function planRunPages(runs, measured, contentHeight) {
  const pages = [];
  const oversized = [];
  const pageRuns = [];
  const unmeasured = [];

  for (let i = 0; i < (runs || []).length; i += 1) {
    const run = runs[i];
    if (!run?.rows?.length) continue;
    const items = measured?.[i];
    if (!items) {
      // Ingen mätning → ingen brytning. Men raderna följer med, och sidan
      // märks oversized så ingenting försvinner tyst.
      unmeasured.push(i);
      pages.push(run.rows);
      oversized.push(true);
      pageRuns.push(i);
      continue;
    }
    const { chunks, oversized: ov } = chunkByVisualRows(items, contentHeight);
    for (let k = 0; k < chunks.length; k += 1) {
      pages.push(chunks[k]);
      oversized.push(ov[k]);
      pageRuns.push(i);
    }
  }

  return { pages, oversized, pageRuns, unmeasured };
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

/**
 * Hur många PRODUKTRADER ryms på en sida? (kort `fit-three-rows`, Calle 2026-11-05)
 *
 * Mätt, aldrig härlett (reference_measure_dont_derive): radhöjden och avståndet
 * mellan rader läses ur samma `items` som sidbrytningen använder. Kapitelrubriker
 * räknas inte, för frågan är hur tätt PRODUKTERNA står.
 *
 * @param items [{ top, bottom, row }] som för chunkByVisualRows
 * @param contentHeight användbar höjd per sida i px
 * @returns {number|null} antal hela produktrader per sida, null om inget att mäta
 */
export function productRowsPerPage(items, contentHeight) {
  if (!items?.length || !(contentHeight > 0)) return null;
  const rows = [];
  for (let i = 0; i < items.length; ) {
    const top = items[i].top;
    let bottom = items[i].bottom;
    let header = !!items[i].row?._groupHeader;
    let j = i + 1;
    while (j < items.length && Math.abs(items[j].top - top) < 1) {
      bottom = Math.max(bottom, items[j].bottom);
      header = header || !!items[j].row?._groupHeader;
      j += 1;
    }
    rows.push({ top, bottom, header });
    i = j;
  }
  const median = (xs) => {
    if (!xs.length) return 0;
    const s = [...xs].sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) / 2)];
  };
  const heights = rows.filter((r) => !r.header).map((r) => r.bottom - r.top);
  const rowH = median(heights);
  if (!(rowH > 0)) return null;
  // Avståndet mellan två produktrader i följd (utan rubrik emellan).
  const pitches = [];
  for (let k = 1; k < rows.length; k += 1) {
    if (!rows[k].header && !rows[k - 1].header) pitches.push(rows[k].top - rows[k - 1].top);
  }
  const pitch = median(pitches);
  // 🔑 RUBRIKEN RÄKNAS MED (prodprov Björk 2026-11-05): utan den mättes "3
  // rader" på en sida som saknar kapitelrubrik, men ett kapitel BÖRJAR med en.
  // COLLAB-sidan rymde rubrik + 2 rader och knuffade kapitlets två sista
  // produkter vidare — exakt tomrummet regeln finns för. Finns rubriker mäts
  // sidan som rubrik + rader: från rubrikens top till nästa produktrads top.
  const leads = [];
  for (let k = 1; k < rows.length; k += 1) {
    if (rows[k - 1].header && !rows[k].header) leads.push(rows[k].top - rows[k - 1].top);
  }
  const lead = median(leads);
  const room = contentHeight - lead;
  if (!(pitch > 0)) return Math.max(1, Math.floor(room / rowH));
  return Math.max(1, Math.floor((room - rowH) / pitch) + 1);
}
