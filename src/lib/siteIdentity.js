// Kort brand-fetch-preview-and-template-fonts, del B (Fable-dom 2026-11-13).
// "Hämta från sajten" i profillådan: LÄS först och visa fyndet, SKRIV bara det
// hon kryssat i. Butiksimportens väg (adoptSiteIdentity i afterImport.js) läser
// och skriver i ett svep och ändras inte.
//
// Rent där det går: `buildCandidates` och `pickDefaults` tar svaren och profilen
// som argument och är enhetstestade; `readSiteIdentity` gör nätanropen och
// `applySiteIdentity` skriver via profilens publika actions (skyddsräcke 1).
import useProfileStore from '../store/useProfileStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import { makeSource, brandFieldOfProfileKey } from './brandSources';

const SOCIALS = ['instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest'];
const ADDRESS_KEYS = ['companyAddress', 'postalCode', 'city', 'country'];
const COVER_CONTACT = ['websiteUrl', 'email', ...SOCIALS];

/** The groups a site can give, in the order the list shows them. */
export const GROUPS = ['brandLogo', 'brandColors', 'headingFont', 'bodyFont', 'email', 'phone', 'address', 'websiteUrl', ...SOCIALS, 'brandStory', 'tagline', 'brandImage'];

const norm = (v) => (Array.isArray(v) ? JSON.stringify(v.map((c) => String(c?.hex || c).toLowerCase())) : String(v ?? '').trim().toLowerCase());
const isEmpty = (v) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim());
const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');

// The default palette nobody chose (useProfileStore's placeholder) counts as empty.
const PLACEHOLDER = ['#1a1a2e', '#c9a96e', '#e94560'];
function paletteIsEmpty(colors) {
  if (!Array.isArray(colors) || !colors.length) return true;
  const hexes = colors.map((c) => String(c?.hex || '').toLowerCase());
  return hexes.length === PLACEHOLDER.length && hexes.every((h, i) => h === PLACEHOLDER[i]);
}

/**
 * The site's answers → one candidate per group: { key, value, current, state }.
 * state: 'new' (field empty) · 'replace' (field has another value) · 'same' (dropped).
 * `missing` lists the groups the site did not give.
 */
export function buildCandidates({ design, story, resolveFont = (f) => f } = {}, profile = {}) {
  const found = {};
  if (design) {
    if (design.logo) found.brandLogo = design.logo;
    const palette = [['Background', design.bgColor], ['Text', design.textColor], ['Accent', design.accentColor]]
      .map(([name, v]) => ({ name, hex: hex(v) })).filter((c) => c.hex);
    if (palette.length) found.brandColors = palette;
    const h = resolveFont(design.headingFont);
    const b = resolveFont(design.bodyFont);
    if (h) found.headingFont = h;
    if (b) found.bodyFont = b;
  }
  if (story) {
    if (story.email) found.email = String(story.email).trim();
    if (story.phone) found.phone = String(story.phone).trim();
    if (story.website) found.websiteUrl = String(story.website).trim();
    for (const k of SOCIALS) if (story.social?.[k]) found[k] = String(story.social[k]).trim();
    const a = story.address;
    if (a && typeof a === 'object' && (a.street || a.city)) {
      found.address = { companyAddress: a.street || '', postalCode: a.postalCode || '', city: a.city || '', country: a.country || '' };
    }
    const text = String(story.story?.text || '').trim();
    if (text.length >= 120) found.brandStory = text;
    const heading = String(story.story?.heading || '').trim();
    if (heading && heading.length <= 48) found.tagline = heading;
    if (Array.isArray(story.images) && story.images[0]) found.brandImage = story.images[0];
  }

  const candidates = [];
  for (const key of GROUPS) {
    if (!(key in found)) continue;
    const value = found[key];
    let current;
    let empty;
    if (key === 'address') {
      current = Object.fromEntries(ADDRESS_KEYS.map((k) => [k, profile[k] || '']));
      empty = ADDRESS_KEYS.every((k) => isEmpty(profile[k]));
      if (ADDRESS_KEYS.every((k) => norm(profile[k]) === norm(value[k]))) continue;
    } else if (key === 'brandColors') {
      current = profile.brandColors || [];
      empty = paletteIsEmpty(current);
      if (!empty && norm(current) === norm(value)) continue;
    } else {
      current = profile[key] ?? '';
      empty = isEmpty(current);
      if (!empty && norm(current) === norm(value)) continue;
    }
    candidates.push({ key, value, current: empty ? null : current, state: empty ? 'new' : 'replace' });
  }
  const missing = GROUPS.filter((k) => !(k in found) && !['tagline', 'brandImage', 'twitter', 'youtube', 'pinterest'].includes(k));
  return { candidates, missing };
}

