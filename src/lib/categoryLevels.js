// Single registry for the product category HIERARCHY. Previously the 2-level
// assumption ('category-1' = Category, 'category-2' = Subcategory) was hardcoded
// in ~7 places, and a second, dead mechanism (header.type='category' +
// header.categoryLevel) existed in parallel. This unifies both: a category
// column is simply a column tagged with a category ROLE 'category-N'. Level N
// is the single source of truth for ordering, labels and catalog element IDs.
//
// Depth cap of 4 is evidence-based: a survey of top Swedish design brands found
// 3 levels is the modal depth (Acne, Filippa K, Totême, Nudie, GANT, Design
// House Stockholm) and only large multi-brand retailers (NordicNest) reach 4.
// No brand used 5. Levels beyond 2 are optional everywhere.

export const MAX_CATEGORY_LEVELS = 4;

export const CATEGORY_ROLES = Array.from(
  { length: MAX_CATEGORY_LEVELS },
  (_, i) => `category-${i + 1}`,
);

export function roleForLevel(level) {
  return `category-${level}`;
}

// 1-based level for a role string, or null if it isn't a category role.
export function levelOfRole(role) {
  const m = /^category-(\d+)$/.exec(role || '');
  return m ? Number(m[1]) : null;
}

export function isCategoryRole(role) {
  return CATEGORY_ROLES.includes(role);
}

// Catalog-override element-id prefix per level. Levels 1 & 2 keep their legacy
// 'cat' / 'sub' prefixes so existing override/description/image slices keep
// matching without a migration; deeper levels get 'cat3', 'cat4', …
export function catEidType(level) {
  if (level === 1) return 'cat';
  if (level === 2) return 'sub';
  return `cat${level}`;
}

// The ONE vocabulary, agreed with the user: Main / Sub / Level N
// (rendered "Nivå N" in Swedish via the catLevelWord key). Takes the t()
// function so callers stay i18n-correct.
export function categoryLevelLabel(t, level) {
  if (level === 1) return t('catLevelMain');
  if (level === 2) return t('catLevelSub');
  return `${t('catLevelWord')} ${level}`;
}

// Label straight from a role string (convenience for role-keyed UIs).
export function categoryRoleLabel(t, role) {
  const level = levelOfRole(role);
  return level ? categoryLevelLabel(t, level) : null;
}

// Canonical column NAME for a category column. A category column's name is
// locked to this (not free-text) so headers are self-describing when browsing
// and the name stays a stable, language-independent data key. Deliberately a
// FIXED English string (not i18n): the name is persisted and used inside
// metadata keys, so it must survive a UI-language switch unchanged. The lower
// table's TYPE column still shows the friendly localized label (Main/Sub/Nivå N).
export function categoryColumnName(level) {
  if (level === 1) return 'Category Main';
  if (level === 2) return 'Category Sub';
  return `Category ${level}`;
}
