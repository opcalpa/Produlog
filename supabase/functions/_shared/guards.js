// Rena grind-funktioner för de betalda edge-funktionerna.
//
// Medvetet .js och inte .ts: Deno importerar .js rakt av, och Node kan importera
// samma fil i ett test. Samma trick som agent-route/prompt.js. Grindarna är den
// del av härdningen som faktiskt går att bevisa utan en Deno-runtime, så de ska
// ligga där ett test når dem — inte inbakade i index.ts.
//
// Testas av tests/edge-guards.test.mjs.

/**
 * Plockar ut användarens id ur Authorization-headern.
 *
 * 🔑 VARFÖR DEN HÄR FUNKTIONEN ÄR HELA POÄNGEN: Supabases anon-/publishable-nyckel
 * ligger i den publika klientbundlen och PASSERAR gatewayens verify_jwt. Den bär
 * ingen `sub`-claim — den är ingen användare. En funktion som bara litar på att
 * gatewayen släppte igenom anropet är därför öppen för internet. Det var precis
 * analyze-images tillstånd fram till 2026-08-25.
 *
 * Returnerar null för: anon-nyckeln, publishable-nycklar (inte ens JWT:er),
 * saknad header, trasiga tokens. Alla ska nekas likadant.
 */
export function userIdFromAuth(req) {
  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    // Nyckel-tokens (anon/service_role) har en role-claim men ingen riktig användare.
    if (payload.role === 'anon') return null;
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

/**
 * Adressen anropet kom ifrån, så gott vi kan veta den.
 *
 * Används ENBART som takgränsnyckel för gästlanan (se guestIdFromRequest).
 * Den går att förfalska med en egen `x-forwarded-for` — men Supabases gateway
 * SÄTTER headern, den vidarebefordrar inte klientens, så det första värdet är
 * gatewayens observation. Även om någon kom förbi det finns det globala taket
 * kvar under, och det är det som skyddar plånboken.
 */
export function clientIpFromRequest(req) {
  const xff = req.headers.get('x-forwarded-for') || '';
  const first = xff.split(',')[0].trim();
  return first || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || '';
}

/** Bucketen alla gäster delar när vi inte kan skilja dem åt. Fast, giltig uuid. */
export const SHARED_GUEST_ID = '00000000-0000-4000-8000-0000feed0001';

/**
 * Pseudonym, stabil identitet för en INTE inloggad besökare.
 *
 * Varför den behövs: gästlanan måste kunna ha ett tak per besökare, och
 * `edge_fn_usage.user_id` är `uuid not null`. Att skapa riktiga anonyma
 * auth-användare för varje besökare hade förorenat auth.users permanent för en
 * demo — det här är en takgränsnyckel, inte ett konto.
 *
 * 🔑 SALTET GÖR DEN ICKE-VÄNDBAR. En rå IP-hash är trivial att brute-forcea
 * (hela IPv4-rymden är 2^32) och skulle alltså vara personuppgiften själv,
 * lagrad i klartext-ekvivalent form. Med ett hemligt salt är raden bara en
 * räknare. Saknas saltet får ingen egen bucket — då delar alla gäster EN, och
 * det globala taket blir det som gäller. Det är fel åt rätt håll.
 *
 * Saknas IP helt hamnar besökaren i den delade bucketen av samma skäl: hellre
 * en gemensam gräns än en gräns som inte finns.
 */
export async function guestIdFromRequest(req, salt) {
  const ip = clientIpFromRequest(req);
  if (!ip || !salt) return SHARED_GUEST_ID;
  const bytes = new TextEncoder().encode(`${salt}:feed-guest:${ip}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hex = Array.from(digest.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Undantag från gästkvoterna (Calle 2026-11-04: "filtrera bort mitt IP").
 *
 * Listan är HASHAR (guestIdFromRequest), aldrig råa IP-adresser: samma
 * pseudonym som kvoten redan räknar på, så ingen IP lagras någonstans.
 * Kommaseparerad i hemligheten GUEST_QUOTA_EXEMPT. En exakt träff krävs;
 * den delade bucketen (SHARED_GUEST_ID) kan aldrig undantas, annars öppnas
 * taket för alla gäster vi inte kan skilja åt.
 */
export function isExemptGuest(guestKey, list) {
  if (!guestKey || guestKey === SHARED_GUEST_ID) return false;
  const keys = String(list || '').split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
  return keys.includes(String(guestKey).toLowerCase());
}

// Anthropics tak för bildinput.
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

// De fyra bildformat Anthropics vision-API tar emot. En .bmp eller .svg som
// slinker igenom hade annars kostat ett helt anrop innan API:t avvisade den —
// och användaren hade fått "något gick fel" i stället för ett begripligt besked.
export const ANTHROPIC_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

/**
 * analyze-image: bilden måste vara en INBÄDDAD data-URL.
 *
 * Strängen gick tidigare rakt in i OpenAI:s `image_url.url`, och OpenAI hämtar
 * http(s)-URL:er själv — alltså ett hämta-godtycklig-URL-primitiv på vårt konto,
 * utan storlekstak.
 */
export function validateImage(raw) {
  if (typeof raw !== 'string' || !raw) return { ok: false, error: 'imageBase64 is required' };
  const m = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) return { ok: false, error: 'imageBase64 must be a base64 image data URL' };
  // base64 → bytes ≈ längd × 3/4; räcker gott för ett tak.
  const approxBytes = Math.floor(m[2].length * 0.75);
  if (approxBytes > MAX_IMAGE_BYTES) return { ok: false, error: 'image too large (max 8 MB)' };
  // Anthropic vill ha media_type och nyttolasten var för sig (till skillnad från
  // OpenAI, som tog hela data-URL:en). `url` behålls för bakåtkompatibilitet.
  if (!ANTHROPIC_IMAGE_TYPES.includes(m[1])) {
    return { ok: false, error: `unsupported image type ${m[1]} (use jpeg, png, gif or webp)` };
  }
  return { ok: true, url: raw, mediaType: m[1], data: m[2] };
}

/**
 * analyze-design: brandIngest skickar legitima FJÄRR-bild-URL:er (en bild fångad
 * från kundens sajt), så url-källan kan inte tas bort som i analyze-image. Men
 * strängen gick ovaliderad till Anthropic, som hämtar den själv — samma klass som
 * SSRF-hålet i PDF-endpointen (fixat 2026-08-25). Kräv https, neka allt inåtpekande.
 */
export function isSafeRemoteImageURL(raw) {
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local')) return false;
  if (h.includes(':')) return false; // IPv6-literal (inkl. ::1) — ingen legitim användning här
  // Råa IPv4-adresser: neka privata/loopback/link-local-intervall.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    const [a, b] = h.split('.').map(Number);
    if (a === 127 || a === 10 || a === 0 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254)) return false;
  }
  return true;
}

// ── Feed-import (Google Merchant / Meta Commerce) ──────────────────────────
//
// "Klistra in din feed-URL" betyder att servern hämtar en adress användaren
// valt. Det är samma SSRF-primitiv som fanns i render-pdf och capture-site,
// och den ska grindas likadant.

/**
 * Får servern hämta den här adressen?
 *
 * Samma regeluppsättning som isSafeRemoteImageURL — https, ingen localhost,
 * inga privata/loopback/link-local IPv4-intervall, ingen IPv6-literal.
 *
 * ⚠️ KÄND BEGRÄNSNING, medvetet dokumenterad i stället för bortglömd: det här
 * är en NAMN-grind, inte en resolver-grind. Ett publikt värdnamn som pekar på
 * 10.x passerar (DNS-rebinding). Samma nivå som resten av kodbasen ligger på
 * (se kommentaren i capture-site.js). Den riktiga fixen är att slå upp adressen
 * och grinda på den upplösta IP:n; det ligger som eget readiness-kort.
 */
export function isSafeFeedURL(raw) {
  return isSafeRemoteImageURL(raw);
}

/**
 * Följer en omdirigering till en adress vi inte får hämta?
 *
 * Det här är hålet namn-grinden ensam INTE täcker: en helt legitim publik URL
 * kan 302:a vidare till http://169.254.169.254 (molnens metadata-endpoint).
 * Varje hopp måste därför prövas på nytt, inte bara den användaren skrev.
 */
export function nextHopIsSafe(location, base) {
  if (!location) return false;
  try { return isSafeFeedURL(new URL(location, base).toString()); } catch { return false; }
}

/**
 * Ser svaret ut som en vanlig webbsida i stället för en feed?
 *
 * Den vanligaste felinmatningen är att handlaren klistrar in sin butiks-URL.
 * Utan den här kontrollen blir resultatet en tom import utan förklaring, vilket
 * läser som att funktionen är trasig snarare än att adressen var fel.
 */
export function looksLikeHtmlPage(text) {
  const head = String(text || '').slice(0, 2000).toLowerCase();
  if (/<(item|entry)\b/.test(head)) return false;      // en feed vinner alltid
  return /<!doctype html|<html\b|<head\b|<body\b/.test(head);
}

/** Tak för hur mycket vi läser innan vi avbryter. */
export const MAX_FEED_BYTES = 10 * 1024 * 1024;
