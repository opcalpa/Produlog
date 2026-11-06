// Vilken färg syns bakom en genomskinlig produktbild? (Garbo&Friends, 2026-11-06)
//
// PDF-exporten komprimerar stora bilder till JPEG, och JPEG har ingen
// genomskinlighet: det genomskinliga blev SVART. Att låta bilden vara orörd
// räddar färgen men bäddar in källan i full upplösning (Garbos 24 produkter:
// 37 MB, för stort för ett mejl). Rätt svar är det läsaren redan ser: bildens
// genomskinliga delar visar bildrutans bakgrund. Måla den färgen under bilden
// och komprimera som vanligt, så blir PDF:en pixel för pixel som skärmen.
//
// Ren funktion över de beräknade stilarna, inifrån och ut (bilden själv först,
// sedan föräldrarna upp till sidan). Ger null när det som syns bakom inte är
// en enda tät färg (en bakgrundsbild, en toning, en halvgenomskinlig färg över
// något annat): då ska bilden lämnas orörd.

function alphaOf(color) {
  const s = String(color || '').trim().toLowerCase();
  if (!s || s === 'transparent') return 0;
  const m = s.match(/^rgba?\(([^)]+)\)$/);
  if (!m) return 1; // namngiven färg eller hex: tät
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 4) return 1;
  const a = parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
  return Number.isFinite(a) ? a : 1;
}

/**
 * @param {Array<{backgroundColor?: string, backgroundImage?: string}>} chain
 *   beräknade stilar från bilden och utåt
 * @param {string} [fallback='#ffffff'] färgen när ingen nivå målar något (papperet)
 * @returns {string|null} den täta färgen som syns bakom, eller null
 */
export function solidBackdrop(chain = [], fallback = '#ffffff') {
  for (const cs of chain) {
    if (cs?.backgroundImage && cs.backgroundImage !== 'none') return null;
    const a = alphaOf(cs?.backgroundColor);
    if (a === 0) continue;
    if (a < 1) return null;
    return cs.backgroundColor;
  }
  return fallback;
}
