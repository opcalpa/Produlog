// CF Pages Function — omvägen för en Shopify-butiks produktlista (felvakten 2026-12-10).
//
// Shopify svarar importserverns delade IP med 429 (tonnfurniture.com: 3 av 4 importer
// trots två nya försök, och då blev katalogen tysk och utan priser). Samma adress från
// Cloudflare svarade 200 fyra gånger av fyra. ingest-store frågar därför hit när båda
// försöken fått 429. Bara products.json (butikens eller en kollektions), bara GET,
// inga kakor vidare, högst 3 MB. GET /api/store-json?url=<https://butik/products.json?limit=50>

import { isBlockedHost } from './fetch-image.js';

const MAX_BYTES = 3 * 1024 * 1024;
const PRODUCTS_PATH = /^\/(?:collections\/[^/]+\/)?products\.json$/;

const fail = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json' } });

export async function onRequestGet({ request }) {
  let target;
  try { target = new URL(new URL(request.url).searchParams.get('url') || ''); } catch { return fail(400, 'bad-url'); }
  if (target.protocol !== 'https:' || isBlockedHost(target.hostname) || !PRODUCTS_PATH.test(target.pathname)) return fail(400, 'bad-url');
  let res;
  try {
    res = await fetch(target.toString(), { redirect: 'follow', headers: { accept: 'application/json', 'user-agent': 'Produlog/1.0 (+https://getprodulog.com)' } });
  } catch { return fail(502, 'unreachable'); }
  try {
    const final = new URL(res.url || target);
    if (isBlockedHost(final.hostname) || !PRODUCTS_PATH.test(final.pathname)) return fail(400, 'bad-url');
  } catch { /* behåll målets dom */ }
  // Butikens status går vidare oförändrad: ett 429 här också syns som 429 i ingest-store.
  if (!res.ok) return fail(res.status, `upstream-${res.status}`);
  if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) return fail(413, 'too-large');
  const text = await res.text();
  if (text.length > MAX_BYTES) return fail(413, 'too-large');
  return new Response(text, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff' } });
}
