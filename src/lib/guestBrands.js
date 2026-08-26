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

import { setGuestWorkspaceId, getGuestWorkspaceId } from './workspaceKey';

const REGISTRY_KEY = 'pl-guest-brands';
// Samma dygnshorisont som gäst-claimen och ångra-snapshotten: en sandlåda från
// i går är inte "min butik", och att lista den hade lovat data som stores
// sedan länge slutat hydrera.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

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
 * Returnerar posten, eller null om gästen redan står på ett eget varumärke
 * (då fortsätter inläsningen i det, precis som en andra import i ett vanligt
 * konto hamnar i samma konto).
 */
export function startOwnStoreBrand(host) {
  if (getGuestWorkspaceId()) return null;
  const clean = String(host || '').replace(/^www\./i, '').trim();
  const entry = { id: newGuestId(), host: clean, at: Date.now() };
  writeRegistry([...readRegistry(), entry]);
  setGuestWorkspaceId(entry.id);
  return entry;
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
