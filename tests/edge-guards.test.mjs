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
import {
  userIdFromAuth,
  validateImage,
  isSafeRemoteImageURL,
} from '../supabase/functions/_shared/guards.js';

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
