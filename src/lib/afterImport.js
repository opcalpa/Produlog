// afterImport.js — vad en katalog VISAR direkt efter att produkterna landat.
//
// BUGGEN DETTA LÖSER (Calle 2026-09-01: raderat varumärke → nytt → URL-import
// från Tabeller): importen fyllde tabellen korrekt och katalogen paginerade
// produktsidor — men det var ALLT den hade. Ingen framsida, ingen
// innehållsförteckning. Och när framsidan tändes för hand var den TOM, för
// ingen del av den vägen hade läst av butikens identitet.
//
// ROTEN: dörrarna har aldrig varit lika. Onboardingens generate-väg kör
// dirigenten (namn, logga, färger, omslagsbild, gruppering) och tänder
// framsidan via `resetPagesForGuest`. Dörren INNE i verktyget
// (ImportFromUrlDialog) gjorde bara `importData` — samma adress, samma butik,
// halva resultatet. Värre: `resetPagesForGuest` gäller BARA demo-läget, så
// även en INLOGGAD medlem som genererade sin katalog i onboardingen fick en
// katalog utan omslag. Standardsidorna föds `enabled: false` och ingenting
// tände dem någonsin utanför demot.
//
// Därför bor reglerna HÄR, källneutralt och på en plats: butik, feed, CSV och
// nästa dörr får samma katalog. En kopia per yta hade blivit fjärde bilden av
// samma regel som redan kostat oss fyra gånger.
//
// SKYDDSRÄCKE 1: bara befintliga publika store-actions (togglePage,
// setPageColors, setDocumentStyle, setField/setBrandLogo/setBrandColors).
// Ingen ny datamodell, ingen parallell renderare. Allt är dessutom ETT klick
// från att ångras: en tänd sida släcks i SIDOR, en omslagsbild byts på plats,
// ett förifyllt namn skrivs över.

import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import { categoryColumnsOf } from './categoryColumns';
import { groupingFromHeaders } from './grouping';
import { pickCoverImage } from '../agent/coverCandidates';
import { canWrite, makeSource } from './brandSources';

/**
 * Vilka specialsidor en FÄRDIG katalog ska visa direkt efter en import.
 *
 * Framsidan är aldrig valfri — samma dom som `pruneEmptySpecialPages` redan
 * fäller åt andra hållet ("en katalog utan omslag är inte en katalog"): den
 * vägrar släcka framsidan, men ingenting tände den. Den bär varumärkets namn
 * även utan bild, så den har alltid något att visa.
 *
 * Innehållsförteckningen tänds bara när datat bär kategorier. Den genereras ur
 * dem (TocAutoContent → tocCategories, som faller tillbaka på första
 * kategorikolumnen även utan gruppering), så utan kategorier vore den en tom
 * sida mitt i katalogen — precis den defekt `ur-goatlane-empty-collection-page`
 * handlade om.
 *
 * Baksidan tänds INTE: den renderar kontaktuppgifter, och en färsk profil har
 * inga. Tomt är ärligare än en tänd tom sida.
 */
export function specialPagesForImport(headers = []) {
  const ids = ['page_front'];
  if (categoryColumnsOf(headers).length) ids.push('page_toc');
  return ids;
}

/**
 * Tänd dem. Idempotent med flit (läser `enabled` innan den togglar): en andra
 * import ska inte kunna släcka en sida den nyss tände.
 *
 * @returns {string[]} sid-id:n som faktiskt tändes
 */
export function enableImportedSpecialPages(headers = []) {
  const lit = [];
  for (const id of specialPagesForImport(headers)) {
    const cps = useCatalogPageStore.getState();
    const page = cps.specialPages?.[id];
    if (!page || page.enabled) continue;
    cps.togglePage(id);
    lit.push(id);
  }
  return lit;
}

/**
 * Omslagsbild ur datat — samma val dirigenten gör (miljöbild före packshot).
 * Skriver aldrig över ett omslag användaren redan valt: hennes bild är
 * identitet, vår är ett förslag.
 */
export function seedCoverImage(headers = [], rows = []) {
  const cps = useCatalogPageStore.getState();
  const front = cps.specialPages?.page_front;
  if (!front || front.heroImage) return '';
  const img = pickCoverImage(headers, rows);
  if (img) cps.setPageColors('page_front', { heroImage: img });
  return img;
}

/**
 * Kapitelindelningen ur datats kategorikolumner — samma regel `applyCatalogPlan`
 * följer, så butiksdörren inne i verktyget ger samma kapitel som generate-vägen.
 * Rör aldrig en katalog som redan har en gruppering (hennes val vinner).
 */
