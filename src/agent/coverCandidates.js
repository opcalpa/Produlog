// Omslagets bildbevis — källneutralt (kortet `ur-goatlane-cover-void`).
//
// Mätt 2026-09-01 på goatlane.com: importen hämtade typsnitt, färger och
// logotyp, men framsidan renderades som ordmärke + avdelare på vitt — trots att
// feeden bar 76 produkter med upp till tio bilder var. `generateCatalog` satte
// namn, story, färger och logga men rörde ALDRIG framsidans `heroImage`.
// Tomrummet var alltså konstruerat, inte en hämtningsbugg.
//
// 🔑 FLEXIBILITETS-PRINCIPEN. Den här filen vet ingenting om Shopify, Woo eller
// någon annan plattform. Den läser den FÄRDIGTYPADE tabellen — samma form varje
// dörr redan normaliserar till (butik, feed, CSV, mapp, och det som kommer
// härnäst). En ny källa behöver därför inte röra den här koden alls: kan den
// producera en bildkolumn får den omslagskandidater gratis.
//
// Varför den FÖRSTA raden och inte "den bästa": handlarens egen sortering är en
// kuratering vi inte har rätt att gissa oss förbi (samma insikt som
// kapitelordningen bygger på). Utan bevis för vad som är vackrast är "det hon
// själv visar först" det ärligaste valet — och det är hennes att byta.

/** Första bildkolumnen i en typad tabell, eller -1. */
export function heroColumnIndex(headers = []) {
  return headers.findIndex((h) => h?.type === 'image-library' || h?.type === 'image');
}

// ── Miljöbild före packshot ──────────────────────────────────────────────────
//
// Calle 2026-09-01: "om jag INTE vill ha en produktbild som front page
// bakgrund, vilket är sjukt rimligt? kan vi inte identifiera tillräckligt
// högupplösta miljö/mood-bilder som passar bättre på en front?"
//
// MÄTT innan bygget, två hypoteser:
//   · Bildformat (liggande = miljö)? FÖLL — alla 423 goatlane-bilder är
//     stående, ratio-grinden hade gett noll kandidater. Formeln som stämmer på
//     första testfallet är farligast; den här stämde inte ens där.
//   · Filnamnet? HÖLL — 28 bilder heter bokstavligen "Lifestyle" i goatlanes
//     feed. Handlare NAMNGER sina mood-bilder (Lifestyle, Campaign, Model…),
//     och namnet följer med i URL:en genom varje dörr: butik, feed, CSV, mapp.
//     Källneutralt gratis.
//
// Upplösningsgolvet ur Calles fråga är MEDVETET utelämnat: bildens mått går
// inte att läsa ur en URL källneutralt (Shopifys feed-metadata överlever inte
// tabellformen). Hellre ärligt utan golv än ett golv som bara fungerar för en
// dörr. `wow-cover-blur-lifestyle` bär uppföljningen (og:image + blur-behind).
const MOOD_HINT_RE = /lifestyle|campaign|editorial|moodboard|mood[-_]|model|hero|worn|on[-_]?body|action|ambience|interior|milj(o|ö)/i;

/** Är URL:en en trolig miljö-/kampanjbild, att döma av handlarens eget filnamn? */
export function looksLikeMoodImage(url) {
  const name = String(url || '').split('/').pop() || '';
  return MOOD_HINT_RE.test(name);
}

/**
 * Omslagskandidater ur en typad tabell, i den ordning källan gav dem.
 *
 * @param {object[]} headers  typade headers
 * @param {object[]} rows     rader ({ cells: [] })
 * @param {number}   limit    hur många kandidater som mest
 * @returns {string[]} unika, http(s)-adresser eller data-URI:er
 */
export function coverCandidates(headers = [], rows = [], limit = 5) {
  // ALLA bildkolumner, inte bara hjältens: miljöbilderna ligger nästan aldrig
  // först i en produkts bildserie (mätt: goatlanes "Lifestyle"-bilder är bild
  // 2–5) — de bor i "Fler bilder". Celler kan bära flera URL:er separerade med
  // komma (butiksadapterns form), så de splittras.
  const imageCols = headers
    .map((h, i) => (h?.type === 'image-library' || h?.type === 'image' ? i : -1))
    .filter((i) => i >= 0);
  if (!imageCols.length) return [];

  const mood = [];
  const plain = [];
  const seen = new Set();
  const take = (v) => {
    if (!v || seen.has(v)) return;
    if (!/^(https?:\/\/|data:image\/)/i.test(v)) return;
    seen.add(v);
    (looksLikeMoodImage(v) ? mood : plain).push(v);
  };
  for (const row of rows) {
    for (const ci of imageCols) {
      const raw = row?.cells?.[ci];
      // En tom cell hoppas över utan att avbryta: den första produkten kan
      // sakna bild i en butik där resten har det (byredo-roten 2026-08-27).
      if (typeof raw !== 'string' || !raw.trim()) continue;
      for (const part of raw.split(/\s*,\s*/)) take(part.trim());
    }
  }
  // Miljöbilderna först (i källans ordning), sedan packshots (i källans
  // ordning). Handlarens egen sekvens respekteras inom varje grupp — samma
  // princip som kapitelordningen.
  return [...mood, ...plain].slice(0, limit);
}

/**
 * Omslagsbilden att seeda, eller '' när datat inte bär någon.
 *
 * Tomt är ett giltigt svar: en katalog utan en enda produktbild ska få ett
 * typografiskt omslag, inte en trasig bild. Att sätta något vi inte har vore
 * samma sorts lögn som miniatyren som visade färger sidan aldrig producerade.
 */
export function pickCoverImage(headers, rows) {
  return coverCandidates(headers, rows, 1)[0] || '';
}

/**
 * Bästa omslagsbilden ur BUTIKENS EGEN SAJT, eller '' när avläsningen inte gav
 * någon.
 *
 * 🔑 KORTET `ur-site-images-never-harvested` (Calle 2026-09-03: "vi har inte
 * möjlighet att hitta några miljöbilder på den sidan som kan nyttjas på ex
 * framsida osv?").
 *
 * Två helt olika källor, och sajtens går före. Skälet är inte att den är finare
 * utan att den är KURATERAD: bilden butiken själv valt att möta besökare med på
 * sin förstasida är per definition dess kampanjbild. Produkttabellens bilder är
 * lagerhyllan — de hör till produktsidorna.
 *
 * Mätt på goatlane.com 2026-09-03: sajten ledde med en 2669×1454 hjältebanner
 * och tre lookbook-bilder i 1912×2604, medan vårt omslag visade en packshot på
 * vitt. Feedens 28 `Lifestyle`-bilder nådde oss inte heller, av ett helt annat
 * skäl (produkttaket — `ur-lifestyle-cut-by-product-cap`). Två hål, ett i varje
 * källa; det här kortet stoppar det ena.
 *
 * Ordningen är serverns: störst renderad yta först, alltså den bild butiken gav
 * mest plats på sin egen sida. Tom lista är ett giltigt svar — då står datats
 * val kvar precis som förr.
 *
 * @param {Array<{src:string}|string>} siteImages  kandidater från capture-site
 * @returns {string}
 */
export function pickSiteCoverImage(siteImages = []) {
  for (const c of siteImages || []) {
    const src = typeof c === 'string' ? c : c?.src;
    if (typeof src === 'string' && /^https?:\/\//i.test(src.trim())) return src.trim();
  }
  return '';
}
