// Sifferfält bredvid ett reglage (kort cat-text-size-field-bounds, UX-ronden 2026-12-07):
// fältet skrev till katalogen vid varje tangenttryck och utan gränser, så "18" blev
// först 1 och ibland 818. Nu skrivs värdet när man är klar, klämt till fältets gränser.

/** Tolka det som skrivits och kläm till [min, max]. Tomt eller skräp ger fallback. */
export function clampNumber(raw, min, max, fallback) {
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(',', '.'));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
