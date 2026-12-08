// Sidornas namn på användarens språk.
//
// Specialsidorna föds med ett engelskt namn i datat (`catalogDefaults.js`:
// "Front Page", "Back Page" …), och den sparade etiketten vann över
// översättningen, så en svensk användare såg engelska sidnamn i sidlistan och
// i Granska (UX-ronden 2026-12-07, editor-i18n-slice-4 punkt 3). Ett namn som
// är ett av förvalen räknas som inget namn: då gäller sidtypens översättning.
// Ett namn hon skrivit själv står kvar.

const KEY_BY_TYPE = {
  front: 'frontPage',
  toc: 'tableOfContents',
  brand: 'brandIntroduction',
  season: 'seasonCollection',
  back: 'backPage',
  proposal: 'proposalPage',
  free: 'freePage',
};

const DEFAULT_LABELS = new Set([
  'Front Page', 'Table of Contents', 'Contents', 'Back Page', 'Brand Introduction',
  'Collection', 'Proposal', 'Free page', 'Free Page',
]);

export function isDefaultPageLabel(label) {
  return !label || DEFAULT_LABELS.has(String(label).trim());
}

/** Namnet på en specialsida: hennes eget, annars sidtypens på hennes språk. */
export function specialPageLabel(page, t) {
  if (!page) return '';
  if (!isDefaultPageLabel(page.label)) return page.label;
  const key = KEY_BY_TYPE[page.type];
  const tr = key ? t(key) : '';
  return (tr && tr !== key ? tr : '') || page.label || '';
}
