// pixabay-search — server-side proxy for Pixabay's REST API.
//
// Two modes via HTTP method:
//   GET  ?q=…&image_type=…&orientation=…&page=…&per_page=…
//        → forwards to https://pixabay.com/api/, returns normalized JSON
//          with Cache-Control: public, max-age=86400 per Pixabay's terms
//          (clients MUST cache results ≥24h to avoid hammering the API).
//   POST { id, url } → server-fetches the image bytes from a pixabay.com
//        URL, returns { src: dataURL, name, source, sourceId, fetchedAt,
//        width, height } so the client never permanently hotlinks. The
//        bytes are inlined into our own storage (zustand → cloudStorage
//        snapshot) and never leave it as a pixabay URL.
//
// Required Supabase secret:
//   PIXABAY_API_KEY — Pixabay REST API key, kept server-side only.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders as sharedCors } from "../_shared/cors.ts";
import { userIdFromAuth, checkUsage, recordUsage } from "../_shared/usage.ts";

// ⚠️ HÄRDAD 2026-08-25: klienten (lib/pixabay.js) krävde redan en session, men
// servern kontrollerade inget. Pixabay-nyckeln har en egen kvot — utan grind
// kunde vem som helst bränna den. SSRF-skyddet (isAllowedImageURL) fanns redan
// och är orört.

const DAILY_LIMIT_PER_USER = 300;   // en bildsökning är billig men kvoten är delad
const MONTHLY_LIMIT_GLOBAL = 20000;

function getCorsHeaders(req: Request) {
  return sharedCors(req, 'GET, POST, OPTIONS');
}

interface PixabayHit {
  id: number;
  pageURL: string;
  type: string;
  tags: string;
  previewURL: string;
  previewWidth: number;
  previewHeight: number;
  webformatURL: string;
  webformatWidth: number;
  webformatHeight: number;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  user_id: number;
}

interface PixabayResponse {
  total: number;
  totalHits: number;
  hits: PixabayHit[];
}

// Trim Pixabay's verbose hit shape to what the client actually needs.
// Drops fields like comment counts / view counts that aren't relevant
// to a mood-image picker.
function normalizeHit(h: PixabayHit) {
  return {
    id: h.id,
    pageURL: h.pageURL,
    type: h.type,
    tags: h.tags,
    previewURL: h.previewURL,
    previewWidth: h.previewWidth,
    previewHeight: h.previewHeight,
    webformatURL: h.webformatURL,
    webformatWidth: h.webformatWidth,
    webformatHeight: h.webformatHeight,
    largeImageURL: h.largeImageURL,
    imageWidth: h.imageWidth,
    imageHeight: h.imageHeight,
    user: h.user,
  };
}

// Defense in depth: only fetch image bytes from pixabay's own CDN. Prevents
// the POST handler from being abused as a generic SSRF proxy.
function isAllowedImageURL(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    return u.hostname === 'pixabay.com'
      || u.hostname.endsWith('.pixabay.com')
      || u.hostname === 'cdn.pixabay.com'
      || u.hostname.endsWith('.cdn.pixabay.com');
  } catch {
    return false;
  }
}

// Convert ArrayBuffer to base64 in chunks so we don't blow the stack
// on a multi-MB image.
function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
  }
  return btoa(binary);
}

serve(async (req: Request) => {
  const cors = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  const apiKey = Deno.env.get('PIXABAY_API_KEY');
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'PIXABAY_API_KEY not configured' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  // Riktig inloggad användare krävs — anon-nyckeln bär ingen sub-claim.
  const userId = userIdFromAuth(req);
  if (!userId) {
    return new Response(JSON.stringify({ error: 'USER_FACING_LOGIN: Logga in för att söka bilder.' }), {
      status: 401,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const limited = await checkUsage(admin, 'pixabay-search', userId, {
    dailyPerUser: DAILY_LIMIT_PER_USER,
    monthlyGlobal: MONTHLY_LIMIT_GLOBAL,
  });
  if (limited) {
    return new Response(JSON.stringify({ error: limited.error }), {
      status: limited.status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  // ─── SEARCH (GET) ────────────────────────────────────────────────
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim();
    if (!q) {
      return new Response(JSON.stringify({ error: 'q query parameter is required' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    const imageType = url.searchParams.get('image_type') || 'photo';
    const orientation = url.searchParams.get('orientation') || 'all';
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const perPage = Math.min(50, Math.max(3, parseInt(url.searchParams.get('per_page') || '24', 10) || 24));
    const safesearch = 'true';

    const pixabay = new URL('https://pixabay.com/api/');
    pixabay.searchParams.set('key', apiKey);
    pixabay.searchParams.set('q', q);
    pixabay.searchParams.set('image_type', imageType);
    pixabay.searchParams.set('orientation', orientation);
    pixabay.searchParams.set('page', String(page));
    pixabay.searchParams.set('per_page', String(perPage));
    pixabay.searchParams.set('safesearch', safesearch);

    try {
      const r = await fetch(pixabay.toString());
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: 'pixabay search failed', status: r.status, detail: txt }), {
          status: 502,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
      const data: PixabayResponse = await r.json();
      const out = {
        total: data.total,
        totalHits: data.totalHits,
        hits: (data.hits || []).map(normalizeHit),
      };
      await recordUsage(admin, 'pixabay-search', userId);
      return new Response(JSON.stringify(out), {
        status: 200,
        headers: {
          ...cors,
          'Content-Type': 'application/json',
          // 24h cache per Pixabay's terms (clients MUST cache ≥24h).
          'Cache-Control': 'public, max-age=86400, s-maxage=86400',
          // Svaret beror nu på Authorization (auth-grinden ovan) — utan Vary
          // kan en delad cache servera ett 200-svar till en oautentiserad
          // anropare, eller ett 401 till en inloggad.
          'Vary': 'Authorization, Origin',
        },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'pixabay fetch threw', detail: String(e) }), {
        status: 502,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
  }

  // ─── DOWNLOAD (POST) ─────────────────────────────────────────────
  if (req.method === 'POST') {
    let body: { id?: number | string; url?: string };
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'invalid json body' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    const { id, url } = body;
    if (!id || !url) {
      return new Response(JSON.stringify({ error: 'id and url are required' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    if (!isAllowedImageURL(url)) {
      return new Response(JSON.stringify({ error: 'url must be a pixabay.com image' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    try {
      const r = await fetch(url);
      if (!r.ok) {
        return new Response(JSON.stringify({ error: 'pixabay image fetch failed', status: r.status }), {
          status: 502,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
      const contentType = r.headers.get('content-type') || 'image/jpeg';
      const buf = await r.arrayBuffer();
      const base64 = bufferToBase64(buf);
      const src = `data:${contentType};base64,${base64}`;
      // Derive a reasonable filename from the URL, e.g.
      // https://cdn.pixabay.com/photo/2020/.../foo-12345.jpg → foo-12345.jpg
      const pathname = new URL(url).pathname;
      const name = pathname.split('/').pop() || `pixabay-${id}.jpg`;
      await recordUsage(admin, 'pixabay-search', userId);
      return new Response(JSON.stringify({
        src,
        name,
        source: 'pixabay',
        sourceId: String(id),
        fetchedAt: new Date().toISOString(),
        bytes: buf.byteLength,
      }), {
        status: 200,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'image download threw', detail: String(e) }), {
        status: 502,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
  }

  return new Response('method not allowed', { status: 405, headers: cors });
});
