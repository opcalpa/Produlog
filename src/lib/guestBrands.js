// "Här är Maja, här är min butik" — i samma meny.
//
// Kortet `ingest-url-into-own-brand-not-over-demo`. Före det här skrev en
// gäst-inläsning rakt över demodatan: den enda vägen tillbaka var
// `ingest-url-revert-whole-import` (ångra), och jämförelsen "hur ser MIN butik
// ut mot deras?" fanns inte alls. Mentala modellen finns redan i listen —
// "DEMO BRAND · Maja Linen Studio ▾" — så den inlästa butiken hör hemma som
// ännu ett val i den väljaren, inte som ett tillstånd som ersätter allt annat.
//
// Registret ligger MEDVETET utanför det prefixade utrymmet: det är indexet över
// utrymmena och kan inte bo i ett av dem.
//
// Skyddsräcke 1: demo-seeden rörs aldrig. Ett eget varumärke får ett eget
// `guest-<uuid>`-prefix, och demots basnycklar skrivs helt enkelt inte mer.

import { setGuestWorkspaceId, getGuestWorkspaceId, GUEST_WORK_MAX_AGE_MS } from './workspaceKey';

const REGISTRY_KEY = 'pl-guest-brands';
/** Skickas när ett nytt eget varumärke blivit aktivt utan omladdning. */
export const GUEST_BRANDS_EVENT = 'produlog-guest-brands';
// Samma horisont som gäst-claimen (GUEST_WORK_MAX_AGE_MS, 30 dagar sedan
// 2026-11-01). Åldern räknas från senaste arbetet (`touchGuestBrand`), inte
// från första importen: en butik hon ändrade i går ska inte försvinna ur
// väljaren för att den lästes in för en månad sedan.
const MAX_AGE_MS = GUEST_WORK_MAX_AGE_MS;

function readRegistry() {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY);
    const list = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(list)) return [];
    const now = Date.now();
    return list.filter((b) => b && typeof b.id === 'string' && typeof b.at === 'number' && now - b.at <= MAX_AGE_MS);
  } catch {
    return [];
  }
}

function writeRegistry(list) {
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(list));
  } catch { /* storage blockerad — gästen kör vidare utan eget varumärke */ }
}

/** Gästens egna inlästa varumärken, senast först. */
export function listGuestBrands() {
  return readRegistry().sort((a, b) => b.at - a.at);
}

/** Det aktiva egna varumärket, eller null när gästen står på ett demo. */
export function activeGuestBrand() {
  const id = getGuestWorkspaceId();
  if (!id) return null;
  return readRegistry().find((b) => b.id === id) || null;
}

// Ett id som duger som lagringsprefix: inga kolon (de betyder katalog-suffix i
// catalogKey) och inga bindestreck efter `guest-` (stripWsPrefix klipper på
// första bindestrecket efter ws-<id>).
function newGuestId() {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `guest${Date.now().toString(36)}${rnd}`;
}

/**
 * Börja på ett EGET varumärke för den här inläsningen.
 *
 * Anropas FÖRE inläsningen skriver något. Efter det pekar alla store-persists
 * på det nya utrymmet, medan demots basnycklar står orörda på disk — det är
 * hela skyddsräcket: demot skrivs inte över, det slutar bara skrivas TILL.
 *
 * Ett varumärke = EN butik = EN produkttabell som växer över tid (Calle
 * 2026-11-01, kort `adopt-one-brand-per-shop`):
 *   • samma butik igen (eller okänd källa) → null, inläsningen fortsätter i
 *     det varumärke hon står på,
 *   • en ANNAN butik → ett nytt varumärke bredvid. Fram till 2026-11-01
 *     ersatte Galo-importen Goatlane i samma utrymme, och Goatlanes sidhuvud
 *     följde med.
 * Användaren administrerar ingenting: varumärket skapas, namnges ur hosten och
 * väljs automatiskt. `previousId` bär det varumärke hon lämnade, så "ångra
 * hela inläsningen" kan föra henne tillbaka dit i stället för till demot.
 */
export function startOwnStoreBrand(host) {
  const clean = String(host || '').replace(/^www\./i, '').trim();
  const current = getGuestWorkspaceId();
  if (current) {
    const active = readRegistry().find((b) => b.id === current);
    // Okänd aktiv post (utgången, eller ett utrymme utan register) eller
    // ingen host att jämföra med → fortsätt där hon står, som förut.
    if (!active || !clean || active.host === clean) return null;
  }
  const entry = { id: newGuestId(), host: clean, at: Date.now() };
  writeRegistry([...readRegistry(), entry]);
  setGuestWorkspaceId(entry.id);
  // Väljaren i demoraden läser registret vid render och har ingen egen
  // prenumeration. Utan signalen stod den kvar på "Maja" efter en inläsning
  // som inte laddar om sidan (appens CSV-meny, Kaisa, klistra in).
  try { window.dispatchEvent(new Event(GUEST_BRANDS_EVENT)); } catch { /* ingen DOM */ }
  return { ...entry, previousId: current || null };
}

/**
 * Ett eget varumärke för en PROVLÄNK (kort `plg-try-link`). Alltid nytt: en
 * provlänk är någon annans katalog, aldrig en fortsättning på butiken hon står
 * på. `sid` knyter varumärket till länken, så ett andra klick på samma länk
 * går tillbaka till HENNES kopia i stället för att skriva över den.
 */
export function startTryBrand(host, sid, next = '/') {
  const clean = String(host || '').replace(/^www\./i, '').trim();
  const entry = { id: newGuestId(), host: clean, at: Date.now(), sid, next };
  writeRegistry([...readRegistry(), entry]);
  setGuestWorkspaceId(entry.id);
  try { window.dispatchEvent(new Event(GUEST_BRANDS_EVENT)); } catch { /* ingen DOM */ }
  return entry;
}

/**
 * Förnya ett eget varumärkes ålder: hon arbetade i det eller kom tillbaka till
 * det. Utan det räknades horisonten från första importen, och en butik hon
 * ändrade i går kunde försvinna ur väljaren. Tyst no-op för okänt id.
 */
export function touchGuestBrand(id = getGuestWorkspaceId()) {
  if (!id) return;
  const list = readRegistry();
  if (!list.some((b) => b.id === id)) return;
  writeRegistry(list.map((b) => (b.id === id ? { ...b, at: Date.now() } : b)));
}

/** Byt till ett eget varumärke. Anroparen laddar om — stores hydrerar vid init. */
export function activateGuestBrand(id) {
  if (!readRegistry().some((b) => b.id === id)) return false;
  setGuestWorkspaceId(id);
  return true;
}

/** Tillbaka till demots oprefixade utrymme. Det egna varumärket ligger kvar. */
export function leaveGuestBrand() {
  setGuestWorkspaceId(null);
}

/**
 * Glöm ett eget varumärke helt.
 *
 * Bara registerposten och pekaren — de prefixade nycklarna lämnas, eftersom en
 * gäst som råkar klicka fel annars förlorar sin import utan väg tillbaka.
 * localStorage städas ändå av webbläsaren, och posten filtreras bort efter ett
 * dygn av åldersregeln ovan.
 */
export function forgetGuestBrand(id) {
  writeRegistry(readRegistry().filter((b) => b.id !== id));
  if (getGuestWorkspaceId() === id) setGuestWorkspaceId(null);
}

/** Etiketten i väljaren: "Din butik · byredo.com". */
export function guestBrandLabel(entry, ownStoreWord) {
  const word = ownStoreWord || 'Your shop';
  return entry?.host ? `${word} · ${entry.host}` : word;
}
