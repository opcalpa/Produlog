// Share-link premium tier — client API.
//
// A published catalog is a fully self-contained snapshot (the four catalog
// stores' state) stored in `shared_catalogs`. The public viewer is
// UNAUTHENTICATED, so the snapshot must carry everything needed to render —
// no live store/RLS fetch. Snapshot images are already base64/data-URL in
// the stores (same model `user_data` round-trips in prod today).
//
// Security: anon clients can NEVER select the table directly. All public
// reads go through SECURITY DEFINER RPCs (get_shared_catalog_meta /
// get_shared_catalog) that enforce expiry + password and bump view_count.

import { supabase } from './supabase';
import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import useImageStore from '../store/useImageStore';
import useUiPrefsStore from '../store/useUiPrefsStore';
import { getActiveWorkspaceId } from './workspaceKey';
import { sharedContactProfile } from './coverObjects';

/**
 * Varumärkets namn som URL-stump. Ren funktion, exporterad för test.
 *
 * `normalize('NFD')` + strip av kombinerande tecken gör å→a, ä→a, ö→o. Utan det
 * hade ett svenskt varumärke tappat halva sitt namn i saneringen — och de flesta
 * kunderna heter något med å, ä eller ö.
 */
export function brandSlug(name) {
  return String(name || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/, '');
}

/**
 * Delningslänkens id.
 *
 * 🔑 LÄNKEN ÄR OFTA DET FÖRSTA MOTTAGAREN SER AV OSS (kortet
 * `share-url-carries-the-brand`). Fram till 2026-09-04 var id:t 14 slumpade
 * tecken — `getprodulog.com/share/k3m9x2vq7bnr4t`. Oläsbart, opersonligt, och i
 * ett mejl eller en Slack-tråd ser det ut som spårningsskräp. Nu bär det
 * varumärkets namn först: `getprodulog.com/share/goatlane-x7k2m9q4bn3r`.
 *
 * SÄKERHETEN ÄR OFÖRÄNDRAD I PRAKTIKEN. Slugen är GISSNINGSBAR med flit — den
 * är butikens namn — så hela hemligheten ligger som förut i den slumpade
 * svansen. Den är 12 tecken ur 36 = ~62 bitar, mot tidigare 14 tecken = ~72.
 * Båda är långt bortom gissbart för en resurs som dessutom har utgång och
 * valfritt lösenord; det som INTE fick hända är att slugen ersätter entropi,
 * och den gör den inte — den läggs till.
 *
 * Utan varumärkesnamn (gäst, namnlöst utrymme) blir det som förut: ren slump.
 */
function genShareId(brandName) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const slug = brandSlug(brandName);
  const n = slug ? 12 : 14;
  let rndPart = '';
  const rnd = crypto.getRandomValues(new Uint8Array(n));
  for (let i = 0; i < n; i++) rndPart += chars[rnd[i] % chars.length];
  return slug ? `${slug}-${rndPart}` : rndPart;
}

// JSON round-trip drops zustand actions (functions) — we keep only state.
function plain(state) {
  return JSON.parse(JSON.stringify(state));
}

// Captures the live editor state into a self-contained snapshot. The public
// viewer seeds these exact slices back into the stores and renders the
// existing bare catalog — zero duplicated render code.
export function buildCatalogSnapshot() {
  const t = useTableStore.getState();
  const c = useCatalogPageStore.getState();
  const p = useProfileStore.getState();
  const img = useImageStore.getState();
  const ui = useUiPrefsStore.getState();

  return {
    v: 1,
    table: plain({
      headers: t.headers,
      rows: t.rows,
      categoryImages: t.categoryImages,
      categoryDescriptions: t.categoryDescriptions,
      // Kollektionernas bilder och texter följer med i länken (kort cloud-table-load-drops-collection-meta).
      collectionImages: t.collectionImages,
      collectionDescriptions: t.collectionDescriptions,
    }),
    catalog: plain({
      specialPages: c.specialPages,
      pageOrder: c.pageOrder,
      _nextId: c._nextId,
      documentStyles: c.documentStyles,
      overrides: c.overrides,
    }),
    profile: plain({
      companyName: p.companyName,
      brandName: p.brandName,
      brandStory: p.brandStory,
      brandImage: p.brandImage,
      brandLogo: p.brandLogo,
      seasonTitle: p.seasonTitle,
      seasonSubtitle: p.seasonSubtitle,
      seasonImage: p.seasonImage,
      seasonDescription: p.seasonDescription,
      seasonBgColor: p.seasonBgColor,
      // Kontaktblocket på omslagen — varje nyckel med, värdet bara när det
      // visas (se sharedContactProfile). Utan dem såg en mottagare inget.
      ...sharedContactProfile(c.specialPages, p),
    }),
    images: plain({ folders: img.folders, customRoles: img.customRoles }),
    uiPrefs: plain({
      catalogProductImageType: ui.catalogProductImageType,
      catalogCategoryImageType: ui.catalogCategoryImageType,
    }),
  };
}

