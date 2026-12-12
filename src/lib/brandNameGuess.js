// Vilket namn en import får ge varumärket (kort `ingest-versatility-findings-2026-11-06`, bugg 1).
//
// Mätt 2026-11-06: Maria Nilsdotter (Centra) döptes till "1" ur vendor-fältet, och
// omslaget sa "1 — The Collection". Ett namn som bara är siffror, eller som bara är en
// adress ("vaxbolin.se", "www.…", "https://…"), är inget varumärkesnamn. Då tas nästa
// källa i ordningen: sajtens eget namn, märkesfältet i raderna, sist värdnamnet.

const HAS_LETTER = /\p{L}/u;
const DOMAIN_ONLY = /^(https?:\/\/)?(www\.)?[\p{L}\d-]+(\.[\p{L}\d-]+)*\.[a-z]{2,}(\/\S*)?$/iu;

/** Duger strängen som varumärkesnamn? Siffror, skiljetecken och rena adresser gör det inte. */
export function plausibleBrandName(name) {
  const clean = String(name ?? '').trim();
  if (!clean) return false;
  if (!HAS_LETTER.test(clean)) return false;
  if (/^(https?:\/\/|www\.)/i.test(clean)) return false;
  if (DOMAIN_ONLY.test(clean)) return false;
  return true;
}

/** Första kandidaten som duger, i den ordning de ges. Tom sträng om ingen gör det. */
export function pickBrandName(...candidates) {
  for (const c of candidates) {
    if (plausibleBrandName(c)) return String(c).trim();
  }
  return '';
}
