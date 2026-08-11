// Bradley-Terry strength estimation via a small iterative MLE (Zermelo's
// algorithm). Turns pairwise win/loss records into a single latent "strength"
// per entrant, from which we derive an Elo-like score. Ties count as half a win
// to each side. Geometric-mean normalization keeps the strengths stable across
// iterations. ~20 lines of math, no dependencies.

// results: [{ a, b, winsA, winsB }] — a/b are entrant ids, wins may be fractional (ties).
export function fitBradleyTerry(entrants, results, iterations = 200) {
  const p = Object.fromEntries(entrants.map((e) => [e, 1]));

  for (let iter = 0; iter < iterations; iter++) {
    const wins = {};
    const denom = {};
    for (const e of entrants) {
      wins[e] = 0;
      denom[e] = 0;
    }
    for (const { a, b, winsA, winsB } of results) {
      const n = winsA + winsB;
      if (n === 0) continue;
      wins[a] += winsA;
      wins[b] += winsB;
      const share = n / (p[a] + p[b]);
      denom[a] += share;
      denom[b] += share;
    }
    for (const e of entrants) {
      if (denom[e] > 0) p[e] = wins[e] / denom[e];
    }
    // Normalize to geometric mean 1 for numerical stability.
    const logs = entrants.map((e) => Math.log(p[e] > 0 ? p[e] : 1e-9));
    const g = Math.exp(logs.reduce((s, v) => s + v, 0) / entrants.length);
    for (const e of entrants) p[e] = p[e] / g;
  }

  return p; // strengths (geometric mean ≈ 1)
}

// Elo-style score from a strength value (arbitrary 1500 anchor for readability).
export function strengthToElo(strength) {
  return Math.round(1500 + 400 * Math.log10(strength > 0 ? strength : 1e-9));
}
