// En begäran om att tabellen ska filtrera till en lucka ("Visa i tabellen" i
// Kaisas lista, kort `tbl-one-help-slot-kaisa`). Tabellen kan vara monterad
// eller inte (Kaisa öppnad i katalogen): begäran ligger kvar tills tabellen
// tar den, och ett event väcker en tabell som redan står framme.

let pending = null;
export const TABLE_HEALTH_FILTER_EVENT = 'produlog:table-health-filter';

export function requestTableHealthFilter(id) {
  pending = id;
  window.dispatchEvent(new CustomEvent(TABLE_HEALTH_FILTER_EVENT, { detail: { id } }));
}

/** Ta begäran (en gång). */
export function takeTableHealthFilter() {
  const id = pending;
  pending = null;
  return id;
}
