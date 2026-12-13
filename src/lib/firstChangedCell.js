/**
 * Första cellen som skiljer två versioner av tabellen åt, i radernas ordning.
 * Ångra och Gör om flyttar markeringen dit, som i Sheets: man ser vad som
 * kom tillbaka (tabellronden 23 nov, B16). Raderna jämförs på id; en rad som
 * bara finns i den ena versionen räknas som ändrad i sin första cell.
 * Returnerar { rowId, ci } eller null.
 */
export function firstChangedCell(beforeRows, afterRows, hidden = () => false) {
  const before = new Map((beforeRows || []).map((r) => [r.id, r]));
  for (const row of afterRows || []) {
    const old = before.get(row.id);
    const cells = row.cells || [];
    if (!old) {
      const ci = cells.findIndex((_, i) => !hidden(i));
      return ci >= 0 ? { rowId: row.id, ci } : null;
    }
    if (old === row) continue;
    const oc = old.cells || [];
    const n = Math.max(cells.length, oc.length);
    for (let ci = 0; ci < n; ci++) {
      if (hidden(ci)) continue;
      if (String(cells[ci] ?? '') !== String(oc[ci] ?? '')) return { rowId: row.id, ci };
    }
  }
  return null;
}
