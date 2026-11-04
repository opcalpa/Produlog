// guestShare.js — gästens delningslänk, de rena delarna (kort
// `adopt-guest-share-link`). Ren JS så ett Node-test når dem utan Deno.
//
// Calles beslut 2026-11-04: gästlänk utan konto · badgen alltid på · 1 länk
// per vecka. Länken lever 30 dagar som allt annat gästarbete, och följer med
// till kontot (claim_guest_shares).

export const GUEST_SHARE_LIMITS = {
  dailyPerUser: 1, // ett per FÖNSTER, se windowMs
  windowMs: 7 * 24 * 3600 * 1000,
  monthlyGlobal: 500,
};
export const GUEST_SHARE_TTL_MS = 30 * 24 * 3600 * 1000;
export const MAX_SNAPSHOT_CHARS = 3_000_000;
export const MAX_ROWS = 2000;

/** Samma stump som klientens brandSlug (shareCatalog.js), så id:t har samma form. */
export function brandSlug(name) {
  return String(name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/, '');
}

/** Id: `<slug>-<12 slumptecken>` eller 14 slumptecken. `rnd` = Uint8Array. */
export function makeShareId(brandName, rnd) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const slug = brandSlug(brandName);
  const n = slug ? 12 : 14;
  let tail = '';
  for (let i = 0; i < n; i++) tail += chars[rnd[i] % chars.length];
  return slug ? `${slug}-${tail}` : tail;
}

/**
 * Kroppen från klienten → det som får skrivas, eller { error }.
 * Badgen sätts ALLTID på här (Calles beslut), oavsett vad klienten skickar.
 */
export function validateGuestShareBody(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid body' };
  const guestKey = typeof body.guestKey === 'string' ? body.guestKey.trim() : '';
  if (!/^[A-Za-z0-9-]{16,80}$/.test(guestKey)) return { error: 'Invalid guest key' };
  const snap = body.snapshot;
  if (!snap || typeof snap !== 'object' || !snap.table || !Array.isArray(snap.table.rows)) {
    return { error: 'Invalid snapshot' };
  }
  if (snap.table.rows.length === 0) return { error: 'Empty catalog' };
  if (snap.table.rows.length > MAX_ROWS) return { error: 'Catalog too large' };
  let size = 0;
  try { size = JSON.stringify(snap).length; } catch { return { error: 'Invalid snapshot' }; }
  if (size > MAX_SNAPSHOT_CHARS) return { error: 'Catalog too large' };
  const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  return {
    guestKey,
    snapshot: snap,
    title: clip(body.title, 120) || 'Catalog',
    ogTitle: clip(body.ogTitle, 160) || null,
    brandName: clip(snap.profile?.brandName, 80),
    showPoweredBy: true,
  };
}
