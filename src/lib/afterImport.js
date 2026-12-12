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
import { DEFAULT_COVER_EYEBROW, defaultCoverTitle, coverEyebrowFromTagline } from './coverDefaults';
import useUiPrefsStore from '../store/useUiPrefsStore';
import { categoryColumnsOf } from './categoryColumns';
import { groupingFromHeaders, chaptersCarry } from './grouping';
import { pickCoverImage, pickSiteCoverImage, pickChapterImages } from '../agent/coverCandidates';
import useTableStore from '../store/useTableStore';
import { applyStartTemplate, applyBrandLook } from './startTemplate';
import { canWrite, isSeedOwned, makeSource, staleImportValues, hostKey, USER, SEED, storeMayWriteColours } from './brandSources';
import { dedupeSiteImages } from './siteImageCandidates';
import { plausibleBrandName } from './brandNameGuess';
import { pickShopCollection } from './siteCollections';
import { storeCollectionFromUrl } from '../../supabase/functions/_shared/storeCrawl.js';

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
 * Baksidan tänds INTE här: den renderar kontaktuppgifter, och en färsk profil
 * har inga. Tomt är ärligare än en tänd tom sida. Den tänds i stället av
 * `adoptSiteStoryAndContact` i samma ögonblick som sajtens uppgifter skrivs.
 */
export function specialPagesForImport(headers = [], { chapters = true } = {}) {
  const ids = ['page_front'];
  // Innehållsförteckningen listar kapitlen. När R0 avstått från kapitel (de
  // flesta produkterna stod ensamma i sin kategori) är katalogen några sidor
  // tät produktyta, och en sida som räknar upp kategorierna är bara en sida till.
  if (chapters && categoryColumnsOf(headers).length) ids.push('page_toc');
  return ids;
}

/**
 * Tänd dem. Idempotent med flit (läser `enabled` innan den togglar): en andra
 * import ska inte kunna släcka en sida den nyss tände.
 *
 * @returns {string[]} sid-id:n som faktiskt tändes
 */
export function enableImportedSpecialPages(headers = [], opts = {}) {
  const lit = [];
  for (const id of specialPagesForImport(headers, opts)) {
    const cps = useCatalogPageStore.getState();
    const page = cps.specialPages?.[id];
    if (!page || page.enabled) continue;
    cps.togglePage(id);
    lit.push(id);
  }
  return lit;
}

/**
 * Omslagets TEXT — en färdig rad i stället för en platshållare.
 *
 * Calle 2026-09-08: en ny katalog ska visa en känsla, inte en grå uppmaning.
 * Eyebrown blir `Volume One` och titeln komponeras av varumärkets namn
 * (`GOATLANE — The Collection`), båda som RIKTIGA värden hon kan ändra eller
 * radera — inte som en fallback-kedja i renderaren. Skillnaden är mätt en gång
 * redan: titelns fallback gjorde fältet omöjligt att TÖMMA, och det tog en
 * egen växel (`includeTitle`) att reparera (kort `cover-title-toggle`). Att
 * lägga en andra fallback ovanpå hade återinfört exakt den fällan.
 *
 * ALDRIG DESTRUKTIV: skriver bara TOMMA fält. Hennes rubrik rörs aldrig, och en
 * rad hon medvetet raderat skrivs inte tillbaka vid nästa import — det senare
 * är hela skälet att den här körs vid IMPORT och inte vid varje render.
 *
 * @returns {object|null} det som faktiskt skrevs, för kvitton och tester
 */
export function seedCoverText(brandName = '') {
  const cps = useCatalogPageStore.getState();
  const front = cps.specialPages?.page_front;
  if (!front) return null;
  const patch = {};
  const eyebrowNow = String(front.frontEyebrow || '').trim();
  // Butikens slogan ersätter bara VÅRT förval (eller ett tomt fält), aldrig hennes rad.
  const ownLine = coverEyebrowFromTagline(useProfileStore.getState().tagline);
  if (!eyebrowNow) patch.frontEyebrow = ownLine || DEFAULT_COVER_EYEBROW;
  else if (eyebrowNow === DEFAULT_COVER_EYEBROW && ownLine) patch.frontEyebrow = ownLine;
  if (!String(front.frontTitle || '').trim()) {
    const brand = String(brandName || useProfileStore.getState().brandName || '').trim();
    patch.frontTitle = defaultCoverTitle(brand);
  }
  if (!Object.keys(patch).length) return null;
  cps.setPageColors('page_front', patch);
  return patch;
}

/**
 * Omslagsbild ur datat — samma val dirigenten gör (miljöbild före packshot).
 * Skriver aldrig över ett omslag användaren redan valt: hennes bild är
 * identitet, vår är ett förslag.
 */
// Omslagsbilden VI satte bär en markör: `heroImageAuto` = exakt den adress vi
// skrev, `heroImageAutoFrom` = butiken den kom ur. Byter hon bilden skiljer sig
// `heroImage` från markören och bilden är hennes. Samma idé som källbokens
// `values` (brandSources.staleImportValues), på omslagets egen data.
function autoCoverPatch(img, url) {
  return { heroImage: img, heroImageAuto: img, heroImageAutoFrom: String(url || '') };
}

/** Står omslaget kvar med en bild en ANNAN butiks import satte? */
export function coverFromOtherShop(front, url) {
  const cur = String(front?.heroImage || '').trim();
  if (!cur || cur !== String(front?.heroImageAuto || '').trim()) return false;
  const was = hostKey(front.heroImageAutoFrom);
  const now = hostKey(url);
  // Utan adress (ett kalkylark) vet vi inte att butiken bytts — kalkylarket
  // är ofta resten av SAMMA butik ("visar 12 av 60 … ladda upp kalkylark").
  return !!now && was !== now;
}