export function seedChapters(headers = []) {
  const cps = useCatalogPageStore.getState();
  if (cps.documentStyles?.grouping) return false;
  const grouping = groupingFromHeaders(headers);
  if (!grouping) return false;
  // `chapterOrder: 'source'` — radernas ordning i källan är handlarens egen
  // kuratering (`ur-goatlane-chapter-order`), samma val dirigenten gör.
  cps.setDocumentStyle({ grouping, chapterOrder: 'source' });
  return true;
}

/**
 * Varumärkesnamnet — förifyll en TOM ruta, rör aldrig ett hon redan skrivit.
 * Utan det står omslaget bokstavligen tomt: FrontCoverContent renderar
 * `frontTitle || brandName || companyName`, och en färsk profil har inget av
 * dem (`seedEmptyWorkspace` sätter aldrig brandName).
 */
export function seedBrandName(name) {
  const clean = String(name || '').trim();
  if (!clean) return false;
  const profile = useProfileStore.getState();
  if (String(profile.brandName || '').trim()) return false;
  profile.setField('brandName', clean);
  return true;
}

/**
 * Butikens IDENTITET (logga + färger) via den befintliga avläsningen.
 *
 * Medvetet SMALARE än `applyDesignSpec`: den skriver också `documentStyles`,
 * alltså katalogens typografi och färgroller. Här är formen mallens och
 * identiteten hennes — exakt samma gränsdragning onboardingens generate-väg
 * gör när den skickar bara `logo` + `colors` genom dirigentens brandProfile-dörr.
 * En import inne i verktyget får aldrig heller stila om en katalog hon
 * designat.
 *
 * Bäst-möda: faller avläsningen är importen ändå hel. Körs EFTER produkterna
 * skrivits, aldrig som ett villkor för dem.
 *
 * @returns {{logo: boolean, colors: boolean}} vad som faktiskt skrevs
 */
/**
 * Skriv en avläst logga — den ENDA gardade dörren, delad av alla vägar.
 *
 * 🔑 VARFÖR DEN ÄR EXPORTERAD (kortet `logo-race-wizard`, mätt 2026-09-02).
 *
 * Onboardingens generate-väg läste den avlästa loggan ur React-state i det
 * ögonblick Generate klickades, och aldrig igen. Avläsningen tar 10–40 s;
 * klickade hon innan den löst var loggan TYST borta för alltid — `.then()`
 * satte bara state som ingen läste om, och wizarden avmonterades vid
 * navigeringen till katalogen. Ju snabbare användare, desto säkrare utan
 * logga. Det syntes som att omslaget bar varumärkesnamnet i font-text
 * (FrontCoverContent faller tillbaka på namnet när `brandLogo` är tom), och
 * lästes rimligen som "hämtningen hittar ingen logga" — men detektorn friades
 * mot prod: goatlane.com lämnar ifrån sig sin logga.
 *
 * Med den här dörren spelar tidpunkten ingen roll: löser avläsningen före
 * klicket åker loggan med brandProfile som förr, löser den efter landar den
 * ändå. SEN-BINDNING, inte en kapplöpning.
 *
 * KÄLLBOKEN gäller oförändrat: ett fält hon själv rättat ägs av henne
 * (`canWrite`), och en satt logga skrivs ALDRIG över — samma regel
 * `applyDesignSpec` följer. Regeln skyddar importens automatik; hennes egen
 * knapptryckning i loggrutan (`fetchSiteLogo`) är en begäran att byta och går
 * en annan väg.
 *
 * @returns {boolean} skrevs loggan?
 */
export function adoptSiteLogo(logo, ref) {
  const src = String(logo || '').trim();
  if (!src) return false;
  const profile = useProfileStore.getState();
  if (String(profile.brandLogo || '').trim()) return false;
  if (!canWrite('logo', profile.brandFieldSources, src)) return false;
  profile.setBrandLogo(src);
  profile.recordBrandSource?.(makeSource({ kind: 'url', ref: ref || '', at: Date.now() }), ['logo']);
  return true;
}

