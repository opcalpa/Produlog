// CF Pages Function — fetch ONE picture from the web for the custom studio
// (kort custom-paste-image, Calle 2026-11-08: "snabbt klistra in bilder från webben").
//
// The studio first tries the picture's own server (many CDNs allow it). When that
// server forbids it (CORS), this function fetches it instead and hands the bytes
// back from our own origin. Only pictures, only public hosts, max 8 MB, no cookies
// forwarded. GET /api/fetch-image?url=<https://…>

const MAX_BYTES = 8 * 1024 * 1024;

// Same host guard as capture-site.js (no shared module place under functions/ yet).
export function isBlockedHost(hostname) {
  const h = (hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local')) return true;
  if (h === '0.0.0.0' || h === '::1' || h === '[::1]') return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
}

const fail = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json' } });

export async function onRequestGet({ request }) {
  let target;
  try { target = new URL(new URL(request.url).searchParams.get('url') || ''); } catch { return fail(400, 'bad-url'); }
  if (!/^https?:$/.test(target.protocol) || isBlockedHost(target.hostname)) return fail(400, 'bad-url');
  let res;
  try {
    res = await fetch(target.toString(), { redirect: 'follow', headers: { accept: 'image/*', 'user-agent': 'Produlog-Studio/1.0 (+https://getprodulog.com)' } });
  } catch { return fail(502, 'unreachable'); }
  try { if (isBlockedHost(new URL(res.url || target).hostname)) return fail(400, 'bad-url'); } catch { /* keep the target's verdict */ }
  if (!res.ok) return fail(502, `upstream-${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!type.startsWith('image/')) return fail(415, 'not-an-image');
  if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) return fail(413, 'too-large');
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) return fail(413, 'too-large');
  return new Response(buf, { status: 200, headers: { 'content-type': type, 'cache-control': 'private, max-age=600', 'x-content-type-options': 'nosniff' } });
}
