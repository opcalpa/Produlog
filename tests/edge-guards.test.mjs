// Vakt för auth-/SSRF-grindarna i de betalda edge-funktionerna.
//
// Kortet `readiness-paid-endpoints-metering` (2026-08-25) stängde tre hål:
// analyze-image anropades med den PUBLIKA anon-nyckeln, systemprompten kom från
// klienten, och bild-URL:er gick ovaliderade till OpenAI/Anthropic som hämtar
// dem själva. Grindarna nedan är hela skyddet — går de sönder är endpointerna
// öppna för internet igen, och det syns inte i UI:t.
//
// Kör: node --test tests/edge-guards.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { userIdFromAuth, validateImage, isSafeRemoteImageURL, isSafeFeedURL, nextHopIsSafe, looksLikeHtmlPage, clientIpFromRequest, guestIdFromRequest, SHARED_GUEST_ID, isExemptGuest } from '../supabase/functions/_shared/guards.js';

// Minimal Request-stand-in — guards.js rör bara headers.get().
const reqWith = (auth) => ({
  headers: { get: (k) => (k.toLowerCase() === 'authorization' && auth ? auth : null) },
});

// btoa i stället för Buffer: samma primitiv som guards.js använder på andra
// hållet (atob), och den finns i både Node och Deno.
const jwt = (payload) => {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.sig`;
};

test('userIdFromAuth: en riktig användare släpps igenom', () => {
  const token = jwt({ sub: '11111111-2222-3333-4444-555555555555', role: 'authenticated' });
  assert.equal(userIdFromAuth(reqWith(`Bearer ${token}`)), '11111111-2222-3333-4444-555555555555');
});

test('userIdFromAuth: ANON-NYCKELN nekas — det här är hela buggen', () => {
  // Så här ser en riktig Supabase-anon-nyckel ut: giltig JWT, ingen sub.
  // Den ligger i den publika bundlen och passerar gatewayens verify_jwt.
  const anon = jwt({ iss: 'supabase', ref: 'ouobcxtqrpwilwoscqsq', role: 'anon', iat: 1, exp: 2 });
  assert.equal(userIdFromAuth(reqWith(`Bearer ${anon}`)), null);
});

test('userIdFromAuth: anon nekas även om någon smugglar in en sub', () => {
  const sneaky = jwt({ role: 'anon', sub: 'not-a-real-user' });
  assert.equal(userIdFromAuth(reqWith(`Bearer ${sneaky}`)), null);
});

test('userIdFromAuth: publishable-nyckel (ingen JWT alls) nekas', () => {
  assert.equal(userIdFromAuth(reqWith('Bearer sb_publishable_abc123')), null);
});

test('userIdFromAuth: saknad/trasig header nekas', () => {
  assert.equal(userIdFromAuth(reqWith(null)), null);
  assert.equal(userIdFromAuth(reqWith('Bearer ')), null);
  assert.equal(userIdFromAuth(reqWith('Bearer a.b.c')), null);
  assert.equal(userIdFromAuth(reqWith(`Bearer ${jwt({ sub: '' })}`)), null);
});

test('validateImage: en inbäddad bild accepteras och delas upp för Anthropic', () => {
  const r = validateImage('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(r.ok, true);
  // Anthropic vill ha media_type och nyttolast var för sig — OpenAI tog hela URL:en.
  assert.equal(r.mediaType, 'image/png');
  assert.equal(r.data, 'iVBORw0KGgo=');
});

test('validateImage: format Anthropic inte stöder nekas FÖRE anropet', () => {
  for (const bad of ['image/bmp', 'image/svg+xml', 'image/tiff', 'image/avif']) {
    const r = validateImage(`data:${bad};base64,AAAA`);
    assert.equal(r.ok, false, bad);
    assert.match(r.error, /unsupported image type/);
  }
  for (const good of ['image/jpeg', 'image/png', 'image/gif', 'image/webp']) {
    assert.equal(validateImage(`data:${good};base64,AAAA`).ok, true, good);
  }
});

test('validateImage: fjärr-URL nekas — OpenAI skulle annars hämta den åt oss', () => {
  for (const bad of [
    'https://attacker.example/x.png',
    'http://169.254.169.254/latest/meta-data/',
    'file:///etc/passwd',
  ]) {
    assert.equal(validateImage(bad).ok, false, bad);
  }
});

test('validateImage: icke-bild-data-URL nekas', () => {
  assert.equal(validateImage('data:text/html;base64,PHNjcmlwdD4=').ok, false);
  assert.equal(validateImage('data:image/png;base64,').ok, false); // tom nyttolast
});

test('validateImage: saknad/fel typ nekas', () => {
  for (const bad of [undefined, null, '', 42, {}]) {
    assert.equal(validateImage(bad).ok, false, String(bad));
  }
});

test('validateImage: 8 MB-taket håller', () => {
  // 12 MB base64 ≈ 9 MB bytes → över taket.
  const huge = `data:image/png;base64,${'A'.repeat(12 * 1024 * 1024)}`;
  const r = validateImage(huge);
  assert.equal(r.ok, false);
  assert.match(r.error, /too large/);
});

test('isSafeRemoteImageURL: publika https-bilder släpps (brandIngest behöver dem)', () => {
  for (const ok of [
    'https://www.aesop.com/img/hero.jpg',
    'https://cdn.shopify.com/s/files/1/foo.png',
  ]) {
    assert.equal(isSafeRemoteImageURL(ok), true, ok);
  }
});

test('isSafeRemoteImageURL: inåtpekande mål nekas', () => {
  for (const bad of [
    'http://example.com/x.png',          // inte https
    'https://localhost/x.png',
    'https://foo.localhost/x.png',
    'https://api.internal/x.png',
    'https://printer.local/x.png',
    'https://127.0.0.1/x.png',
    'https://10.0.0.5/x.png',
    'https://192.168.1.1/x.png',
    'https://172.16.0.1/x.png',
    'https://169.254.169.254/latest/meta-data/',  // molnets metadata-endpoint
    'https://0.0.0.0/x.png',
    'https://[::1]/x.png',
    'file:///etc/passwd',
    'not a url',
  ]) {
    assert.equal(isSafeRemoteImageURL(bad), false, bad);
  }
});

test('isSafeRemoteImageURL: 172.x utanför det privata intervallet är publikt', () => {
  // 172.16–172.31 är privat; 172.15 och 172.32 är det inte.
  assert.equal(isSafeRemoteImageURL('https://172.15.0.1/x.png'), true);
  assert.equal(isSafeRemoteImageURL('https://172.32.0.1/x.png'), true);
  assert.equal(isSafeRemoteImageURL('https://172.31.255.255/x.png'), false);
});

// ── ingest-feed: "klistra in din feed-URL" är en SSRF-primitiv ──────────────
// Servern hämtar en adress användaren valt. Går grinden sönder kan vem som
// helst med ett konto läsa vår interna nätverksyta via vår egen egress, och
// det syns inte i UI:t.

test('isSafeFeedURL: publika https-feedar släpps', () => {
  for (const u of [
    'https://cdn.shopify.com/s/files/1/feed.xml',
    'https://example.se/produkter.tsv',
    'https://172.32.1.1/feed.xml',   // utanför det privata 172.16-31-intervallet
  ]) assert.equal(isSafeFeedURL(u), true, u);
});

test('isSafeFeedURL: inåtpekande och okrypterade mål nekas', () => {
  for (const u of [
    'http://cdn.example.com/feed.xml',      // ingen https
    'https://localhost/feed.xml',
    'https://127.0.0.1/feed.xml',
    'https://10.0.0.5/feed.xml',
    'https://192.168.1.1/feed.xml',
    'https://172.20.1.1/feed.xml',
    'https://169.254.169.254/latest/meta-data/',   // molnets metadata-endpoint
    'https://[::1]/feed.xml',
    'https://db.internal/feed.xml',
    'file:///etc/passwd',
    'inte-en-url',
  ]) assert.equal(isSafeFeedURL(u), false, u);
});

test('nextHopIsSafe: en omdirigering till metadata-endpointen stoppas', () => {
  // Hålet namn-grinden ensam INTE täcker: den första adressen är helt legitim.
  assert.equal(nextHopIsSafe('http://169.254.169.254/latest', 'https://ok.example.com/f'), false);
  assert.equal(nextHopIsSafe('https://10.0.0.5/x', 'https://ok.example.com/f'), false);
});

test('nextHopIsSafe: en vanlig relativ omdirigering tillåts', () => {
  assert.equal(nextHopIsSafe('/v2/feed.xml', 'https://ok.example.com/feed'), true);
  assert.equal(nextHopIsSafe('https://cdn.example.com/feed.xml', 'https://ok.example.com/f'), true);
});

test('nextHopIsSafe: saknad Location är inte "säker" by default', () => {
  assert.equal(nextHopIsSafe(null, 'https://ok.example.com/f'), false);
  assert.equal(nextHopIsSafe('', 'https://ok.example.com/f'), false);
});

test('looksLikeHtmlPage: butikens startsida känns igen som fel inmatning', () => {
  assert.equal(looksLikeHtmlPage('<!DOCTYPE html><html><body>Välkommen'), true);
  assert.equal(looksLikeHtmlPage('<html lang="sv"><head><title>Butik'), true);
});

test('looksLikeHtmlPage: en riktig feed får ALDRIG avvisas som webbsida', () => {
  // Det farliga fallet är INTE en enkel feed — det är en feed vars beskrivning
  // innehåller RÅ html i en CDATA-sektion, vilket är helt normalt för rika
  // produkttexter. Utan feed-undantaget skulle en sådan feed avvisas med
  // "det där är en webbsida", och handlaren hade ingen chans att förstå varför.
  const richFeed = '<?xml version="1.0"?><rss xmlns:g="http://base.google.com/ns/1.0"><channel>'
    + '<link>https://butik.se</link><item><g:id>1</g:id>'
    + '<description><![CDATA[<html><body><p>Handblåst glas</p></body></html>]]></description>'
    + '</item></channel></rss>';
  assert.equal(looksLikeHtmlPage(richFeed), false);

  const plainFeed = '<?xml version="1.0"?><rss><channel><link>https://butik.se</link>'
    + '<item><g:id>1</g:id><link>https://butik.se/p/1</link></item></channel></rss>';
  assert.equal(looksLikeHtmlPage(plainFeed), false);
  assert.equal(looksLikeHtmlPage('id\ttitle\tprice\nX\tVas\t99'), false);
});

// ── Gästlanan (feed-import utan konto) ────────────────────────────────────
//
// Den här grinden ERSÄTTER auth-grinden för ingest-feed, så den måste hålla
// lika hårt. Det som prövas: att en gäst får en STABIL bucket (annars är taket
// verkningslöst — varje anrop hade sett ut som en ny besökare), att två olika
// besökare får OLIKA buckets, och att en saknad IP eller ett saknat salt
// faller tillbaka på den delade bucketen i stället för att tyst ge var och en
// obegränsat utrymme.

const ipReq = (headers) => ({ headers: new Headers(headers) });

test('clientIpFromRequest: gatewayens första x-forwarded-for-värde vinner', () => {
  assert.equal(clientIpFromRequest(ipReq({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' })), '203.0.113.7');
  assert.equal(clientIpFromRequest(ipReq({ 'cf-connecting-ip': '198.51.100.4' })), '198.51.100.4');
  assert.equal(clientIpFromRequest(ipReq({})), '');
});

test('guestIdFromRequest: samma besökare får samma bucket varje gång', async () => {
  const req = ipReq({ 'x-forwarded-for': '203.0.113.7' });
  const a = await guestIdFromRequest(req, 'salt');
  const b = await guestIdFromRequest(req, 'salt');
  assert.equal(a, b);
  // Måste vara en giltig uuid — kolumnen är `uuid not null`, och en sträng som
  // inte är det hade fällt bokföringen (fire-and-forget) TYST, alltså tak av.
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});

test('guestIdFromRequest: två besökare delar inte bucket', async () => {
  const a = await guestIdFromRequest(ipReq({ 'x-forwarded-for': '203.0.113.7' }), 'salt');
  const b = await guestIdFromRequest(ipReq({ 'x-forwarded-for': '203.0.113.8' }), 'salt');
  assert.notEqual(a, b);
});

test('guestIdFromRequest: saltet gör bucketen omöjlig att räkna ut utifrån', async () => {
  // Utan salt vore raden en IP-hash, alltså personuppgiften själv: hela IPv4
  // går att brute-forcea på sekunder. Byte av salt måste ge ett annat värde.
  const req = ipReq({ 'x-forwarded-for': '203.0.113.7' });
  assert.notEqual(await guestIdFromRequest(req, 'salt-a'), await guestIdFromRequest(req, 'salt-b'));
});

test('guestIdFromRequest: saknad IP eller saknat salt → DELAD bucket, aldrig fri lejd', async () => {
  assert.equal(await guestIdFromRequest(ipReq({}), 'salt'), SHARED_GUEST_ID);
  assert.equal(await guestIdFromRequest(ipReq({ 'x-forwarded-for': '203.0.113.7' }), ''), SHARED_GUEST_ID);
});

test('isExemptGuest: bara exakt hash i listan, aldrig den delade bucketen', () => {
  const me = '5ebadc0f-9b4f-e5c6-d994-51751a5a6458';
  assert.equal(isExemptGuest(me, ` ${me.toUpperCase()} , abc`), true);
  assert.equal(isExemptGuest(me, ''), false);
  assert.equal(isExemptGuest(me, undefined), false);
  assert.equal(isExemptGuest('5ebadc0f', me), false);
  assert.equal(isExemptGuest(SHARED_GUEST_ID, SHARED_GUEST_ID), false);
});
