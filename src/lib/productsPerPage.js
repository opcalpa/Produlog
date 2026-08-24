// "Hur många produkter får plats på en sida?" — användarens språk, översatt
// till verktygets (kolumner × rader).
//
// cardsPerRow är verktygets begrepp; "produkter per sida" är användarens. Den
// här filen är bryggan, och den bor i lib/ för att BÅDE Kaisa (commandRules)
// och Inspectorns fritextfält ska räkna likadant — två svar på samma fråga är
// värre än inget svar.
//
// 🔑 DEN MÄTER, DEN GISSAR INTE. Första försöket räknade korthöjden ur
// documentStyles (bildratio + typsnittsstorlek + paddingar). Det stämde på
// mallen det kalibrerades mot och slog 2× fel på nästa: Editorial Bold kör
// grid-renderaren, som lägger en överrad och en avdelare under bilden och
// struntar i heroFullBleed. Kortets innehåll är alltså mall-beroende på ett
// sätt en formel inte kan följa utan att duplicera fyra renderare.
//
// I stället mäts den katalog som faktiskt står på skärmen: kortets höjd, dess
// bildhöjd och spaltbredden. Skillnaden kort − bild ÄR textblocket, oavsett
// vad mallen valt att lägga där. Vid ett annat kolumnantal skalas bara bilden
// (den följer spaltbredden), medan textblocket i stort sett är sig likt.
//
// Kvar av approximationen: ett namn som radbryts i en smalare spalt gör kortet
// någon rad högre än beräknat. Därför säger Kaisa "cirka" — den riktiga
// pagineringen mäter renderad DOM och har sista ordet.

export const MIN_ITEMS_PER_ROW = 1;
export const MAX_ITEMS_PER_ROW = 6; // samma tak som reglaget i LayoutPanel

// Läs geometrin ur den renderade katalogen. Returnerar null när ingen
// produktsida står på skärmen (t.ex. i tabellvyn) — då finns inget att räkna
// på, och tystnad är ärligare än ett antagande.
export function measurePageGeometry(doc = typeof document !== 'undefined' ? document : null) {
  // Scopat till [data-page]: DocumentPreview monterar en GÖMD mät-container
  // (alla rader i en opaginerad hög, position:-9999px) medan `measuring` är
  // sant — och den ligger FÖRE de synliga sidorna i DOM-ordning. En oscopad
  // querySelector tar då ett kort ur den, och contentHeight blir hela den
  // opaginerade högen i stället för en sidas yta. Bara riktiga sidor bär
  // data-page-attributet.
  const card = doc?.querySelector('[data-page] [data-role="productCard"]');
  const grid = card?.parentElement;
  const image = card?.querySelector('[data-role="productImage"]');
  if (!card || !grid) return null;

  const cs = getComputedStyle(grid);
  // offsetWidth/offsetHeight, aldrig getBoundingClientRect: zoom-transformen
  // sitter på en förälder och skulle skala en client-rect.
  const contentWidth = grid.offsetWidth;
  const contentHeight = grid.offsetHeight;
  const cardHeight = card.offsetHeight;
  const columnWidth = card.offsetWidth;
  if (!(contentWidth > 0 && contentHeight > 0 && cardHeight > 0 && columnWidth > 0)) return null;

  const columns = cs.gridTemplateColumns.split(' ').filter(Boolean).length || 1;
  const imageHeight = image?.offsetHeight ?? 0;

  return {
    contentWidth,
    contentHeight,
    columns,
    columnWidth,
    cardHeight,
    // Bildens höjd per spaltbredd. Bär både bildratio och eventuell
    // beskärning, mätt i stället för härledd.
    imageAspect: imageHeight > 0 ? imageHeight / columnWidth : 0,
    // Allt utom bilden: text, överrad, avdelare, ram. Mall-beroende, och
    // därför just det som inte går att räkna fram.
    chromeHeight: Math.max(0, cardHeight - imageHeight),
    rowGap: parseFloat(cs.rowGap) || 0,
    columnGap: parseFloat(cs.columnGap) || 0,
  };
}

// Hur många produkter sidan rymmer vid ett givet antal per rad.
export function estimatePerPage(geo, itemsPerRow) {
  const cols = Math.round(Number(itemsPerRow) || 0);
  if (!geo || !(cols >= MIN_ITEMS_PER_ROW && cols <= MAX_ITEMS_PER_ROW)) return null;

  const columnWidth = (geo.contentWidth - (cols - 1) * geo.columnGap) / cols;
  if (columnWidth <= 0) return null;
  const cardHeight = columnWidth * geo.imageAspect + geo.chromeHeight;
  if (cardHeight <= 0) return null;
  // Sista raden behöver ingen mellanrumsrad efter sig: n rader kostar
  // n*(kort + gap) − gap.
  const rowsPerPage = Math.max(1, Math.floor((geo.contentHeight + geo.rowGap) / (cardHeight + geo.rowGap)));

  return { itemsPerRow: cols, rowsPerPage, perPage: cols * rowsPerPage };
}

// Vilket antal per rad kommer närmast ett önskat antal produkter per sida?
// Vid lika bra träff vinner FÄRRE per rad — större bilder är den premium-
// tolkningen, och det är den katalogen säljer på.
export function solveItemsPerRow(geo, target) {
  const want = Math.round(Number(target));
  if (!geo || !(want > 0)) return null;

  let best = null;
  for (let cols = MIN_ITEMS_PER_ROW; cols <= MAX_ITEMS_PER_ROW; cols += 1) {
    const est = estimatePerPage(geo, cols);
    if (!est) continue;
    const distance = Math.abs(est.perPage - want);
    if (!best || distance < best.distance) best = { ...est, distance };
  }
  return best;
}
