// Thin client for the pixabay-search edge function. Centralises:
//   • the SUPABASE_URL + session-token plumbing,
//   • the search / download dispatch,
//   • a tiny in-memory cache so re-typing the same query in one session
//     doesn't trigger a network round-trip (the edge itself sets a 24h
//     Cache-Control for shared caches, but the SPA hits the function
//     enough times during a search session to make a tiny LRU worthwhile).
//
// The edge function holds PIXABAY_API_KEY. The key MUST never appear here.

import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ENDPOINT = `${SUPABASE_URL}/functions/v1/pixabay-search`;

const searchCache = new Map(); // key -> { ts, data }
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h, matches edge Cache-Control

function cacheKey(params) {
  return [params.q, params.image_type, params.orientation, params.page, params.per_page].join('|');
}

async function getAuthHeader() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    const err = new Error('LOGIN_REQUIRED');
    err.code = 'LOGIN_REQUIRED';
    throw err;
  }
  return `Bearer ${session.access_token}`;
}

export async function searchPixabay({ q, image_type = 'photo', orientation = 'all', page = 1, per_page = 24 }) {
  const trimmed = (q || '').trim();
  if (!trimmed) return { total: 0, totalHits: 0, hits: [] };

  const params = { q: trimmed, image_type, orientation, page, per_page };
  const key = cacheKey(params);
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return hit.data;
  }

  const auth = await getAuthHeader();
  const url = new URL(ENDPOINT);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));

  const r = await fetch(url.toString(), { method: 'GET', headers: { Authorization: auth } });
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`pixabay search ${r.status}: ${body.slice(0, 200)}`);
  }
  const data = await r.json();
  searchCache.set(key, { ts: Date.now(), data });
  return data;
}

/**
 * Server-side download → returns { src (dataURL), name, source, sourceId,
 * fetchedAt, bytes }. The Pixabay URL is consumed server-side; the caller
 * gets bytes and must persist them locally (zustand / cloudStorage). The
 * Pixabay URL must never be persisted in our snapshot.
 */
export async function downloadPixabay({ id, url }) {
  if (!id || !url) throw new Error('id and url are required');
  const auth = await getAuthHeader();
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: auth },
    body: JSON.stringify({ id, url }),
  });
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`pixabay download ${r.status}: ${body.slice(0, 200)}`);
  }
  return r.json();
}
