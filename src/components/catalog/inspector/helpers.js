/* Pure, non-JSX helpers + shared role vocabulary for the Inspector modules.
   Extracted verbatim from EditorInspector.jsx — no behaviour change. */

// Pulls the category {type, name} out of a `cat-<type>::<name>` element id.
// Returns null for non-category ids.
export function categoryFromElementId(id) {
  const m = /^cat-(cat|sub)::(.+)$/.exec(id || '');
  return m ? { type: m[1], name: m[2] } : null;
}

export const ROLE_LABEL = {
  productName: 'Product name',
  productPrice: 'Price',
  productMeta: 'Other info',
  productDesc: 'Description',
  productEyebrow: 'Eyebrow',
  productRule: 'Divider',
  tableColumnHeader: 'Column header',
  sectionTitle: 'Section title',
  productImage: 'Product image',
  productCard: 'Product card',
  accessoryBlock: 'Accessories',
  colorVariants: 'Colours',
  seasonTitle: 'Collection title',
  seasonSubtitle: 'Collection subtitle',
  seasonDescription: 'Collection description',
  // Universal special-page text roles (shared across Front/Collection/Brand/
  // Back/TOC). One Description styles every page's body copy at once.
  pageEyebrow: 'Eyebrow',
  pageTitle: 'Title',
  pageDescription: 'Description',
  pageContact: 'Contact',
  pageLogo: 'Logo',
  coverDivider: 'Divider',
  // Free user-added objects (overlay on top of the template).
  freeText: 'Text',
  freeShape: 'Shape',
  freeImage: 'Image',
  // Cover background — clicking the empty area of the Front / Back page selects
  // the cover itself, opening its whole-composition controls (CoverBody).
  cover: 'Cover',
  // Page chrome — document-wide singletons, selectable by clicking the page,
  // its header / footer / page number directly on the canvas.
  page: 'Page',
  pageHeader: 'Page header',
  pageFooter: 'Page footer',
  pageNumber: 'Page number',
};

// role → i18n key, so every downstream label (inspector header, scope toggle,
// empty-state) localizes. ROLE_LABEL stays as the English fallback.
export const ROLE_KEY = {
  productName: 'roleProductName',
  productPrice: 'rolePrice',
  productMeta: 'roleMeta',
  productDesc: 'roleDescription',
  productEyebrow: 'roleEyebrow',
  productRule: 'roleDivider',
  tableColumnHeader: 'roleColumnHeader',
  sectionTitle: 'roleSectionTitle',
  productImage: 'roleProductImage',
  productCard: 'roleProductCard',
  accessoryBlock: 'roleAccessories',
  colorVariants: 'roleColorVariants',
  seasonTitle: 'roleCollectionTitle',
  seasonSubtitle: 'roleCollectionSubtitle',
  seasonDescription: 'roleCollectionDescription',
  pageEyebrow: 'roleEyebrow',
  pageTitle: 'roleTitle',
  pageDescription: 'roleDescription',
  pageContact: 'roleContact',
  pageLogo: 'roleLogo',
  coverDivider: 'roleDivider',
  freeText: 'roleText',
  freeShape: 'roleShape',
  freeImage: 'roleImage',
  cover: 'roleCover',
  page: 'rolePage',
  pageHeader: 'rolePageHeader',
  pageFooter: 'rolePageFooter',
  pageNumber: 'rolePageNumber',
};

// roleLabel(t, role) — pass the t() from useT(). Falls back to the English
// ROLE_LABEL map when no t is given (keeps non-React callers working).
//
// 🔑 SISTA FALLBACKEN FÅR INTE VARA RÅ. Den returnerade tidigare `role` rakt
// av, så en roll som saknas i kartorna ovan lade "productName" i UI:t —
// exakt det Cowork fångade ("PRODUCTNAME", "COLORVARIANTS"). En ny roll ska
// se oputsad ut, aldrig maskinskriven: `humanizeRole` gör "productName" till
// "Product name" tills någon lägger in den riktiga etiketten.
export function roleLabel(t, role) {
  const key = ROLE_KEY[role];
  if (key && typeof t === 'function') return t(key);
  return ROLE_LABEL[role] || humanizeRole(role);
}

