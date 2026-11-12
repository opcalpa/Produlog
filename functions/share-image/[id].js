// /share-image/:id — the picture of a sales page (kort custom-send-is-a-presentation-page), as
// an image, so a link pasted into mail, iMessage or WhatsApp shows it (og:image must be an https
// address; a data: URL in a tag is worthless to every crawler).
//
// No storage bucket exists, so the picture lives in the row's snapshot and is read through the
// same public RPC the page uses. Same rules as /share/:id: a password-protected or expired link
// gives no picture (the picture IS the content). Only rows with snapshot.presentation answer.

const SUPABASE_URL_FALLBACK = 'https://ouobcxtqrpwilwoscqsq.supabase.co';
const SUPABASE_KEY_FALLBACK = 'sb_publishable_TpSTv5pcE04Hy1DPybXwkQ_2dKVA8xD';

export function decodeDataUrl(src) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(src || ''));
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { type: m[1], bytes };
}

export async function onRequestGet({ env, params }) {
  const id = String(params.id || '').replace(/\.(jpe?g|png|webp)$/i, '');
  if (!/^[a-z0-9-]{6,80}$/.test(id)) return new Response('Not found', { status: 404 });
  const base = env.SUPABASE_URL || env.VITE_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || SUPABASE_KEY_FALLBACK;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  try {
    const metaRes = await fetch(`${base}/rest/v1/rpc/get_shared_catalog_meta`, { method: 'POST', headers, body: JSON.stringify({ p_id: id }), signal: AbortSignal.timeout(3000) });
    const metaRaw = metaRes.ok ? await metaRes.json() : null;
    const meta = Array.isArray(metaRaw) ? metaRaw[0] : metaRaw;
    if (!meta || !meta.row_exists || meta.expired || meta.has_password) return new Response('Not found', { status: 404 });
    const res = await fetch(`${base}/rest/v1/rpc/get_shared_catalog`, { method: 'POST', headers, body: JSON.stringify({ p_id: id, p_password: null }), signal: AbortSignal.timeout(5000) });
    if (!res.ok) return new Response('Not found', { status: 404 });
    const raw = await res.json();
    const row = Array.isArray(raw) ? raw[0] : raw;
    const img = decodeDataUrl(row?.snapshot?.presentation?.images?.[0]?.src);
    if (!img) return new Response('Not found', { status: 404 });
    return new Response(img.bytes, { headers: { 'content-type': img.type, 'cache-control': 'public, max-age=300' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
