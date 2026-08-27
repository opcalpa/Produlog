// Kortets EFFEKTIVA fältordning, publicerad av renderaren.
//
// Kort `field-menu-alt-arrows`: högerklicksmenyn kunde redan flytta ett fält
// upp/ner, men bara för att renderaren SKICKAR MED ordningen i just det
// anropet (`onFieldContextMenu(ci, x, y, cardTextOrder)`). Tangentvägen har
// inget sådant anrop — och ordningen går inte att härleda utanför renderaren:
// den är resultatet av `resolveCardFieldOrder` över `cardFieldOrder`,
// synliga kolumner, rollkolumner och mallens regler.
//
// Att räkna ut den en andra gång i CatalogPage hade varit exakt det fel den
// här kodbasen redan skrivit kort om: MÄT, HÄRLED INTE. Så renderaren
// publicerar sin egen sanning här, och tangentvägen läser den.
//
// Medvetet en modulvariabel och inte en store: värdet är en ren spegling av
// senaste rendering, ingen komponent ska rendera om när det ändras, och en
// zustand-prenumeration hade gett en re-render per rad-rendering.

let order = null;

export function publishCardFieldOrder(next) {
  // Referensjämförelse räcker inte (renderaren bygger en ny array per
  // rendering), men värdet är litet — jämför innehållet så vi inte skriver
  // varje gång utan att något faktiskt ändrats.
  if (Array.isArray(next) && Array.isArray(order)
    && next.length === order.length && next.every((v, i) => v === order[i])) return;
  order = Array.isArray(next) ? [...next] : null;
}

export function readCardFieldOrder() {
  return order;
}

// Bara för tester: nollställ mellan fall.
export function resetCardFieldOrder() {
  order = null;
}
