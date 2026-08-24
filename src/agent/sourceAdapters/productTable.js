// Den gemensamma sömmen för ALLA produktkällor (feed-URL, Shopify, Woo…).
//
// Kontraktet är avsiktligt litet: en adapter gör `källa → records`, där en
// record är ett platt `{ kolumnnamn: värde }`-objekt. Den här filen gör
// `records → { headers, rows }` i exakt den form parseCSV redan producerar,
// så resten av kedjan (inferColumnTypes → buildCatalogPlan → applyCatalogPlan)
// är oförändrad. Ingen ny datamodell, ingen parallell renderare.
//
// Varför inte låta varje adapter bygga headers/rows själv: det är precis den
// två-bilder-av-datat-klass som redan kostat oss fyra gånger. En källa som
// råkar ordna kolumnerna annorlunda ger en annan katalog av samma data.

/**
 * Stabil kolumnordning ur en lista records.
 *
 * Ordningen följer FÖRSTA förekomsten över hela materialet, inte bara första
 * raden — en feed där rad 1 saknar "Färg" men rad 300 har den ska ändå få en
 * Färg-kolumn. Kolumner som är tomma i ALLA rader tas bort: en importerad
 * katalog full av tomma kolumner läser som trasig, och användaren måste städa
 * bort dem för hand innan hen ser något värde.
 */
export function columnsFromRecords(records, { preferredOrder = [] } = {}) {
  const seen = [];
  const nonEmpty = new Set();
  for (const rec of records) {
    for (const key of Object.keys(rec)) {
      if (!seen.includes(key)) seen.push(key);
      const v = rec[key];
      if (v !== undefined && v !== null && String(v).trim() !== '') nonEmpty.add(key);
    }
  }
  const kept = seen.filter((k) => nonEmpty.has(k));
  // Kända kolumner först i sin kanoniska ordning, resten i påträffad ordning.
  const ranked = preferredOrder.filter((k) => kept.includes(k));
  const rest = kept.filter((k) => !ranked.includes(k));
  return [...ranked, ...rest];
}

/**
 * records → { headers, rows } i parseCSV:s form: headers = [{ id, name, type }],
 * rows = [{ id, cells: [] }]. Typen lämnas 'text' här — typningen görs av
 * `typeTable` i buildCatalogPlan, som är den enda källan för den regeln.
 */
export function tableFromRecords(records, { preferredOrder = [] } = {}) {
  const list = Array.isArray(records) ? records : [];
  const columns = columnsFromRecords(list, { preferredOrder });
  let nextId = 1;
  const headers = columns.map((name) => ({ id: String(nextId++), name, type: 'text' }));
  const rows = list.map((rec) => ({
    id: String(nextId++),
    cells: columns.map((c) => {
      const v = rec[c];
      return v === undefined || v === null ? '' : String(v);
    }),
  }));
  return { headers, rows };
}
