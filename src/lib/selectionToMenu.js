// Klick i katalogen → vänstermenyn visar VAR saken styrs.
//
// Calle 2026-08-26: "när man klickar på produkterna i katalogens tabell eller
// kort, kan man tas till vänstermenyns Content-del så att den öppnas med
// Columns och Product info expanderade … klickar man på en column header så
// kanske det headervärdet ska indikeras diskret i denna Product info-lista?
// Samtidigt som Inspectorn kan visa aktuellt selekterat objekts info, så dessa
// inte krockar med varandra."
//
// Spegelbilden av `previewReveal` (meny → canvas); det här är canvas → meny.
// Cowork berömde 2026-08-26 att kolumndraget i tabellen omedelbart syntes i
// Produktinfo ("samma sanning, inte två") — det här gör kopplingen synlig i
// BÅDA riktningarna.
//
// 🔑 INGEN NY DATA BEHÖVS. Selektionens id bär redan kolumnen:
//   `col-<headerId>::title`      kolumnrubrik i tabell-läget
//   `row-<rowId>::col-<headerId>` en cell
//   `row-<rowId>::name|image|card|eyebrow|rule`  kortets delar
//   `cat-<type>::<value>`        en kategori
// Att LÄSA id:t är därför hela funktionen; alternativet — att koppla varje
// renderare till menyn — hade betytt en ny koppling per objektslag.
//
// Inspektorn rörs aldrig härifrån. Två ytor, två frågor: Inspektorn svarar på
// "vad är valt?", menyn på "var ändrar jag det?". Det är så de slutar krocka.

/**
 * @param {{id:string, role:string}|null} selection
 * @param {object} ctx
 * @param {Array<{name:string}>} ctx.headers
 * @param {number} [ctx.nameColumnIndex]
 * @returns {{section:'content', open:string[], columnIndex:number|null,
 *            productRowId:string|null, category:string|null}|null}
 *   `null` = rör inte menyn.
 */
export function menuTargetOf(selection, ctx = {}) {
  const id = selection?.id;
  if (!id || typeof id !== 'string') return null;

  const { headers = [], nameColumnIndex = null } = ctx;
  const indexOfHeaderId = (headerId) => {
    if (!headerId) return null;
    const i = headers.findIndex((h) => String(h?.id ?? '') === String(headerId));
    return i >= 0 ? i : null;
  };
  const target = (patch) => ({
    section: 'content', open: ['products', 'columns', 'productInfo'],
    columnIndex: null, productRowId: null, category: null, ...patch,
  });

  // Kolumnrubrik: `col-<headerId>::title`
  const col = /^col-(.+)::title$/.exec(id);
  if (col) return target({ columnIndex: indexOfHeaderId(col[1]) });

  // Cell: `row-<rowId>::col-<headerId>` — både kolumnen OCH produkten är kända.
  const cell = /^row-(.+)::col-(.+)$/.exec(id);
  if (cell) return target({ productRowId: cell[1], columnIndex: indexOfHeaderId(cell[2]) });

  // Kortets delar. `name` pekar på namnkolumnen; bild och kort har ingen egen
  // kolumn, men produkten är känd — och att peka ut produkten är svaret på
  // "var ändrar jag det här?" även då.
  const part = /^row-(.+)::(name|image|card|eyebrow|rule)$/.exec(id);
  if (part) {
    return target({
      productRowId: part[1],
      columnIndex: part[2] === 'name' ? nameColumnIndex : null,
    });
  }

  // Kategori: `cat-<type>::<value>` → filterträdet, inte fältlistan.
  const cat = /^cat-([^:]+)::(.+)$/.exec(id);
  if (cat) return target({ category: cat[2], open: ['products', 'columns'] });

  // Sidobjekt (page::page, omslagets delar, fria objekt) har ingenting i
  // vänstermenyn att peka på. Att öppna Innehåll då hade varit brus.
  return null;
}