/** camelCase-roll → läsbar etikett. "productName" → "Product name". */
export function humanizeRole(role) {
  const s = String(role || '').trim();
  if (!s) return 'Element';
  const words = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Free user-added overlay objects — per-element, no global/just-this scope.
export const FREE_ROLES = ['freeText', 'freeShape', 'freeImage'];

// Which page a given element id lives on, for the inspector locator line.
// Returns an i18n key (localized by the caller via t()); null for ids that
// aren't on a composed special page (e.g. products).
export function pageLocator(id) {
  if (!id) return null;
  if (id.startsWith('front-') || id.startsWith('page_front')) return 'locFrontPage';
  if (id.startsWith('back-') || id.startsWith('page_back')) return 'locBackPage';
  if (id.startsWith('brand-') || id.startsWith('page_brand')) return 'locBrandPage';
  if (id.startsWith('season-') || id.startsWith('page_season')) return 'locCollectionPage';
  if (id.startsWith('toc') || id.startsWith('page_toc')) return 'locContents';
  return null;
}

// Row ids whose any category column equals `value` — the products of a section.
export function categoryRowIds(rows, headers, value) {
  const catCols = (headers || [])
    .map((h, i) => (h && (h.type === 'category' || /category|kategori/i.test(h.name || ''))) ? i : -1)
    .filter((i) => i >= 0);
  const ids = [];
  for (const r of rows || []) {
    if (!r || r._groupHeader) continue;
    if (catCols.some((ci) => String(r.cells?.[ci] ?? '').trim() === value)) ids.push(r.id);
  }
  return ids;
}

export function cardIdOf(elId) {
  return (elId || '').split('::')[0] + '::card';
}

// Locate a free element (and its owning page) by id across all special pages.
export function findFreeElement(specialPages, id) {
  for (const pid of Object.keys(specialPages || {})) {
    const el = (specialPages[pid].elements || []).find((e) => e.id === id);
    if (el) return { pageId: pid, el };
  }
  return null;
}

export function rowIdFromElementId(id) {
  const m = /^row-(.+?)::/.exec(id || '');
  return m ? m[1] : null;
}

export function pickFirst(s, keys) {
  for (const k of keys) {
    const v = s[k];
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return undefined;
}


// ── LAGERSTEGEN (kort `inspector-layer-ladder`, Fable-dom 2026-11-05) ──────────
//
// Trappan är tre steg och likadan överallt: produktsidorna › kort › bild/namn/
// pris, en specialsida › dess objekt. Den härleds ur SAMMA DOM som klicket
// använder (`closest('[data-element-id]')`), så den stämmer alltid med mallen —
// ingen ny datamodell. Produktsidorna är en pseudo-markering (`page::page`)
// utan eget element: varje objekt inne i en [data-page] som inte är en
// specialsida har den som rot.
export const PRODUCT_PAGES = { id: 'page::page', role: 'page' };

export function canvasRoot(doc) {
  return doc.querySelector('.pl-design-canvas') || doc;
}

function cssEsc(v) {
  try { return CSS.escape(v); } catch { return String(v).replace(/["\\]/g, '\\$&'); }
}

export function nodeOf(id, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !id) return null;
  return canvasRoot(doc).querySelector(`[data-element-id="${cssEsc(id)}"]`);
}

function asItem(el) {
  return { id: el.getAttribute('data-element-id'), role: el.getAttribute('data-role') || '' };
}

function onProductPage(el) {
  const pageEl = el.closest('[data-page]');
  return !!pageEl && !el.closest('[data-special-page-id]') && !pageEl.hasAttribute('data-special-page-id');
}

/** Föräldrarna, ytterst först: [{id, role}, …] (utan objektet självt). */
export function ancestryOf(id, doc = typeof document !== 'undefined' ? document : null) {
  if (!id || id === PRODUCT_PAGES.id) return [];
  const node = nodeOf(id, doc);
  if (!node) return [];
  const chain = [];
  let cur = node.parentElement && node.parentElement.closest('[data-element-id]');
  while (cur) {
    chain.unshift(asItem(cur));
    cur = cur.parentElement && cur.parentElement.closest('[data-element-id]');
  }
  // Produktsidornas rot bär ibland ett eget element (`page::page`); finns det
  // redan i kedjan läggs det inte till en gång till.
  if (onProductPage(node) && !chain.some((c) => c.id === PRODUCT_PAGES.id)) chain.unshift(PRODUCT_PAGES);
  return chain;
}

function directChildren(scope, rootEl) {
  return [...scope.querySelectorAll('[data-element-id]')].filter((el) => {
    const up = el.parentElement && el.parentElement.closest('[data-element-id]');
    if (rootEl) return up === rootEl;
    // Produktsidan: närmaste objekt-förälder är sidan själv (som kan bära
    // `page::page`) eller något utanför den.
    return !up || up === scope || !scope.contains(up) || up.getAttribute('data-element-id') === PRODUCT_PAGES.id;
  });
}

/** Barnen, en per roll (första förekomsten), i DOM-ordning. */
export function childrenOf(id, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !id) return [];
  let kids = [];
  if (id === PRODUCT_PAGES.id) {
    const pages = [...canvasRoot(doc).querySelectorAll('[data-page]')].filter((p) => !p.hasAttribute('data-special-page-id') && !p.closest('[data-special-page-id]'));
    pages.forEach((p) => { kids = kids.concat(directChildren(p, null)); });
  } else {
    const node = nodeOf(id, doc);
    if (!node) return [];
    kids = directChildren(node, node);
  }
  const seen = new Set();
  const out = [];
  kids.forEach((el) => {
    const it = asItem(el);
    if (!it.role || seen.has(it.role)) return;
    seen.add(it.role);
    out.push(it);
  });
  return out;
}

/** Trappan för tomt läge: bara sidorna (omslagen + produktsidorna), härledd
 *  ur DOM:en. Barnen nås via "Inuti:" när en sida är vald (kort
 *  `insp-root-as-start`, Calle 2026-11-06: allt utfällt = ~30 rader, en vägg). */
export function ladderOf(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return [];
  const out = [...canvasRoot(doc).querySelectorAll('[data-role="cover"][data-element-id]')].map(asItem);
  if (childrenOf(PRODUCT_PAGES.id, doc).length) out.push(PRODUCT_PAGES);
  return out;
}

/** Ett steg ut: föräldern, eller produktsidorna, eller null (= avmarkera). */
export function parentOf(id, doc = typeof document !== 'undefined' ? document : null) {
  const chain = ancestryOf(id, doc);
  return chain.length ? chain[chain.length - 1] : null;
}

/**
 * Vilka omslag ett kontaktfält skrivs på (kort `story-cut-midword-and-contact-all`).
 * Räckvidden "Alla" = båda omslagen som finns; "Bara den här" = det markerade.
 */
export function contactFieldTargets(scope, pageId, specialPages = {}) {
  if (scope === 'override') return [pageId];
  const all = ['page_front', 'page_back'].filter((id) => specialPages?.[id]);
  return all.length ? all : [pageId];
}