/** Ticked by default: only what fills an empty field. */
export function pickDefaults(candidates = []) {
  return new Set(candidates.filter((c) => c.state === 'new').map((c) => c.key));
}

/** Read the site. Writes nothing. */
export async function readSiteIdentity(url) {
  const clean = String(url || '').trim();
  if (!clean) return { error: 'no-url' };
  const target = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  const [{ captureSiteDesign, resolveDesignFont }, { fetchSiteStory }] = await Promise.all([
    import('./brandIngest'), import('./afterImport'),
  ]);
  const readDesign = async () => {
    try {
      let d = await captureSiteDesign(target, { skipVlm: true });
      if (!d?.spec && d?.busy) { await new Promise((r) => setTimeout(r, 5000)); d = await captureSiteDesign(target, { skipVlm: true }); }
      return d?.spec || null;
    } catch { return null; }
  };
  const [design, story] = await Promise.all([readDesign(), fetchSiteStory(target).catch(() => null)]);
  if (!design && !story) return { error: 'unreadable', target };
  const { candidates, missing } = buildCandidates({ design, story, resolveFont: resolveDesignFont }, useProfileStore.getState());
  return { target, candidates, missing };
}

/**
 * Write the chosen candidates. A ticked "replace" is her choice, so it writes even
 * over a field she set by hand; the field then belongs to this source.
 * @returns {{ changed: string[], before: object, beforeSources: object }} for Ångra.
 */
export function applySiteIdentity({ target, candidates = [] } = {}, chosen = new Set()) {
  const ps = useProfileStore.getState();
  const pick = candidates.filter((c) => chosen.has(c.key));
  const keys = pick.flatMap((c) => (c.key === 'address' ? ADDRESS_KEYS : [c.key]));
  const before = Object.fromEntries(keys.map((k) => [k, JSON.parse(JSON.stringify(ps[k] ?? ''))]));
  const beforeSources = { brandSources: ps.brandSources || [], brandFieldSources: ps.brandFieldSources || {} };
  const values = {};
  const vocab = new Set();
  for (const c of pick) {
    if (c.key === 'brandLogo') ps.setBrandLogo(c.value);
    else if (c.key === 'brandColors') ps.setBrandColors(c.value);
    else if (c.key === 'address') for (const k of ADDRESS_KEYS) ps.setField(k, c.value[k] || '');
    else ps.setField(c.key, c.value);
    if (c.key === 'brandColors') { vocab.add('paper'); vocab.add('text'); vocab.add('accent'); }
    else if (c.key === 'address') vocab.add('address');
    else { const w = brandFieldOfProfileKey(c.key); if (w) vocab.add(w); }
    if (c.key !== 'brandColors') values[c.key === 'address' ? 'city' : c.key] = c.key === 'address' ? c.value.city : String(c.value);
  }
  if (vocab.size) {
    const src = makeSource({ kind: 'url', ref: target || '', at: Date.now(), values });
    useProfileStore.getState().recordBrandSource?.(src, [...vocab]);
  }
  // The covers show what was just filled (same as the store import).
  const cps = useCatalogPageStore.getState();
  for (const pageId of ['page_front', 'page_back']) {
    for (const k of keys.filter((k) => COVER_CONTACT.includes(k))) cps.setCoverField?.(pageId, k, true);
    if (keys.some((k) => ADDRESS_KEYS.includes(k))) cps.setCoverField?.(pageId, 'companyAddress', true);
  }
  // A font chosen here is the brand's; the open catalog follows (part A decides how).
  return { changed: keys, before, beforeSources };
}

/** Put back what applySiteIdentity changed. */
export function undoSiteIdentity({ changed = [], before = {}, beforeSources } = {}) {
  const ps = useProfileStore.getState();
  for (const k of changed) {
    if (k === 'brandColors') ps.setBrandColors(before[k]);
    else if (k === 'brandLogo') ps.setBrandLogo(before[k]);
    else ps.setField(k, before[k]);
  }
  if (beforeSources) ps.restoreSourceBook(beforeSources);
}
