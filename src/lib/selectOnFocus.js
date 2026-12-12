// Ett adressfält markerar hela sin text när man går in i det (kort
// `ingest-versatility-findings-2026-11-06`, bugg 7). Mätt 2026-11-06: efter
// "Ångra inläsningen" stod förra adressen kvar, och det man skrev hamnade efter
// den ("satila.sehttps: /satila.com/se/nyheter"). Med allt markerat ersätter det
// man skriver eller klistrar in den gamla adressen.
//
// Ett klick fokuserar på mousedown och flyttar sedan markören på mouseup, vilket
// tar bort markeringen igen. Därför äter vi det mouseup som hör till klicket som gav
// fokus (inom en sekund); nästa klick placerar markören som vanligt. Fokus med Tab
// har inget mouseup, och stämpeln hinner bli gammal.

/** Spreadas på ett <input>: `<input {...SELECT_ALL_ON_FOCUS} … />`. */
export const SELECT_ALL_ON_FOCUS = {
  onFocus: (e) => {
    const el = e.currentTarget;
    if (!el || typeof el.select !== 'function') return;
    el.select();
    if (el.dataset) el.dataset.justFocused = String(Date.now());
  },
  onMouseUp: (e) => {
    const el = e.currentTarget;
    const at = Number(el?.dataset?.justFocused);
    if (!at) return;
    delete el.dataset.justFocused;
    if (Date.now() - at < 1000) e.preventDefault();
  },
  onBlur: (e) => {
    const el = e.currentTarget;
    if (el?.dataset?.justFocused) delete el.dataset.justFocused;
  },
};
