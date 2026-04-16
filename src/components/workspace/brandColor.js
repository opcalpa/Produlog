// Deterministic brand color derived from a team id, plus first-letter
// helpers for the BrandSwitcher avatar. We don't store color on the team
// row itself — a hash gives each brand a stable identity "for free".

const PALETTE = [
  '#6366f1', // indigo
  '#ec4899', // pink
  '#f59e0b', // amber
  '#10b981', // emerald
  '#0ea5e9', // sky
  '#8b5cf6', // violet
  '#ef4444', // red
  '#14b8a6', // teal
];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getBrandColor(teamId) {
  if (!teamId) return PALETTE[0];
  return PALETTE[hashString(teamId) % PALETTE.length];
}

export function getBrandInitial(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) return '?';
  return trimmed.charAt(0).toUpperCase();
}
