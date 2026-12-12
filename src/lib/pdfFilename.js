/**
 * Filnamnet på den exporterade PDF:en: `<varumärke>-<datum>.pdf`.
 *
 * Nordiska bokstäver skrivs om före saneringen (å/ä → a, ö/ø → o, æ → ae, och
 * övriga accenter tas bort via NFD). Utan det blev "Björk & Berries" filen
 * "bj-rk-berries-….pdf", och en nordisk grundare såg sitt namn stympat i filen
 * hon vidarebefordrar (kort pdf-filename-strips-nordic-letters).
 */
export function transliterateNordic(text) {
  return String(text || '')
    .replace(/æ/g, 'ae').replace(/Æ/g, 'AE')
    .replace(/ø/g, 'o').replace(/Ø/g, 'O')
    .replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function buildPdfFilename(brandName, date = new Date().toISOString().slice(0, 10)) {
  const brand = transliterateNordic((brandName || 'catalog').toString().trim())
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'catalog';
  return `${brand}-${date}.pdf`;
}