// Linesheet flags (fable-4) patch the SNAPSHOT's documentStyles only — the
// link renders wholesale prices / an order column while the editor state
// stays untouched. Per-link, reversible, additive.
function applyLinesheetPatch(snapshot, settings) {
  const hasLink = typeof settings.linkProducts === 'boolean';
  if (!snapshot?.catalog || (!settings.wholesalePrices && !settings.orderColumn && !hasLink)) return snapshot;
  snapshot.catalog.documentStyles = {
    ...snapshot.catalog.documentStyles,
    ...(settings.wholesalePrices ? { priceMode: 'wholesale' } : {}),
    ...(settings.orderColumn ? { showOrderColumn: true, orderColumnLabel: settings.orderColumnLabel || 'Qty' } : {}),
    // Ägarens val "varje produkt leder till din butik" (share-product-links-to-shop).
    // Bor i länkens ögonblicksbild som grossistflaggorna: per länk, editorn orörd.
    ...(hasLink ? { shareLinkProducts: settings.linkProducts } : {}),
  };
  return snapshot;
}

// Publish (insert). `settings` = { title, password, expiresAt, recipientName,
// showPoweredBy, ogTitle, ogDescription, ogImage, wholesalePrices,
// orderColumn }. Returns { id, url } or throws. Password is hashed
// server-side in the RPC (pgcrypto).
export async function publishCatalog(settings = {}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('not-authenticated');

  // Varumärkesnamnet läses ur STOREN, inte ur `settings.title`: titeln är
  // länkens rubrik och kan vara vad som helst ("Höst 2026"), medan slugen ska
  // säga VEMS katalog det är. Faller den tillbaka på tomt blir id:t rent
  // slumpat, precis som förut.
  const id = genShareId(useProfileStore.getState().brandName);
  const snapshot = applyLinesheetPatch(buildCatalogSnapshot(), settings);
  const teamId = getActiveWorkspaceId() || null;

  const { error } = await supabase.rpc('publish_shared_catalog', {
    p_id: id,
    p_team_id: teamId,
    p_title: settings.title || 'Catalog',
    p_snapshot: snapshot,
    p_password: settings.password || null,
    p_expires_at: settings.expiresAt || null,
    p_recipient_name: settings.recipientName || null,
    p_show_powered_by: settings.showPoweredBy !== false,
    p_og_title: settings.ogTitle || null,
    p_og_description: settings.ogDescription || null,
    p_og_image: settings.ogImage || null,
  });
  if (error) throw error;

  return { id, url: `${window.location.origin}/share/${id}` };
}

// Provlänken (kort `plg-try-link`): samma rad i shared_catalogs, samma RPC och
// samma lösenord/utgång/statistik som en delningslänk. Ögonblicksbilden bär
// dessutom vart mottagaren ska (`try.next`, vitlistas av dörren) och
// studions recept (`custom.byOrigin`: zoner, lager och loggor per produkt;
// fotot kommer från raden). Adressen är /try/<id>; /share/<id> visar samma
// katalog som läsrum.
export async function publishTryLink({ next = '/', title, password, expiresAt, recipes = {}, recipientName } = {}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('not-authenticated');
  const id = genShareId(useProfileStore.getState().brandName);
  const snapshot = { ...buildCatalogSnapshot(), try: { next }, custom: { byOrigin: plain(recipes) } };
  const { error } = await supabase.rpc('publish_shared_catalog', {
    p_id: id,
    p_team_id: getActiveWorkspaceId() || null,
    p_title: title || useProfileStore.getState().brandName || 'Catalog',
    p_snapshot: snapshot,
    p_password: password || null,
    p_expires_at: expiresAt || null,
    // Läsrummet (/share/<id>) visar "Prepared for …" ovanför katalogen
    // (kort share-edit-door-to-try): klubben designen är gjord för.
    p_recipient_name: recipientName || null,
    p_show_powered_by: true,
    p_og_title: null,
    p_og_description: null,
    p_og_image: null,
  });
  if (error) throw error;
  return {
    id,
    url: `${window.location.origin}/try/${id}`,
    // Samma rad som läsrum, med ägarens dörr till provkopian överst.
    viewUrl: `${window.location.origin}/share/${id}?owner=1`,
  };
}

