// fitRows — minsta förminskning som ger tre produktrader per sida.
//
// Calle 2026-11-05 (Björk, Nordic Minimal, 3 per rad, 2:3): sidan rymde två
// produktrader, så kapitlets sista rad knuffades till en ny sida och lämnade ett
// stort tomrum. "minsta förminskning som hade tillåtet iallafall 3 produktrader
// hade varit bra … undvika sådana stora vita tomrum, såvida det inte är ett
// kategori/collection byte". Och: "så länge det inte blir för litet".
//
// Stegen är de spakar som redan finns synliga i Design (bildformat och kort per
// rad), så valet går att se, ändra och ångra. Golvet: aldrig fler än 4 per rad
// på en sida, och bilden aldrig lägre än 60 % av mallens egen bildhöjd. Når
// inget steg tre rader står mallens layout kvar.

export const FIT_MIN_ROWS = 3;
export const FIT_MAX_PER_ROW = 4;
export const FIT_MIN_SCALE = 0.6;

// Bildens höjd i förhållande till dess bredd.
const RATIO_HEIGHT = { '2:3': 1.5, '3:4': 4 / 3, '1:1': 1, '4:3': 0.75, '16:9': 9 / 16 };

/**
 * Stegen från mallens läge, minsta förminskning först.
 * `scale` = ny bildhöjd / mallens bildhöjd (bredden ∝ 1 / kort per rad).
 *
 * @param {{ ratio?: string, perRow?: number }} from
 * @returns {{ productImageRatio: string, cardsPerRow: number, scale: number }[]}
 */
export function fitLadder(from = {}) {
  const ratio = RATIO_HEIGHT[from.ratio] ? from.ratio : '3:4';
  const perRow = Math.max(1, Number(from.perRow) || 3);
  const base = RATIO_HEIGHT[ratio] / perRow;
  const out = [];
  for (const [r, h] of Object.entries(RATIO_HEIGHT)) {
    // Fler kort per rad bara upp till golvet; en mall som redan har fler än
    // fyra får bara byta bildformat.
    for (let n = perRow; n <= Math.max(perRow, FIT_MAX_PER_ROW); n += 1) {
      const scale = (h / n) / base;
      if (scale >= 1 - 1e-9 || scale < FIT_MIN_SCALE - 1e-9) continue;
      out.push({ productImageRatio: r, cardsPerRow: n, scale: Math.round(scale * 1000) / 1000 });
    }
  }
  // Minst förminskning först; vid lika, behåll mallens antal per rad.
  return out.sort((a, b) => (b.scale - a.scale) || (Math.abs(a.cardsPerRow - perRow) - Math.abs(b.cardsPerRow - perRow)));
}

/** Gäller regeln den här layouten? Bara kort och rutnät har produktrader. */
export function fitApplies(ds = {}) {
  return ds.layout === 'cards' || ds.layout === 'grid';
}

/**
 * Nästa skrivning, givet mätningen. Ren funktion: hooken mäter, den här beslutar.
 *
 * @param {object} ds          dokumentets stilar (bär `fitRows`, `fitRowsFrom`, `fitRowsStep`)
 * @param {number|null} rows   uppmätta produktrader per sida
 * @returns {object|null}      patch till setDocumentStyle, eller null (inget att göra)
 */
export function nextFitStep(ds = {}, rows) {
  if (ds.fitRows !== 'pending') return null;
  if (!fitApplies(ds)) return { fitRows: 'done' };
  if (rows == null) return null; // inte mätt än
  if (rows >= FIT_MIN_ROWS) return { fitRows: 'done' };
  const from = ds.fitRowsFrom || { ratio: ds.productImageRatio || '3:4', perRow: ds.cardsPerRow ?? 3 };
  const ladder = fitLadder(from);
  const next = (ds.fitRowsStep ?? -1) + 1;
  if (next >= ladder.length) {
    // Inget steg räckte inom golvet: mallens layout står kvar.
    return { fitRows: 'done', productImageRatio: from.ratio, cardsPerRow: from.perRow, fitRowsStep: -1 };
  }
  const step = ladder[next];
  return {
    fitRowsFrom: from,
    fitRowsStep: next,
    productImageRatio: step.productImageRatio,
    cardsPerRow: step.cardsPerRow,
  };
}