export function seedCoverImage(headers = [], rows = [], siteImages = [], url = '') {
  const cps = useCatalogPageStore.getState();
  const front = cps.specialPages?.page_front;
  if (!front) return '';
  if (front.heroImage && !coverFromOtherShop(front, url)) return '';
  // Butikens egna miljöbilder går före tabellens packshots — de kommer med
  // butikssvaret direkt (ur HELA sortimentet, inte bara de importerade
  // raderna) och behöver därför ingen sen-bindning som sajtavläsningen.
  const img = pickSiteCoverImage(siteImages) || pickCoverImage(headers, rows);
  if (img) cps.setPageColors('page_front', autoCoverPatch(img, url));
  return img;
}

/**
 * Omslagsbilden ur butikens EGEN sajt — miljöbilden i stället för packshoten.
 *
 * 🔑 KORTET `ur-site-images-never-harvested`. `capture-site` skördar numera
 * sajtens stora bilder (hjältebanner, lookbook, kampanj); den här dörren är
 * det enda stället de skrivs till omslaget.
 *
 * ORDNINGSPROBLEMET, och varför vakten ser ut som den gör: `seedCoverImage`
 * körs SYNKRONT när produkterna landar och sätter en packshot ur datat.
 * Sajtavläsningen kommer 10–40 s senare. En ren "bara om tomt"-vakt (den
 * `adoptSiteLogo` har) hade därför ALLTID sagt nej, och skörden blivit en gren
 * ingen läser — precis den defekt hela dagen handlat om.
 *
 * Vakten jämför i stället med PACKSHOT-FALLBACKEN, `pickCoverImage(headers,
 * rows)`. Är det den som sitter där är omslaget vårt sämsta förslag och får
 * bytas mot en riktig miljöbild. Allt annat lämnas:
 *  · hennes egen bild (uppladdning, bibliotek, en annan produktbild) — den är
 *    identitet och rörs aldrig;
 *  · en miljöbild `seedCoverImage` redan hittat i butikssvarets
 *    `coverCandidates` — den är också handlarens kampanjbild, och att byta
 *    kampanjbild mot kampanjbild vore att kasta tärning åt henne.
 *
 * Ingen dold provenienskedja, ingen modulglobal: frågan "är det här vårt sämsta
 * förslag?" besvaras genom att ställa den till funktionen som gjorde valet.
 *
 * @param {Array} siteImages  kandidater ur spec.images
 * @param {object[]} headers
 * @param {object[]} rows
 * @returns {boolean} skrevs omslaget?
 */
export function adoptSiteCoverImage(siteImages, headers = [], rows = [], url = '') {
  const next = pickSiteCoverImage(siteImages);
  if (!next) return false;
  const cps = useCatalogPageStore.getState();
  const front = cps.specialPages?.page_front;
  if (!front) return false;
  const current = String(front.heroImage || '').trim();
  if (current) {
    // Hennes bild är identitet; vår är ett förslag. Bara vårt eget förslag
    // får bytas ut.
    // Förra BUTIKENS bild (Calle 2026-11-03, morjas på asket-omslaget) är
    // också vårt förslag, inte hennes val — den får bytas.
    if (current !== pickCoverImage(headers, rows) && !coverFromOtherShop(front, url)) return false;
    if (current === next) return false;
  }
  cps.setPageColors('page_front', autoCoverPatch(next, url));
  return true;
}

/**
 * Lägg undan sajtens ÖVRIGA bildkandidater så hon kan välja bland dem senare.
 *
 * 🔑 KORTET `mood-image-chooser` (Calles fråga 2026-09-03: "ska vi … ha en
 * liten 'Pick mood images' popupruta där man får kryssa i passande?").
 *
 * `capture-site` returnerar upp till 8 av sajtens egna kampanjbilder;
 * `adoptSiteCoverImage` tar den FÖRSTA och de sju andra försvann — de nådde
 * varken biblioteket eller hennes ögon. Mätt på goatlane.com: 7 unika bilder,
 * alla användbara, alla redan valda av handlaren själv för att möta besökare.
 *
 * DEN HÄR FUNKTIONEN SKRIVER INGENTING TILL KATALOGEN. Den lägger kandidaterna
 * i en preferens, och rutan (SiteImagePicker) öppnas ur en tyst rad EFTER att
 * katalogen finns. WOW-grinden: en obligatorisk ruta mellan "klistra in adress"
 * och "se din katalog" hade beskattat det vanliga fallet (7 av 7 rätt) för att
 * skydda mot undantaget, och landat mitt i wow-ögonblicket. Auto-valet står
 * kvar precis som förut; det här är en ångerbar andra chans.
 *
 * Idempotent på ADRESSEN: en andra avläsning av samma sajt ersätter listan i
 * stället för att lägga till, och en ny sajt ersätter den gamla — det är den
 * senast inlästa butiken frågan gäller.
 *
 * @returns {number} antal unika kandidater som lades undan
 */
/**
 * En av sajtens miljöbilder till Collection-sidan — aldrig den omslaget redan
 * bär. Läser kandidaterna `rememberSiteImages` lagt undan; finns inga än
 * returneras '' och `rememberSiteImages` fyller i bilden när de kommer.
 */
function collectionSiteImage(candidates) {
  const images = candidates || useUiPrefsStore.getState().siteImageCandidates?.images || [];
  const cover = String(useCatalogPageStore.getState().specialPages?.page_front?.heroImage || '');
  const pick = images.find((img) => img?.src && img.src !== cover);
  return pick ? pick.src : '';
}