/**
 * Kort custom-send-is-a-presentation-page: a sales page for ONE picture (the customer of the
 * customer reads it). The snapshot is only { presentation } — no catalog, nothing to edit. The
 * picture rides in the row (no storage bucket) and /share-image/<id> serves it for link previews.
 * `id` given = update that link in place, so a sent link never shows an old version.
 */
export async function publishPresentation(presentation, { id: existing, title } = {}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('not-authenticated');
  const p = { ...presentation, from: { ...(presentation.from || {}), email: presentation.from?.email || user.email || '' } };
  // Kort custom-share-page-sells: a custom title already names the customer ("Tour Classic × Djursholms GK").
  const ogTitle = p.title || [p.product, p.customer].filter(Boolean).join(p.lang === 'sv' ? ' för ' : ' for ') || title || 'Produlog';
  if (existing) {
    const { error } = await supabase.rpc('update_shared_catalog', {
      p_id: existing, p_title: ogTitle, p_password: null, p_clear_password: false, p_expires_at: null,
      p_recipient_name: p.to || p.customer || null, p_show_powered_by: null, p_og_title: ogTitle,
      p_og_description: p.message ? p.message.slice(0, 160) : null, p_og_image: null,
      p_snapshot: { presentation: p },
    });
    if (error) throw error;
    return { id: existing, url: `${window.location.origin}/share/${existing}` };
  }
  const id = genShareId(p.from?.brand || useProfileStore.getState().brandName);
  const { error } = await supabase.rpc('publish_shared_catalog', {
    p_id: id,
    p_team_id: getActiveWorkspaceId() || null,
    p_title: ogTitle,
    p_snapshot: { presentation: p },
    p_password: null,
    p_expires_at: null,
    p_recipient_name: p.to || p.customer || null,
    p_show_powered_by: true,
    p_og_title: ogTitle,
    p_og_description: p.message ? p.message.slice(0, 160) : (p.from?.brand || null),
    p_og_image: `${window.location.origin}/share-image/${id}`,
  });
  if (error) throw error;
  return { id, url: `${window.location.origin}/share/${id}` };
}

// Update settings (and optionally re-snapshot) for a link the caller owns.
export async function updateShareSettings(id, settings = {}, reSnapshot = false) {
  const { error } = await supabase.rpc('update_shared_catalog', {
    p_id: id,
    p_title: settings.title ?? null,
    p_password: settings.password ?? null,
    p_clear_password: settings.clearPassword === true,
    p_expires_at: settings.expiresAt ?? null,
    p_recipient_name: settings.recipientName ?? null,
    p_show_powered_by: settings.showPoweredBy ?? null,
    p_og_title: settings.ogTitle ?? null,
    p_og_description: settings.ogDescription ?? null,
    p_og_image: settings.ogImage ?? null,
    p_snapshot: reSnapshot ? applyLinesheetPatch(buildCatalogSnapshot(), settings) : null,
  });
  if (error) throw error;
}

export async function revokeShare(id) {
  const { error } = await supabase.from('shared_catalogs').delete().eq('id', id);
  if (error) throw error;
}

