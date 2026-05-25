// Shared helper: find a top-level folder by exact name (case-insensitive)
// or create it. Used by both Library and Design entry points so a Pixabay
// pick from either surface lands in the same canonical "Mood & Backgrounds"
// folder, and a raw upload at root lands in a canonical "Uploads" folder.
//
// Keeping this in lib/ avoids duplicating the find-or-create logic in each
// caller and ensures the case-insensitive match stays consistent if the
// user has renamed the folder casing.
export function ensureFolder(folders, addFolder, name) {
  const wanted = (name || '').trim().toLowerCase();
  if (!wanted) throw new Error('ensureFolder: name is required');
  const existing = (folders || []).find((f) => (f.name || '').trim().toLowerCase() === wanted);
  if (existing) return existing.id;
  return addFolder(null, name);
}