export async function adoptSiteIdentity(url) {
  const out = { logo: false, colors: false };
  const clean = String(url || '').trim();
  if (!clean) return out;
  const target = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  let spec;
  try {
    // Dynamisk import: brandIngest drar in hela avläsnings-stacken, och den
    // hör inte hemma i bundlen för de vägar som bara tänder sidor.
    const { captureSiteDesign } = await import('./brandIngest');
    // `skipVlm`: MÄTT 2026-09-02 — den här funktionen konsumerar logo, bgColor,
    // textColor och accentColor, och ALLA fyra kommer ur DOM-vägen. Den
    // estetiska halvan var alltså ett modellanrop vars svar aldrig lästes:
    // pengar och 2–3× väntan för ingenting. Samma slutsats som `fetchSiteLogo`
    // drog om sin egen väg 2026-09-01.
    const design = await captureSiteDesign(target, { skipVlm: true });
    spec = design?.spec;
  } catch {
    return out; // identiteten är en förbättring, aldrig ett villkor
  }
  if (!spec) return out;

  const profile = useProfileStore.getState();

  out.logo = adoptSiteLogo(spec.logo, target);

  // Paletten fylls bara när den är tom. Den är BrandKit-material här, inte en
  // omstilning av katalogen: ingen `setDocumentStyle`, se doc-kommentaren.
  if (!(profile.brandColors || []).length) {
    const colors = [
      { name: 'Background', hex: spec.bgColor },
      { name: 'Text', hex: spec.textColor },
      { name: 'Accent', hex: spec.accentColor },
    ].filter((c) => c.hex);
    if (colors.length) {
      profile.setBrandColors(colors);
      out.colors = true;
    }
  }

  return out;
}

/**
 * BARA loggan, ur en adress — "klistra in din sajt, få din logga" (kortet
 * `cover-logo-fetch-from-site`, Calles beslut 2026-09-01: "rakt av, snabb
 * inspo och Wow är detta ju").
 *
 * Skiljer sig medvetet från `adoptSiteIdentity` på tre punkter, och alla tre
 * följer av att det här är en HANDLING hon just bad om, inte en bieffekt av
 * en import:
 *  · `skipVlm` — loggan kommer ändå bara ur DOM-vägen, så den estetiska
 *    halvan skulle kosta pengar och sekunder utan att påverka svaret.
 *  · Den SKRIVER ingenting. Anroparen äger skrivningen (samma setBrandLogo som
 *    biblioteks- och uppladdningsdörren) — annars hade loggan haft två vägar in
 *    i profilen, och de börjar alltid avvika i tysthet.
 *  · Ingen "bara om tomt"-vakt. Att stå i loggrutan och be om en hämtning ÄR
 *    begäran att byta; regeln som skyddar en vald logga gäller importens
 *    automatik, inte hennes egen knapptryckning.
 *
 * @returns {{src?: string, error?: string, busy?: boolean}}
 */
export async function fetchSiteLogo(url) {
  const clean = String(url || '').trim();
  if (!clean) return { error: 'NO_URL' };
  const target = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  try {
    const { captureSiteDesign } = await import('./brandIngest');
    const design = await captureSiteDesign(target, { skipVlm: true });
    if (design?.error) return { error: design.error, busy: !!design.busy };
    const src = design?.spec?.logo;
    // Ingen logga hittad är ett SVAR, inte ett fel i vår kod — sajten kan bära
    // sitt namn som text. Säg det rakt ut i stället för att tiga eller ljuga.
    if (!src) return { error: 'NO_LOGO' };
    return { src };
  } catch {
    return { error: 'OFFLINE' };
  }
}

/**
 * Hela efterspelet för en import gjord INNE i verktyget.
 *
 * `fresh` = tabellen var tom före importen. Bara då tänds sidor och sätts
 * kapitel: en användare som medvetet släckt sitt omslag och importerar om ska
 * inte få det tänt igen bakom ryggen. Identiteten (namn, logga, färger,
 * omslagsbild) är däremot alltid gardad på "bara om tomt" och behöver ingen
 * sådan grind.
 *
 * @param {object}   p
 * @param {object[]} p.headers   färdigtypade headers
 * @param {object[]} p.rows      raderna som just skrevs
 * @param {string}  [p.brandName] butikens eget namn (shopName / gissning ur tabellen)
 * @param {string}  [p.url]      adressen importen kom från (identitetsavläsning)
 * @param {boolean} [p.fresh]    tabellen var tom före importen
 */
export function finishImport({ headers = [], rows = [], brandName = '', url = '', fresh = false } = {}) {
  const result = { brandName: false, cover: '', pages: [], chapters: false };
  result.brandName = seedBrandName(brandName);
  if (fresh) {
    result.chapters = seedChapters(headers);
    result.pages = enableImportedSpecialPages(headers);
  }
  result.cover = seedCoverImage(headers, rows);
  // Fire-and-forget: loggan får aldrig fördröja att produkterna syns.
  if (url) adoptSiteIdentity(url).catch(() => { /* best-effort */ });
  return result;
}

export default finishImport;