// Owner-only: list this user's links (direct table select is allowed by RLS
// for the owner; only anon is blocked).
export async function listMyShares() {
  const { data, error } = await supabase
    .from('shared_catalogs')
    .select('id, title, recipient_name, expires_at, view_count, created_at, og_title')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Viewer analytics — per-LINK, never per-person (privacy decision 2026-07-23):
// no cookies/fingerprinting; session is a random per-tab key so the owner can
// count unique visits without identifying anyone. Fire-and-forget.
export function logShareEvent(id, kind, page = null, session = null, target = null) {
  // Felet sväljs i prod (en mätning får aldrig störa läsaren), men syns i dev:
  // `badge_click` föll tyst i två månader (kort `share-badge-click-never-recorded`).
  const onError = (e) => { if (import.meta.env?.DEV) console.warn('[share] log_share_event', kind, e); };
  supabase
    // p_target skickas bara när det finns: då träffar open/page_view även en
    // äldre fyrargumentsversion av funktionen (deploy-ordningen kan inte fälla dem).
    .rpc('log_share_event', { p_id: id, p_kind: kind, p_page: page, p_session: session, ...(target ? { p_target: target } : {}) })
    .then(({ error } = {}) => { if (error) onError(error); }, onError);
}

// Owner-only aggregates for one link:
// { opens, sessions, last_open, pages: [{ page, views }] }
export async function getShareStats(id) {
  const { data, error } = await supabase.rpc('get_share_stats', { p_id: id });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

// Public — lightweight gate metadata (no snapshot). Drives the password
// prompt + OG tags before unlocking.
export async function getShareMeta(id) {
  const { data, error } = await supabase.rpc('get_shared_catalog_meta', { p_id: id });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data; // { row_exists, expired, has_password, title, recipient_name, show_powered_by, og_title, og_description, og_image }
}

// Public — fetch the snapshot. Verifies password + expiry server-side and
// increments view_count. `password` may be null when the link is open.
export async function getSharedCatalog(id, password) {
  const { data, error } = await supabase.rpc('get_shared_catalog', {
    p_id: id,
    p_password: password || null,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row; // { snapshot, title, recipient_name, show_powered_by } | null on bad password
}

// ── Gästens delningslänk (kort `adopt-guest-share-link`) ──────────────────
//
// Calles beslut 2026-11-04: gästlänk utan konto · badgen alltid på · 1 länk
// per vecka. Gästen har ingen auth-identitet, så länken skrivs av edge-
// funktionen create-guest-share och knyts till en slumpad nyckel som bara den
// här webbläsaren känner. Nyckeln är beviset vid claimen (claim_guest_shares)
// och vid gästens enda statistik (öppningarna).
//
// Lagras i en egen nyckel, inte i `pl-guest-claim`: claimen skrivs om vid
// varje import (markGuestWork) och rensas när arbetet adopteras, medan länken
// ska kunna tas över även om gästen aldrig importerat något eget.

const GUEST_SHARE_KEY = 'pl-guest-share';
const FN_URL = import.meta.env.VITE_SUPABASE_URL;
const FN_ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** { key, links: [{ id, url, expiresAt, at }] } — skapas vid första läsning. */
export function readGuestShare() {
  let state = null;
  try { state = JSON.parse(localStorage.getItem(GUEST_SHARE_KEY) || 'null'); } catch { state = null; }
  if (!state || typeof state.key !== 'string' || state.key.length < 16) {
    let key = '';
    try { key = crypto.randomUUID(); } catch { key = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-g`; }
    state = { key, links: [] };
    try { localStorage.setItem(GUEST_SHARE_KEY, JSON.stringify(state)); } catch { /* blockerad lagring */ }
  }
  if (!Array.isArray(state.links)) state.links = [];
  // Utgångna länkar visas inte (de lever 30 dagar).
  state.links = state.links.filter((l) => !l.expiresAt || Date.parse(l.expiresAt) > Date.now());
  return state;
}

function writeGuestShare(state) {
  try { localStorage.setItem(GUEST_SHARE_KEY, JSON.stringify(state)); } catch { /* blockerad lagring */ }
}

/**
 * Gästen publicerar. Returnerar { id, url, expiresAt } eller { error, reason }.
 * `reason: 'guest-share-quota'` = veckans länk är redan gjord.
 */
export async function publishGuestCatalog(settings = {}) {
  const state = readGuestShare();
  let res;
  try {
    res = await fetch(`${FN_URL}/functions/v1/create-guest-share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${FN_ANON}`, apikey: FN_ANON },
      body: JSON.stringify({
        guestKey: state.key,
        title: settings.title || 'Catalog',
        ogTitle: settings.ogTitle || null,
        snapshot: buildCatalogSnapshot(),
      }),
    });
  } catch {
    return { error: 'offline', reason: 'offline' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    return { error: data.error || `Servern svarade ${res.status}.`, reason: data.reason || (res.status === 429 ? 'guest-share-quota' : 'unavailable') };
  }
  const link = { id: data.id, url: `${window.location.origin}/share/${data.id}`, expiresAt: data.expiresAt || null, at: Date.now() };
  writeGuestShare({ ...state, links: [link, ...state.links] });
  return link;
}

/** Öppningarna för gästens länk (null om nyckeln inte stämmer). */
export async function getGuestShareOpens(id) {
  const { key } = readGuestShare();
  const { data, error } = await supabase.rpc('get_guest_share_opens', { p_id: id, p_guest_key: key });
  if (error) throw error;
  return typeof data === 'number' ? data : (data == null ? null : Number(data));
}

/**
 * Efter registreringen: kontot tar över gästens länkar. Adressen ändras inte.
 * Returnerar antalet övertagna länkar. Rör ingenting om gästen aldrig delat.
 */
export async function claimGuestShares() {
  let state = null;
  try { state = JSON.parse(localStorage.getItem(GUEST_SHARE_KEY) || 'null'); } catch { state = null; }
  if (!state?.key || !Array.isArray(state.links) || state.links.length === 0) return 0;
  const { data, error } = await supabase.rpc('claim_guest_shares', { p_guest_key: state.key });
  if (error) return 0;
  try { localStorage.removeItem(GUEST_SHARE_KEY); } catch { /* ignore */ }
  return Number(data) || 0;
}
