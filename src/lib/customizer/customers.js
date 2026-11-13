// Kort custom-customers-are-saved (Calle 2026-11-13): a customer read once stays. Each club the
// seller reads in (logo, the site's colours, their own edits) is kept per brand and comes back on a
// click. Pure functions; the store keeps the list, the studio calls these.
// Same principle as "Varumärket är minnet": what a reading found is saved, shown as saved, reused.

import { logosInUse, swapLogo } from './club.js';

export const MAX_CUSTOMERS = 40;
const MAX_LOGOS = 3;
const MAX_LOGO_CHARS = 400_000; // a data URL; keeps the list small enough for local storage

export const newCustomerId = () => `cust-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * What of a design is the customer: the name, the site it was read from, its logos (the ones in use
 * first) and its colours. null when there is nothing to keep (no name, or a name and nothing else).
 */
export function customerFromDesign(name, recipe = {}) {
  const n = String(name || '').trim();
  if (!n) return null;
  const all = recipe.logos || {};
  const used = [...logosInUse(recipe)];
  const order = [...used, ...Object.keys(all).filter((id) => !used.includes(id))];
  const logos = {};
  for (const id of order) {
    const l = all[id];
    if (!l?.dataUrl || l.dataUrl.length > MAX_LOGO_CHARS) continue;
    logos[id] = l;
    if (Object.keys(logos).length >= MAX_LOGOS) break;
  }
  const kit = recipe.kit && (recipe.kit.from || recipe.kit.siteColours?.length || recipe.kit.colours) ? structuredClone(recipe.kit) : null;
  if (!Object.keys(logos).length && !kit) return null;
  return { name: n.slice(0, 80), site: kit?.from || '', logos, kit };
}

/** The saved customer this design belongs to: same site, else a shared logo, else the same name. */
export function findCustomer(list = [], entry) {
  if (!entry) return null;
  const lower = (s) => String(s || '').trim().toLowerCase();
  if (entry.site) { const hit = list.find((c) => c.site && lower(c.site) === lower(entry.site)); if (hit) return hit; }
  const ids = Object.keys(entry.logos || {});
  const byLogo = list.find((c) => Object.keys(c.logos || {}).some((id) => ids.includes(id)));
  if (byLogo) return byLogo;
  return list.find((c) => lower(c.name) === lower(entry.name)) || null;
}

/** Save (or update) a customer; newest first, at most MAX_CUSTOMERS. Returns { list, id }. */
export function upsertCustomer(list = [], entry, { now = Date.now(), makeId = newCustomerId } = {}) {
  if (!entry) return { list, id: null };
  const hit = findCustomer(list, entry);
  const id = hit?.id || makeId();
  const merged = { ...(hit || {}), ...entry, id, logos: { ...entry.logos }, at: now };
  const rest = list.filter((c) => c.id !== id);
  return { list: [merged, ...rest].slice(0, MAX_CUSTOMERS), id };
}

/** Saved customers matching what is typed (name or site), newest first. */
export function matchCustomers(list = [], query = '') {
  const q = String(query || '').trim().toLowerCase();
  const sorted = [...list].sort((a, b) => (b.at || 0) - (a.at || 0));
  if (!q) return sorted;
  return sorted.filter((c) => c.name.toLowerCase().includes(q) || (c.site || '').toLowerCase().includes(q));
}

/** Does the design already carry work (something drawn or placed)? */
export const hasWork = (recipe = {}) => (recipe.layers || []).some((l) => !l.hidden);

/**
 * The customer on a design: its logos join the library, its colours become the kit, and when ONE logo
 * is on the product the customer's logo takes its place (same position, size, turn). Returns
 * { recipe, swapped }.
 */
export function applyCustomer(recipe = {}, customer) {
  if (!customer) return { recipe, swapped: 0 };
  let out = { ...recipe, logos: { ...(recipe.logos || {}), ...structuredClone(customer.logos || {}) } };
  if (customer.kit) out.kit = structuredClone(customer.kit); else delete out.kit;
  const first = Object.keys(customer.logos || {})[0];
  const inUse = [...logosInUse(recipe)];
  let swapped = 0;
  if (first && inUse.length === 1 && inUse[0] !== first) {
    const res = swapLogo(out, inUse[0], first);
    out = res.recipe; swapped = res.count;
  }
  return { recipe: out, swapped };
}