export function rememberSiteImages(siteImages, url) {
  const images = dedupeSiteImages(siteImages)
    .filter((img) => /^https?:\/\//i.test(String(img?.src || '')))
    .slice(0, 12)
    .map((img) => ({
      src: String(img.src),
      alt: String(img.alt || '').slice(0, 80),
      w: Number(img.w) || 0,
      h: Number(img.h) || 0,
    }));
  const prefs = useUiPrefsStore.getState();
  if (!images.length) return 0;
  let host = '';
  try {
    const clean = String(url || '').trim();
    host = new URL(/^https?:\/\//i.test(clean) ? clean : `https://${clean}`).hostname.replace(/^www\./i, '');
  } catch {
    host = '';
  }
  prefs.setPref('siteImageCandidates', { host, images });
  // ORDNINGEN MELLAN TVÅ AVLÄSNINGAR. Kollektionens text (site-story) kan
  // landa före sajtens bilder (capture-site, 10–40 s). Då står sidan med titel
  // men utan bild — och bilden fylls här, men BARA på en titel vi själva
  // skrev. Hennes egen kollektionssida rörs aldrig.
  const profile = useProfileStore.getState();
  const owner = profile.brandFieldSources?.collection;
  if (owner && owner !== USER && owner !== SEED && String(profile.seasonTitle || '').trim() && !String(profile.seasonImage || '').trim()) {
    const src = collectionSiteImage(images);
    if (src && canWrite('collectionImage', profile.brandFieldSources, src)) {
      profile.setField('seasonImage', src);
      profile.recordBrandSource?.(makeSource({ kind: 'url', ref: url || '', at: Date.now(), values: { seasonImage: src } }), ['collectionImage']);
    }
  }
  return images.length;
}

/**
 * Sidhuvudet på produktsidorna — loggan och adressen, upprepat på varje sida.
 *
 * 🔑 KORTET `page-header-off-by-default` (Calle 2026-09-03: "många kataloger
 * brukar väl ha sidhuvud med logga och kanske URL, fixar vi det?").
 *
 * Mätt: förmågan var HELT byggd — `PageHeaderBody` har på/av, logga, fritext,
 * justering, färg, linje, höjd och offset, och `DocumentPreview` renderar den
 * bara på `entry.type === 'data'`, alltså precis produktsidorna och aldrig
 * specialsidorna. Den var bara avstängd (`showHeader: false`) och begravd i
 * sidinspektorn. Calle byggde produkten och trodde inte att den fanns; starkare
 * upptäcktsbevis finns inte.
 *
 * Roten var alltså inte kod utan DEFAULT + UPPTÄCKT, och därför gör den här
 * funktionen det minsta som räcker: tänder sidhuvudet för en FÄRSK katalog,
 * med det material importen just fått gratis — butikens logga och dess adress.
 *
 * INGEN TYST GLOBAL FLIP. Grinden är `fresh` (tom tabell före importen) hos
 * anroparen — samma grind som redan tänder framsida och innehållsförteckning.
 * En befintlig katalog rörs aldrig.
 *
 * 🔑 GRINDEN KAN INTE LÄSAS UR VÄRDET. `defaultDocumentStyles` sätter
 * `showHeader: false`, så nyckeln finns ALLTID — en vakt av typen "rör inte om
 * hon redan tagit ställning" hade gjort hela funktionen till en permanent
 * no-op, precis den sortens tysta gren kortet finns för att avskaffa.
 * `enableImportedSpecialPages` lutar sig på samma `fresh` av samma skäl.
 *
 * @returns {boolean} tändes sidhuvudet?
 */
export function seedPageHeader(url) {
  const clean = String(url || '').trim();
  if (!clean) return false;
  const cps = useCatalogPageStore.getState();
  const ds = cps.documentStyles || {};
  // Idempotent på ett SPÅR, inte på `showHeader` (som alltid är satt).
  // Ett tänt sidhuvud eller en skriven rubriktext betyder att någon — hon
  // eller vi — redan bestämt hur den här sidan ska se ut. En omgenerering
  // ska aldrig skriva över hennes text med butikens adress igen.
  if (ds.showHeader || String(ds.headerContent || '').trim()) return false;
  let host = '';
  try {
    host = new URL(/^https?:\/\//i.test(clean) ? clean : `https://${clean}`).hostname.replace(/^www\./i, '');
  } catch {
    return false;
  }
  if (!host) return false;
  cps.setDocumentStyle({
    showHeader: true,
    headerLogoEnabled: true,
    headerContent: host,
    // Loggan i ena kanten, adressen i den andra — katalogens vanligaste
    // sidhuvud, och ett klick från att bli något annat.
    headerLayout: 'space-between',
    headerLogoPosition: 'left',
    // Tyst från start (Calle 2026-11-05, kort `page-header-default-quiet`):
    // ingen linje under sidhuvudet, den är ett val i sidinspektorn. Bandet
    // flyttas ned från papperskanten (var 4 px: loggan nuddade kanten).
    headerRule: false,
    headerOffset: 12,
  });
  return true;
}

/**
 * Kapitelindelningen ur datats kategorikolumner — samma regel `applyCatalogPlan`
 * följer, så butiksdörren inne i verktyget ger samma kapitel som generate-vägen.
 * Rör aldrig en katalog som redan har en gruppering (hennes val vinner).
 */
export function seedChapters(headers = [], rows = []) {
  const cps = useCatalogPageStore.getState();
  if (cps.documentStyles?.grouping) return false;
  const grouping = groupingFromHeaders(headers);
  if (!grouping) return false;
  // R0 (kort `chapters-thin-pack-rules`): bär kapitlen sig i den layout
  // katalogen har? Annars inga kapitel, produkterna står tätt. Samma regel som
  // buildCatalogPlan, så butiksdörren och generate-vägen svarar likadant.
  const ds = cps.documentStyles || {};
  if (!chaptersCarry(headers, rows, { perRow: ds.cardsPerRow, layout: ds.layout }).carry) return 'thin';
  // `chapterOrder: 'size'` — radernas ordning i källan är handlarens egen
  // kuratering (`ur-goatlane-chapter-order`), samma val dirigenten gör.
  // Samma som generate-vägen: tunna kapitel får en tunn rubrik (R1).
  cps.setDocumentStyle({ grouping, chapterOrder: 'size', thinChapterHeader: 'inline' });
  return true;
}

/**
 * Kapitelbilderna ur kapitlens egna produkter — samma val dirigenten gör
 * (`pickChapterImages`), så butiksdörren inne i verktyget ger samma Overlay som
 * generate-vägen. Skriver bara kapitel som saknar bild.
 *
 * @returns {number} hur många kapitel som fick en bild
 */
export function seedChapterImages(headers = [], rows = []) {
  const table = useTableStore.getState();
  const existing = table.categoryImages || {};
  const picks = pickChapterImages(headers, rows, { exclude: [pickCoverImage(headers, rows)] });
  let wrote = 0;
  for (const [key, src] of Object.entries(picks)) {
    if (src && !existing[key]) { table.updateCategoryImage(key, src); wrote += 1; }
  }
  return wrote;
}

/**
 * Varumärkesnamnet — förifyll en TOM ruta, rör aldrig ett hon redan skrivit.
 * Utan det står omslaget bokstavligen tomt: FrontCoverContent renderar
 * `frontTitle || brandName || companyName`, och en färsk profil har inget av
 * dem (`seedEmptyWorkspace` sätter aldrig brandName).
 */
export function seedBrandName(name) {
  const clean = String(name || '').trim();
  // "1" eller "vaxbolin.se" är inget namn (Centra-vendorn 2026-11-06): hellre tomt än fel.
  if (!plausibleBrandName(clean)) return false;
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
 * 🔑 MED ETT UNDANTAG, mätt 2026-09-03 (`ur-cover-logo-missing-goatlane`).
 * "Redan satt" räckte som nej — och demo-seeden hade satt den. Calles konsol
 * gav 26 tecken i `brandLogo` (= `/demo-assets/maja/logo.svg` på tecknet) mot
 * den avlästa loggans 136 638, och `källa: undefined`: användaren hade aldrig
 * valt den. Vakten frågade aldrig källboken — mekanismen som byggdes för exakt
 * den frågan. Nu gör den det: VÅR egen seed viker för en avläsning, hennes
 * eget värde gör det aldrig.
 *
 * 🔑 OCH DEN TIGER INTE LÄNGRE. Tre `return false` betydde tre helt olika
 * saker för användaren, och kvittoraden i onboardingen kunde bara säga
 * "hittad" medan omslaget stod tomt. Returen är därför en ORSAK, inte en
 * boolean — samma regel som [reference_disconnected_control]: bygg grenen
 * ELLER blockera synligt, aldrig tyst. Anropare som bara vill veta om det
 * skrevs jämför med `'written'`.
 *
 * @returns {'written'|'already-set'|'owned-by-user'|'empty'|'storage-failed'}
 */
/**
 * Sajtens färger in i VARUMÄRKET när ingen valt några (platshållarpaletten, eller
 * färger som själva kom ur en import). En färg hon satt själv är hennes och
 * stoppar. Delad av verktygets importdörr och startsidans sena bindning
 * (2026-11-30: avläsningen tar 10–35 s; katalogen öppnades med platshållarpaletten).
 * Returnerar 'written' | 'owned-by-user' | 'empty'.
 */
export function adoptSiteColours(spec, ref, { explicit = false } = {}) {
  const profile = useProfileStore.getState();
  const srcs = profile.brandFieldSources || {};
  // `explicit` = hon bad om det (Varumärke → Hämta från min webbplats): då
  // stoppar bara färger hon själv valt, inte en tidigare avläsning eller seed.
  const blocked = explicit
    ? ['paper', 'text', 'accent'].some((f) => srcs[f] === USER)
    : !storeMayWriteColours(profile.brandColors, srcs);
  if (blocked) return 'owned-by-user';
  const picked = [
    ['paper', 'Background', spec?.bgColor],
    ['text', 'Text', spec?.textColor],
    ['accent', 'Accent', spec?.accentColor],
  ].filter(([, , hex]) => /^#[0-9a-f]{6}$/i.test(String(hex || '')));
  if (!picked.length) return 'empty';
  profile.setBrandColors(picked.map(([, name, hex]) => ({ name, hex: hex.toLowerCase() })));
  profile.recordBrandSource?.(makeSource({ kind: 'url', ref: ref || '', at: Date.now(), values: { brandColors: picked.map(([, , h]) => h) } }), picked.map(([f]) => f));
  return 'written';
}

/**
 * Butikens typsnitt till varumärket (Calle 2026-12-10: hela utseendet följer med en import).
 * Bara typsnitt som går att ladda (`resolve`, brandIngest.resolveDesignFont), bara i ett tomt
 * fält eller på hennes uttryckliga hämtning, aldrig över ett typsnitt hon valt. Bokförs i
 * källboken, så mallarna vet att typsnittet är märkets (applyTemplate, växeln Varumärkets).
 * Mätt på Tonn: temat sa Jost, men startsidans dörr skrev aldrig typsnitten, bara
 * verktygets dörr gjorde det, och utan källa.
 * @returns {string[]} fälten som skrevs
 */
export function adoptSiteFonts(spec, ref, { explicit = false, resolve } = {}) {
  if (typeof resolve !== 'function') return [];
  const written = [];
  const values = {};
  for (const key of ['headingFont', 'bodyFont']) {
    const f = resolve(spec?.[key]);
    const cur = useProfileStore.getState();
    if (f && (explicit || !String(cur[key] || '').trim()) && canWrite(key, cur.brandFieldSources, f)) {
      cur.setField(key, f);
      values[key] = f;
      written.push(key);
    }
  }
  if (written.length) useProfileStore.getState().recordBrandSource?.(makeSource({ kind: 'url', ref: ref || '', at: Date.now(), values }), written);
  return written;
}

export function adoptSiteLogo(logo, ref, { explicit = false } = {}) {
  const src = String(logo || '').trim();
  if (!src) return 'empty';
  const profile = useProfileStore.getState();
  const sources = profile.brandFieldSources;
  if (!canWrite('logo', sources, src)) return 'owned-by-user';
  const existing = String(profile.brandLogo || '').trim();
  // En uttrycklig hämtning byter en tidigare avläst logga, men ett demos egen
  // logga står kvar (dom 2026-12-01: loggan är identitet, och Maja är inte hon).
  if (explicit) {
    if (existing && isSeedOwned('logo', sources, existing)) return 'seed-kept';
    const wroteX = profile.setBrandLogo(src);
    if (wroteX && wroteX.ok === false) return 'storage-failed';
    profile.recordBrandSource?.(makeSource({ kind: 'url', ref: ref || '', at: Date.now(), values: { brandLogo: src } }), ['logo']);
    return 'written';
  }
  // Ett satt värde stoppar oss BARA om det är hennes. Vår egen seed är det inte,
  // och inte heller en ANNAN butiks logga som står orörd sedan dess import
  // (Calle 2026-11-03: morjas logga på asket-omslaget).
  const fromOtherShop = staleImportValues(profile, ref).some((v) => v.key === 'brandLogo');
  if (existing && !isSeedOwned('logo', sources, existing) && !fromOtherShop) return 'already-set';
  const wrote = profile.setBrandLogo(src);
  // `persist()` kan falla på localStorage-kvoten (loggan är en 136 kB data-URL
  // som ligger i samma nyckel som resten av profilen). Föll den är loggan i
  // minnet men inte på disken, och nästa omladdning visar ett tomt omslag —
  // det MÅSTE gå att säga, inte tigas ihjäl.
  if (wrote && wrote.ok === false) return 'storage-failed';
  profile.recordBrandSource?.(makeSource({ kind: 'url', ref: ref || '', at: Date.now(), values: { brandLogo: src } }), ['logo']);
  return 'written';
}

// Profilnyckel → källbokens läsbara ord. Adressens fyra fält delar ETT ord:
// på omslaget är de en enda rad, och källan gäller raden.
const STORY_VOCAB = {
  brandStory: 'story', tagline: 'tagline', brandImage: 'storyImage', websiteUrl: 'website', email: 'email',
  seasonTitle: 'collection', seasonDescription: 'collectionText', seasonImage: 'collectionImage',
  companyAddress: 'address', postalCode: 'address', city: 'address', country: 'address',
};
const SOCIAL_PROFILE_FIELDS = ['instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest'];
const ADDRESS_FIELDS = ['companyAddress', 'postalCode', 'city', 'country'];
// Vilka av dem som har en egen ruta på omslaget (COVER_SOCIAL_OBJECTS i
// coverObjects.js). `country`/`postalCode` har ingen egen — de bakas in i
// adressraden.
const COVER_CONTACT_FIELDS = ['websiteUrl', 'email', ...SOCIAL_PROFILE_FIELDS];

/**
 * BUTIKENS EGNA ORD OCH UPPGIFTER — brand story + kontakt, ur dess om-sida.
 *
 * Calle 2026-09-04: "about-texten till vår Brand story… on top vill jag addera
 * alla kontaktuppgifter: webb-url, sociala medier, bolagsadress, contact/order-
 * mejl. Finns ingen sådan sida vid importen, så skippar vi bara tyst den sidan."
 *
 * 🔑 TRE STEG, INTE ETT — och det tredje är det som saknades överallt annars:
 *   1. SKRIV fältet (gardat av källboken, precis som loggan)
 *   2. TÄND kontrollen som visar fältet
 *   3. TÄND sidan som bär det
 * Steg 2 är inte en detalj: `defaultCoverFields()` föds med VARJE kontaktfält
 * `false`, så ett perfekt skördat Instagram-konto hade varit osynligt på
 * omslaget. Och `specialPagesForImport` tänder bara framsida + innehåll, så
 * Brand story-sidan hade aldrig visats hur bra texten än blev. Samma defektklass
 * som hela dagen: vi hämtar saker som aldrig når fram
 * ([reference_disconnected_control]).
 *
 * ALDRIG DESTRUKTIV: varje fält skrivs bara om det är TOMT, och källboken
 * frågas först (`canWrite`). Hennes egna ord skrivs aldrig över.
 * `fresh` = tabellen var tom före importen; bara då tänds sidor, av samma skäl
 * som `finishImport` har grinden — den som medvetet släckt en sida ska inte få
 * den tänd bakom ryggen.
 *
 * @returns {{story: boolean, contact: string[], pages: string[], collection: string}}
 */
export function adoptSiteStoryAndContact(data, ref, { fresh = false, collection: imported = '' } = {}) {
  const out = { story: false, contact: [], pages: [], collection: '' };
  if (!data || typeof data !== 'object') return out;
  const profile = useProfileStore.getState();
  const sources = profile.brandFieldSources;
  const wrote = [];
  // En annan butiks orörda värden räknas som tomma (se staleImportValues).
  const staleKeys = new Set(staleImportValues(profile, ref).map((v) => v.key));

  const writeIfEmpty = (field, value) => {
    const v = String(value || '').trim();
    if (!v) return false;
    if (String(profile[field] || '').trim() && !staleKeys.has(field)) return false;   // hennes värde vinner
    // Källboken talar en LÄSBAR vokabulär (`story`, inte `brandStory`) — samma
    // ord som tolkningspanelen och Kaisa använder. Kartan står här, på ett
    // ställe, i stället för att profilnycklar läcker in i brandSources.
    if (!canWrite(STORY_VOCAB[field] || field, sources, v)) return false;
    profile.setField(field, v);
    wrote.push(field);
    return true;
  };

  // ── Berättelsen ──────────────────────────────────────────────────────────
  const story = data.story;
  if (story && String(story.text || '').trim().length >= 120) {
    out.story = writeIfEmpty('brandStory', story.text);
    // Rubriken blir tagline bara om den är kort nog att BÄRA som en — en
    // rubrik på 80 tecken är en mening, inte ett motto.
    if (story.heading && story.heading.length <= 48) writeIfEmpty('tagline', story.heading);
    // Bilden: den högst rankade kandidaten (människa-hint först, se
    // functions/api/site-story.js). Bara en URL — brandImage bär inte data.
    if (Array.isArray(data.images) && data.images[0]) writeIfEmpty('brandImage', data.images[0]);
  }

  // ── Kontakten ────────────────────────────────────────────────────────────
  writeIfEmpty('websiteUrl', data.website);
  // Kort `profile-email-field`: servern har läst adressen sedan 2026-09-04,
  // men profilen hade inget fält att ta emot den i.
  writeIfEmpty('email', data.email);
  for (const [key, value] of Object.entries(data.social || {})) {
    if (SOCIAL_PROFILE_FIELDS.includes(key)) writeIfEmpty(key, value);
  }
  const addr = data.address;
  if (addr && typeof addr === 'object') {
    writeIfEmpty('companyAddress', addr.street);
    writeIfEmpty('postalCode', addr.postalCode);
    writeIfEmpty('city', addr.city);
    writeIfEmpty('country', addr.country);
  }

  // ── Kollektionen ─────────────────────────────────────────────────────────
  // Kort `collection-page-from-shop-collection`. Butikens mest framhävda
  // kollektion med handlarens egna ord; urvalet och dess skäl bor i
  // siteCollections.js. Beskrivning och bild skrivs BARA tillsammans med en
  // titel vi själva skrev: en ingress från Contour under hennes egen rubrik
  // vore två röster på samma sida.
  const collection = pickShopCollection(data.collections, { prefer: imported || storeCollectionFromUrl(ref) });
  if (collection && writeIfEmpty('seasonTitle', collection.title)) {
    out.collection = collection.handle;
    writeIfEmpty('seasonDescription', collection.description);
    writeIfEmpty('seasonImage', collection.image || collectionSiteImage());
  }

  if (wrote.length) {
    const vocab = [...new Set(wrote.map((f) => STORY_VOCAB[f] || f))];
    const now = useProfileStore.getState();
    const values = Object.fromEntries(wrote.map((k) => [k, String(now[k] ?? '')]));
    profile.recordBrandSource?.(makeSource({ kind: 'url', ref: ref || '', at: Date.now(), values }), vocab);
    out.contact = wrote.filter((f) => COVER_CONTACT_FIELDS.includes(f) || ADDRESS_FIELDS.includes(f));
  }

  // ── Steg 2: tänd kontrollerna för det vi FAKTISKT fyllde ──────────────────
  // Bara de fält som just skrevs: en tom ruta som står "på" är samma
  // återvändsgränd som den låsta LOGO-knappen var.
  //
  // 🔑 PÅ BÅDA OMSLAGEN (kort `back-page-shows-harvested-contact`). Baksidan
  // bär samma flaggsystem som framsidan, men tändes aldrig — mätt 2026-09-11 på
  // goatlane: webb + fyra kanaler låg i profilen och baksidan visade bara
  // "THANK YOU". En katalogs baksida är där kontaktuppgifterna HÖR hemma.
  const cps = useCatalogPageStore.getState();
  const contactWritten = wrote.filter((f) => COVER_CONTACT_FIELDS.includes(f));
  const addressWritten = wrote.some((f) => ADDRESS_FIELDS.includes(f));
  for (const pageId of ['page_front', 'page_back']) {
    for (const field of contactWritten) cps.setCoverField(pageId, field, true);
    // Adressen är EN rad på omslaget (`formatCoverAddress`), så den har en
    // enda flagga oavsett hur många adressfält som fylldes.
    if (addressWritten) cps.setCoverField(pageId, 'companyAddress', true);
  }

  // ── Steg 3: tänd sidan som bär berättelsen ───────────────────────────────
  if (fresh && out.story) {
    const page = useCatalogPageStore.getState().specialPages?.page_brand;
    if (page && !page.enabled) {
      useCatalogPageStore.getState().togglePage('page_brand');
      out.pages.push('page_brand');
    }
  }
  if (fresh && out.collection) {
    const page = useCatalogPageStore.getState().specialPages?.page_season;
    if (page && !page.enabled) {
      useCatalogPageStore.getState().togglePage('page_season');
      out.pages.push('page_season');
    }
  }
  // Och baksidan när det finns något att visa på den. Samma `fresh`-grind: den
  // som medvetet släckt baksidan får den inte tänd av en andra import.
  if (fresh && (contactWritten.length || addressWritten)) {
    const page = useCatalogPageStore.getState().specialPages?.page_back;
    if (page && !page.enabled) {
      useCatalogPageStore.getState().togglePage('page_back');
      out.pages.push('page_back');
    }
  }
  return out;
}

// Fälten som får skrivas ur `social{}` — listan är profilens, inte serverns, så
// ett nytt fält på serversidan aldrig kan skapa ett okänt profilfält.

/**
 * Butikens om-sida → dess egna ord och uppgifter. BARA hämtningen.
 *
 * 🔑 LYFT UR `adoptSiteIdentity` 2026-09-07 för att den INLOGGADE dörren var
 * den enda som kunde nå den. Gästens generate-dörr hämtade logga och färger
 * själv men aldrig det här — och därför fick gästen en katalog utan brand
 * story, utan kontaktuppgifter och med en släckt Collection-sida, medan en
 * inloggad fick allt ur samma butik (Calles mätning 2026-09-07: `finishImport`
 * → `adoptSiteIdentity` hade exakt EN anropare i hela repot).
 *
 * Använder ingen browser-rendering och kan därför aldrig fastna i kön som tar
 * logotypen. Faller den är katalogen ändå hel — `null` är ett giltigt svar.
 *
 * @returns {Promise<object|null>} { story, images, website, social, address, email }
 */
export async function fetchSiteStory(url) {
  const clean = String(url || '').trim();
  if (!clean) return null;
  const target = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  try {
    const res = await fetch('/api/site-story', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: target }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function adoptSiteIdentity(url, { headers = [], rows = [], fresh = false, collection = '', explicit = false } = {}) {
  // `reason` finns för att den här funktionen är FIRE-AND-FORGET: ingen väntar
  // på svaret, så ett tyst `return out` är en händelse som aldrig kan
  // undersökas i efterhand. Se `recordLogoRead` nedan.
  const out = { logo: false, colors: false, cover: false, story: false, contactFields: [], pagesLit: [], reason: '', logoFrom: '' };
  const clean = String(url || '').trim();
  if (!clean) return recordLogoRead(out, 'no-url');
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
    //
    // 🔑 ETT ÅTERFÖRSÖK VID "UPPTAGEN" (Calles goatlane-katalog 2026-09-04).
    // Hans profil visade `brandLogo: ''`, `brandSources: []` och skrevs EN gång
    // — samtidigt som produkterna, aldrig 20–40 s senare som en lyckad
    // avläsning gör. Servern friades samma dag: `/api/capture-site` för
    // goatlane.com svarar 200 med `domStyles.logo` = 136 638 tecken
    // (`logoFrom: 'named'`) på exakt det anrop appen gör. Kvar som förklaring
    // står svarets ANDRA utgång: 503 "Browser Rendering är upptagen" — ett
    // övergående kapacitetsfel som tog hela hans logotyp med sig, tyst.
    // Ett andra försök efter en paus kostar ingenting när det första lyckades,
    // och är hela skillnaden mellan en logotyp och ett tomt omslag när det inte
    // gjorde det. BARA vid `busy`: ett riktigt nej ("sajten bär sitt namn som
    // text") ska aldrig hämtas två gånger.
    let design = await captureSiteDesign(target, { skipVlm: true });
    if (!design?.spec && design?.busy) {
      await new Promise((r) => setTimeout(r, 5000));
      design = await captureSiteDesign(target, { skipVlm: true });
    }
    spec = design?.spec;
    if (!spec) return recordLogoRead(out, design?.busy ? 'busy' : 'capture-failed');
  } catch {
    return recordLogoRead(out, 'threw'); // identiteten är en förbättring, aldrig ett villkor
  }

  out.spec = spec;
  const logoOutcome = adoptSiteLogo(spec.logo, target, { explicit });
  out.logo = logoOutcome === 'written';
  // Serverns utgång följer med ända hit. `logoFrom` säger sedan 2026-09-04
  // BÅDE var loggan hittades (`named`) och varför den inte kom fram
  // (`named:too-big:412kb`) — men bara om någon bär den vidare. Den halvan var
  // hela skillnaden mellan "loggan saknas" och "loggan var 412 kB".
  out.logoFrom = spec.logoFrom || '';

  // Sajtens egen kampanj-/lookbook-bild slår packshoten `seedCoverImage` hann
  // sätta några sekunder tidigare. Gardad: bara VÅRT eget förslag byts ut.
  out.cover = adoptSiteCoverImage(spec.images, headers, rows, target);

  // Butikens egna ORD och UPPGIFTER — egen väg, egen budget, eget fel.
  // Medvetet SEKVENTIELLT efter designavläsningen och medvetet oberoende: den
  // här hämtningen använder ingen browser-rendering och kan därför inte drabbas
  // av kön som tog logotypen i morse. Faller den är katalogen ändå hel.
  try {
    // Kollektionens adress följer med så site-story behåller den i listan
    // (kort `ingest-collection-url-scope`); hemsidan läses ur origin ändå.
    const storyTarget = collection ? `${target.replace(/\/+$/, '')}/collections/${encodeURIComponent(collection)}` : target;
    const data = await fetchSiteStory(storyTarget);
    if (data) {
      const got = adoptSiteStoryAndContact(data, target, { fresh, collection });
      out.story = got.story;
      out.contactFields = got.contact;
      out.pagesLit = got.pages;
    }
  } catch { /* berättelsen är en förbättring, aldrig ett villkor */ }

  // De ÖVRIGA kandidaterna slängdes förut. Nu ligger de kvar tills hon sagt
  // sitt om dem (kortet `mood-image-chooser`).
  rememberSiteImages(spec.images, target);

  // Kort profile-drawer-everywhere-and-polished: the site's fonts are the brand's too, when she
  // has not chosen her own. Delad med startsidans dörr (adoptSiteFonts).
  try {
    const { resolveDesignFont } = await import('./brandIngest');
    const fonts = adoptSiteFonts(spec, target, { explicit, resolve: resolveDesignFont });
    if (fonts.length) out.fonts = fonts;
  } catch { /* typsnitten är en förbättring, aldrig ett villkor */ }

  // Kort brand-identity-from-store-url (Calle 2026-11-12, "Varumärket är minnet"): the store's colours
  // go into the BRAND when nobody chose any (the palette was only filled when EMPTY, and it never is:
  // every profile is born with three placeholders). Still BrandKit material, never a restyle of the
  // catalog: no `setDocumentStyle` here (the templates take it via mapPaletteToTemplate).
  if (adoptSiteColours(spec, target, { explicit }) === 'written') out.colors = true;

  // "empty" är sant men oanvändbart: det säger att vi inte fick någon logga,
  // inte varför. Fanns en utgång på servern vinner den som förklaring.
  return recordLogoRead(out, logoOutcome === 'empty' && out.logoFrom ? `empty:${out.logoFrom}` : logoOutcome);
}

/**
 * Vad hände med loggan vid den senaste importen?
 *
 * 🔑 EN TYST FIRE-AND-FORGET ÄR EN HÄNDELSE SOM ALDRIG KAN UNDERSÖKAS.
 * `adoptSiteIdentity` hade fyra `return`-vägar som alla såg likadana ut för
 * användaren OCH för oss: ett omslag utan logotyp. När Calles goatlane-katalog
 * saknade sin logga 2026-09-04 gick halva felsökningen åt till att utesluta
 * server, mappning och lagringskvot — allt hade stått här om utfallet hade
 * skrivits ned någonstans.
 *
 * Skrivs på `window` (inte i en store): det här är diagnostik, inte
 * dokumentdata, och får aldrig hamna i något som persisteras eller synkas.
 * Samma mönster som `window.__produlogDev`. Kvittot till ANVÄNDAREN är ett eget
 * kort (`logo-adopt-receipt`) — den här raden är vad som gör kvittot möjligt
 * att skriva sant, och gör nästa rapport från Calle mätbar på en sekund.
 *
 * @returns samma `out`-objekt, med `reason` satt (kedjebart).
 */
function recordLogoRead(out, reason) {
  out.reason = reason;
  try {
    if (typeof window !== 'undefined') {
      window.__produlogLogoRead = { ...out, at: new Date().toISOString() };
    }
  } catch { /* diagnostik får aldrig fälla en import */ }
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
export function finishImport({ headers = [], rows = [], brandName = '', url = '', fresh = false, siteImages = [], collection = '' } = {}) {
  const result = { brandName: false, cover: '', pages: [], chapters: false, header: false };
  result.released = releasePreviousImport(url);
  result.brandName = seedBrandName(brandName);
  if (fresh) {
    // Samma första mall i alla dörrar (rör inte en katalog som redan har en).
    result.template = applyStartTemplate();
    // Tre produktrader per sida (kort `fit-three-rows`): redigeraren mäter och
    // tar minsta förminskning som behövs. Bara på en färsk katalog.
    useCatalogPageStore.getState().setDocumentStyle({ fitRows: 'pending', fitRowsFrom: undefined, fitRowsStep: undefined });
    result.chapters = seedChapters(headers, rows);
    result.chapterImages = result.chapters === 'thin' ? 0 : seedChapterImages(headers, rows);
    result.pages = enableImportedSpecialPages(headers, { chapters: result.chapters !== 'thin' });
    // Sidhuvudet bär loggan och adressen — båda kommer ur just den här
    // importen, så det är här de finns att sätta.
    result.header = seedPageHeader(url);
  }
  result.cover = seedCoverImage(headers, rows, siteImages, url);
  // Omslagets text seedas EFTER `seedBrandName` — den behöver namnet som just
  // skrevs för att kunna komponera "<Varumärke> — The Collection".
  result.coverText = seedCoverText(brandName);
  // Fire-and-forget: loggan får aldrig fördröja att produkterna syns.
  // `headers`/`rows` följer med så omslagsdörren kan avgöra om den packshot
  // som redan sitter där är vårt eget förslag eller hennes val.
  if (url) {
    adoptSiteIdentity(url, { headers, rows, fresh, collection })
      // Kort brand-identity-from-store-url, led b: say what went into the brand, once, and where it lives.
      .then((got) => {
        // Calle 2026-12-10: på en färsk katalog slår butikens utseende på växeln Varumärkets
        // (färger, papper, bilder, typsnitt). Mallen är fallback för det som inte gick att läsa.
        if (fresh && (got?.colors || got?.fonts?.length)) { try { applyBrandLook(); } catch { /* förbättring */ } }
        if (got?.colors || got?.logo) brandSavedNotice({ logo: !!got.logo, colours: !!got.colors });
      })
      .catch(() => { /* best-effort */ });
  }
  return result;
}

/**
 * En NY butik har landat: släpp det en tidigare butiks import skrev och som
 * står orört sedan dess — loggan, berättelsen, kontaktraderna, kollektionens
 * bild och omslagsbilden. Annars står förra butikens identitet kvar på den
 * nya katalogen, för varje fält var gardat med "bara om tomt" (Calle
 * 2026-11-03: "asket.com hade fortfarande morjas.com logo och front page bild").
 *
 * Släpper, raderar inget hon gjort: ett värde hon ändrat räknas som hennes och
 * står kvar (se `staleImportValues`). Samma butik igen släpper ingenting.
 * Anropas av varje dörr i samma ögonblick som raderna landar, FÖRE sådden, så
 * den nya butikens värden fyller de tomma platserna.
 *
 * @param {string} url adressen raderna kom ifrån ('' = fil/kalkylark)
 * @returns {string[]} profilnycklarna (+ 'cover') som släpptes
 */
export function releasePreviousImport(url = '') {
  const released = [];
  if (!hostKey(url)) return released; // se coverFromOtherShop: utan adress, inget byte
  try {
    const profile = useProfileStore.getState();
    const stale = staleImportValues(profile, url);
    const sourceIds = new Set();
    for (const { key, sourceId } of stale) {
      if (key === 'brandLogo') profile.setBrandLogo('');
      else profile.setField(key, '');
      released.push(key);
      sourceIds.add(sourceId);
    }
    // Källan släpper sitt grepp om fälten, så panelen inte påstår att en
    // borttagen logga kom från morjas.com.
    for (const id of sourceIds) profile.forgetBrandSource?.(id);
    const cps = useCatalogPageStore.getState();
    const front = cps.specialPages?.page_front;
    if (front && coverFromOtherShop(front, url)) {
      cps.setPageColors('page_front', { heroImage: '', heroImageAuto: '', heroImageAutoFrom: '' });
      released.push('cover');
    }
  } catch { /* ett städsteg får aldrig fälla en import */ }
  return released;
}

export default finishImport;

/** "Sparat i varumärket: logga och färger. Ändra under Varumärke." (only what was saved). */
async function brandSavedNotice({ logo, colours }) {
  try {
    const [{ default: useI18nStore }, { translations }, { notice }] = await Promise.all([
      import('../i18n/useI18n'), import('../i18n/translations'), import('./notice'),
    ]);
    const lang = useI18nStore.getState().lang;
    const tr = (k) => translations[lang]?.[k] ?? translations.en[k] ?? k;
    const what = [logo && tr('brandSavedLogo'), colours && tr('brandSavedColours')].filter(Boolean).join(tr('brandSavedAnd'));
    if (what) notice(tr('brandSavedNotice').replace('{0}', what));
  } catch { /* a notice is never a condition */ }
}
