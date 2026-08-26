// Förhandsvisningen går till första sidan som PÅVERKAS av det du just ändrade.
//
// Calle 2026-08-26: byter man Table→Visual eller upplägg i vänstermenyn står
// katalogen kvar på framsidan och man ser inte ändringen. "Skulle vilja ha en
// bredare funktionalitet som gör att man alltid tas till första exemplet i
// katalogens preview som påverkas av de ändringar man gör i vänstermenyn.
// Känns viktigare än Inspektorn, som ju alltid visas ihop med den del man
// ändrar i previewn."
//
// 🔑 MÅLET HÄRLEDS UR VAD SOM ÄNDRADES — ingen kontroll kopplas för sig.
// Alla designval i vänstermenyn går redan genom EN dörr (`setDocumentStyle`),
// så nycklarna i patchen räcker för att svara på "vilken sida ska jag titta
// på?". Att i stället wire:a varje knapp hade betytt att nästa reglage någon
// lägger till tyst tappar beteendet.
//
// Ärlig reserv: en nyckel vi inte känner igen ger `document` = INGEN scroll.
// Hellre stilla än ett hopp till fel sida.

import { CHAPTER_STYLE_KEYS } from './chapters';

// Nycklar som styr SPECIALSIDOR. Var och en pekar ut vilken sida den träffar,
// så en ändring av omslagets kontaktfält tar dig till omslaget — inte till
// produktsida ett.
const SPECIAL_KEYS = {
  coverLayout: 'page_front',
  coverAlign: 'page_front',
  coverAccent: 'page_front',
  backLayout: 'page_back',
  brandLayout: 'page_brand',
  seasonLayout: 'page_season',
  tocLayout: 'page_toc',
};

// Bokföringsnycklar: de RENDERAR ingenting, de bara noterar vilket val som
// gjordes. De måste ignoreras när scopet räknas ut — annars gör de varje patch
// "blandad" och därmed dokumentbred. Uppläggs-korten skriver `dispositionId`
// bredvid formen, och utan den här listan hade just de korten — ett av de två
// fall Calle nämnde — slutat scrolla.
const NEUTRAL_KEYS = new Set(['dispositionId']);

/**
 * Vilken del av katalogen rör den här ändringen?
 *
 * @param {string[]} keys nycklarna i den skrivna patchen
 * @returns {'product-pages'|`special:${string}`|'document'}
 */
export function scopeOfStylePatch(keys = []) {
  const list = (keys || []).filter(Boolean).filter((k) => !NEUTRAL_KEYS.has(k));
  if (!list.length) return 'document';

  // 🔑 SPÄNNER PATCHEN ÖVER FLERA SCOPE ÄR DEN DOKUMENTBRED. Ett mallbyte
  // skriver ett tjugotal nycklar i ett svep — typografi, omslag OCH layout. Att
  // då hoppa till första produktsidan vore att peka ut en av tjugo ändringar
  // som "den". Regeln fångades av ett test, inte av kodgranskning: den första
  // versionen lät `layout` vinna över resten och skickade iväg vyn vid varje
  // mallbyte.
  //
  // Produktsidornas nycklar är exakt de som redan får avvika per kapitel — den
  // listan ÄR definitionen av vad som formar en produktsida (chapters.js), så
  // den läses i stället för att skrivas av.
  const scopes = new Set(list.map((k) => {
    if (SPECIAL_KEYS[k]) return `special:${SPECIAL_KEYS[k]}`;
    if (CHAPTER_STYLE_KEYS.includes(k)) return 'product-pages';
    return 'document';
  }));

  if (scopes.size !== 1) return 'document';
  return [...scopes][0];
}

/**
 * Vilken sida ska i så fall fram? `null` = låt vyn stå still.
 *
 * @param {Array<{index:number, kind:'data'|'special', id?:string}>} pages
 * @param {string} scope ur scopeOfStylePatch
 * @param {(index:number)=>number} visibility 0..1, hur stor del av sidan som syns
 */
export function pickRevealTarget(pages = [], scope = 'document', visibility = () => 0) {
  if (!scope || scope === 'document') return null;

  const affected = scope === 'product-pages'
    ? pages.filter((p) => p.kind === 'data')
    : pages.filter((p) => p.kind === 'special' && p.id === scope.slice('special:'.length));
  if (!affected.length) return null;

  // 🔑 "ALLTID" BETYDER "ALLTID NÄR JAG INTE REDAN SER DEN". Står man på
  // produktsida 4 och ändrar antal per rad ska vyn inte kastas till sida 3 —
  // ändringen syns ju redan. Att flytta någon som tittar på rätt sak är
  // värre än att låta bli.
  if (affected.some((p) => visibility(p.index) >= 0.5)) return null;

  return affected[0].index;
}

/**
 * Scrolla behållaren till en sida. EN implementation — samma fyra rader låg
 * kopierade i CatalogPage (två gånger), ReviewMode och CatalogMobile.
 */
export function scrollPreviewToPage(container, index, opts = {}) {
  if (!container || index == null) return false;
  const el = container.querySelectorAll('[data-page]')[index];
  if (!el) return false;
  el.scrollIntoView({ behavior: opts.behavior || 'smooth', block: opts.block || 'center' });
  return true;
}

/** Hur stor andel av sidan som syns i behållaren just nu (0..1). */
export function pageVisibility(container, index) {
  if (!container) return 0;
  const el = container.querySelectorAll('[data-page]')[index];
  if (!el) return 0;
  const top = el.offsetTop;
  const bottom = top + el.offsetHeight;
  const viewTop = container.scrollTop;
  const viewBottom = viewTop + container.clientHeight;
  const overlap = Math.min(bottom, viewBottom) - Math.max(top, viewTop);
  if (overlap <= 0) return 0;
  return overlap / Math.max(1, el.offsetHeight);
}
