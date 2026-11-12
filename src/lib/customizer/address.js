// Kort custom-kit-address-without-https (UX-rond 2026-11-12): people write a club's address the
// way they say it, "dgk.nu", never "https://dgk.nu". A text that looks like a domain (with an
// optional path) gets https:// in front; anything else is not an address.

const WITH_SCHEME = /^https?:\/\/\S+$/i;
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;

/** "dgk.nu" → "https://dgk.nu"; "https://x.se/a" unchanged; "" for text that is not an address. */
export function webAddress(raw) {
  const t = String(raw ?? '').trim();
  if (!t) return '';
  if (WITH_SCHEME.test(t)) return t;
  return !/\s/.test(t) && DOMAIN.test(t) ? `https://${t}` : '';
}
