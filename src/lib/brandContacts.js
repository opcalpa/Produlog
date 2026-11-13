// Kort profile-drawer-everywhere-and-polished, punkt 8: the brand's contacts.
// `email`/`phone` on the profile are the general ones; `contacts` holds named
// people by role. Only `sales` has a reader today (the sales page's reply); a
// role without a surface that shows it is not offered (a control that lies).
export const CONTACT_ROLES = ['sales'];

export function contactOf(contacts, role) {
  const list = Array.isArray(contacts) ? contacts : [];
  return list.find((c) => c && c.role === role) || null;
}

/** contacts with `role` replaced by `patch` merged in; an all-empty contact is dropped. */
export function withContact(contacts, role, patch) {
  const list = (Array.isArray(contacts) ? contacts : []).filter((c) => c && c.role !== role);
  const cur = contactOf(contacts, role) || { role };
  const next = { ...cur, ...patch, role };
  const empty = !['name', 'email', 'phone'].some((k) => String(next[k] || '').trim());
  return empty ? list : [...list, next];
}

/** Where a buyer's reply goes: the sales contact first, then the brand's general e-mail. */
export function replyAddress({ contacts, email } = {}) {
  return String(contactOf(contacts, 'sales')?.email || '').trim() || String(email || '').trim();
}
