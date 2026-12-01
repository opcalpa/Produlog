// Hjälprutorna (.pl-tt) centreras under sin knapp. Nära en skärmkant rann en
// lång text utanför (Calle 2026-12-01, ⓘ i inspektorns rot). En lyssnare för
// hela appen: vid hovring mäts knappen, och ligger den närmare kanten än en
// halv ruta (högst 240 px bred) fästs rutan mot den kanten i stället.
const HALF = 128;

export function installTooltipEdge(doc = document) {
  if (!doc || doc.__plTooltipEdge) return;
  doc.__plTooltipEdge = true;
  doc.addEventListener('mouseover', (e) => {
    const el = e.target?.closest?.('.pl-tt');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const mid = r.left + r.width / 2;
    const w = doc.documentElement.clientWidth || window.innerWidth;
    const edge = mid + HALF > w ? 'end' : mid - HALF < 0 ? 'start' : '';
    if (edge) el.setAttribute('data-tt-edge', edge);
    else el.removeAttribute('data-tt-edge');
  }, true);
}
