// Fältens PLATS överlever att de döljs.
//
// Kortet `cowork-hidden-field-loses-position`: Category låg på plats 4, man
// bockade av den för att se hur katalogen såg ut utan, bockade i igen — och
// den låg näst sist. Roten är att urvalet är en LISTA av index och inget mer:
// `filter(c => c !== index)` glömmer platsen, och `[...selected, index]` kan
// bara lägga sist. Ingen av dem har någonsin vetat var fältet stod.
//
// Lösningen är inte att göra urvalet till något annat — sju vägar bär det i
// dag — utan att lägga ett MINNE bredvid det: den senast kända visningsordningen
// över ALLA kolumner, av- eller ibockade. Vid återbock läses platsen därifrån.
//
// Rent och utan store-beroenden, av samma skäl som resten av lib/: regeln ska
// gå att bevisa i ett unit-test i stället för i ett UI.

/**
 * Uppdatera minnet med den ordning som gäller NU.
 *
 * Minnet är en full lista över kolumnindex i visningsordning. De valda läggs i
 * sin ordning; de som inte är valda behåller sin relativa plats från förra
 * minnet, så att ett fält som varit dolt länge inte glider bakåt varje gång
 * något annat flyttas.
 */
export function rememberOrder(memory, selected) {
  const sel = Array.isArray(selected) ? selected.filter((i) => Number.isInteger(i)) : [];
  const prev = Array.isArray(memory) ? memory.filter((i) => Number.isInteger(i)) : [];
  const selSet = new Set(sel);
  const out = [];
  let s = 0;
  // Gå igenom det gamla minnet och väv in det nya urvalet i dess ordning:
  // en position som i minnet hörde till en vald kolumn fylls av nästa valda.
  for (const idx of prev) {
    if (selSet.has(idx)) { if (s < sel.length) out.push(sel[s++]); }
    else if (!out.includes(idx)) out.push(idx);
  }
  while (s < sel.length) { const v = sel[s++]; if (!out.includes(v)) out.push(v); }
  return out;
}

/**
 * Var ska `index` in när den bockas i igen?
 *
 * Regeln: hitta närmaste FÖREGÅENDE granne i minnet som fortfarande är vald,
 * och lägg efter den. Finns ingen sådan granne hör fältet hemma först — inte
 * sist. Saknas fältet i minnet helt (aldrig sett) läggs det sist, precis som
 * förut, eftersom vi då inte vet något bättre.
 *
 * Returnerar en NY urvalslista; muterar ingenting.
 */
export function reinsertAt(memory, selected, index) {
  const sel = Array.isArray(selected) ? [...selected] : [];
  if (!Number.isInteger(index) || sel.includes(index)) return sel;
  const mem = Array.isArray(memory) ? memory : [];
  const at = mem.indexOf(index);
  if (at === -1) { sel.push(index); return sel; }

  for (let i = at - 1; i >= 0; i -= 1) {
    const pos = sel.indexOf(mem[i]);
    if (pos !== -1) { sel.splice(pos + 1, 0, index); return sel; }
  }
  // Ingen föregående granne kvar → fältet stod först.
  sel.unshift(index);
  return sel;
}
