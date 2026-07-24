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

function genShareId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  const rnd = crypto.getRandomValues(new Uint8Array(14));
  for (let i = 0; i < 14; i++) id += chars[rnd[i] % chars.length];
  return id;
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
  if (!snapshot?.catalog || (!settings.wholesalePrices && !settings.orderColumn)) return snapshot;
  snapshot.catalog.documentStyles = {
    ...snapshot.catalog.documentStyles,
    ...(settings.wholesalePrices ? { priceMode: 'wholesale' } : {}),
    ...(settings.orderColumn ? { showOrderColumn: true, orderColumnLabel: settings.orderColumnLabel || 'Qty' } : {}),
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

  const id = genShareId();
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
export function logShareEvent(id, kind, page = null, session = null) {
  supabase
    .rpc('log_share_event', { p_id: id, p_kind: kind, p_page: page, p_session: session })
    .then(() => {}, () => {});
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
  return Array.isArray(data) ? data[0] : data; // { exists, expired, has_password, title, recipient_name, show_powered_by, og_title, og_description, og_image }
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
