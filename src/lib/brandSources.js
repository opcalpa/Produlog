// brandSources.js — källboken över varumärkets identitet (kort `ingest-source-provenance`).
//
// PROBLEMET: varje dörr har varit en engångshändelse. Mapp först, sedan URL →
// URL:en skrev över färgerna mappen gav. En CSV med logga-kolumn kunde radera
// loggan sajten gav. Calle vill kunna kombinera kanaler — EN URL + en mapp +
// Drive + Dropbox — och då måste varumärket veta VARIFRÅN varje fält kom.
//
// MODELLEN (additiv, ingen ny renderare, samma decisions[]-mönster som resten
// av den agent-läsbara arkitekturen):
//   sources[]      { id, kind, ref, at, gave: ['accent','logo',…] }
//   fieldSources   { accent: 'src_2', logo: 'user', … }
//
// ORDNINGEN VEM SOM VINNER, och skälen:
//   1. `user` vinner ALLTID. Har hon rättat accenten i tolkningspanelen är den
//      hennes — nästa import får inte tysta över den. Samma princip som
//      resolveFill i colorSlots.js: explicit slår härlett.
//   2. Senaste källan vinner för de fält den FAKTISKT gav. En mapp utan logga
//      rör inte loggan; det är skillnaden mot dagens "skriv allt".
//   3. Ett tomt eller osäkert värde skriver aldrig över ett satt. En botvägg
//      som ger noll färger ska inte kunna radera en fungerande palett.
//
// Modulen är REN: inga stores, ingen I/O, ingen DOM. Store-inkopplingen ligger
// i useProfileStore och anropas från brandIngest.

// Fältvokabulären är densamma som tolkningspanelens `read` — en läsbar
// vokabulär, inte interna style-nycklar, så både Kaisa och UI:t kan tala om
// den ("loggan kom från din sajt, priserna från arket").
export const BRAND_FIELDS = [
  'paper', 'text', 'heading', 'accent', 'headingFont', 'bodyFont', 'logo',
  // Utökad 2026-09-04 när om-sidan blev en källa (`ingest-brand-story-from-about`).
  // Orden är fortfarande LÄSBARA, inte profilnycklar: `story`, inte
  // `brandStory` — samma skäl som `logo` aldrig hette `brandLogo` här. Kartan
  // mellan de två bor i afterImport.js (STORY_VOCAB), på ett ställe.
  'story', 'tagline', 'storyImage', 'website', 'email', 'address',
  // Collection-sidan ur butikens egen kollektion (`collection-page-from-shop-collection`).
  'collection', 'collectionText', 'collectionImage',
  'instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest',
  // Kort profile-drawer-everywhere-and-polished: telefon + säljkontakt bor i varumärket.
  'phone', 'contacts',
];

export const SOURCE_KINDS = ['url', 'folder', 'drive', 'dropbox', 'csv', 'pdf', 'image', 'user'];

// Markören för ett fält användaren själv satt. Ingen post i sources[] behövs —
// hon ÄR inte en importkälla, och en egen rättning har inget att falla tillbaka
// på annat än nästa import.
export const USER = 'user';

// Markören för ett fält VI seedat (demo-varumärkena). Ingen post i sources[]:
// det är inte en kanal hon valt, det är vår egen utfyllnad.
//
// 🔑 VARFÖR DEN FINNS (kortet `ur-cover-logo-missing-goatlane`, rot mätt
// 2026-09-03). `adoptSiteLogo` vägrade skriva den avlästa loggan för att
// `brandLogo` "redan var satt" — men värdet var `/demo-assets/maja/logo.svg`,
// 26 tecken av vår egen demo-seed, och `fieldSources.logo` var `undefined`:
// användaren hade aldrig valt den. En vakt som ska skydda ETT ANVÄNDARVAL får
// inte fyra på ett värde vi själva lagt dit. Samma klass som sample-starterns
// identitetsläcka, spegelvänd: där skrev vi över hennes data, här vägrade vi
// skriva för att vi trodde att vår egen data var hennes.
export const SEED = 'seed';

// Demo-seedarnas egna tillgångar ligger under den här prefixen och kan aldrig
// vara ett användarvärde (hennes logga är en data-URL eller en uppladdad fil).
const SEED_ASSET_RE = /^\/demo-assets\//;

/**
 * Är det befintliga värdet VÅRT, inte hennes?
 *
 * Två vägar med flit. Markören är den principiella (seedarna sätter den från
 * och med nu), värdemönstret är den som räddar profiler som redan ligger på
 * disk utan markör — utan det hade fixen krävt en datamigrering för exakt de
 * användare som redan sitter fast.
 */
export function isSeedOwned(field, fieldSources = {}, value) {
  if (fieldSources[field] === SEED) return true;
  return SEED_ASSET_RE.test(String(value || '').trim());
}

/**
 * Fältkällorna en demo-seed ska bära in. Ren funktion så BÅDA seed-vägarna
 * (gästens `enterGuestMode` och medlemmens `loadSeedProfile`) märker likadant
 * — annars glider de isär, och det är just isärglidningen som skapade buggen.
 */
export function withSeedSources(profileSeed = {}, existing = {}) {
  const next = { ...existing };
  if (String(profileSeed.brandLogo || '').trim()) next.logo = SEED;
  return next;
}

export function makeSource({ kind, ref = '', gave = [], at = 0, id, values }) {
  return {
    id: id || `src_${at || 0}_${Math.abs(hash(`${kind}:${ref}:${gave.join(',')}`))}`,
    kind: SOURCE_KINDS.includes(kind) ? kind : 'url',
    ref: String(ref || ''),
    at: at || 0,
    gave: (gave || []).filter((f) => BRAND_FIELDS.includes(f)),
    // VAD källan skrev, nycklat på PROFILNYCKEL (brandLogo, brandStory, city…).
    // Det är så vi senare vet att ett värde står ORÖRT sedan importen skrev
    // det — se `staleImportValues`. Utelämnas när anroparen inte vet.
    ...(values && typeof values === 'object' ? { values: { ...values } } : {}),
  };
}

/** En adress → värdnamnet utan www, för att jämföra "samma butik?". */
export function hostKey(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Profilvärden som en ANNAN butiks import skrev och som står orörda sedan dess.
 *
 * 🔑 Calle 2026-11-03: "testade köra om några URL-importer direkt efter varandra
 * och asket.com hade fortfarande morjas.com logo och front page-bild". Varje
 * identitetsfält var gardat med "bara om tomt", så den FÖRSTA butikens logga
 * vann över alla senare — vakten skyddade vårt eget förslag som om det vore
 * hennes val (samma fel som namnet på omslaget samma dag, en nivå djupare).
 *
 * Ett värde räknas bara som vårt om BÅDA gäller: källan är en adress-import
 * från en annan butik än den som just läses in, OCH profilen bär fortfarande
 * exakt det värde den importen skrev. Har hon rört det är det hennes, och
 * det står kvar. Ingen claim behövs i varje redigeringsruta för det.
 *
 * @returns {Array<{ key: string, sourceId: string }>}
 */
export function staleImportValues(state = {}, ref = '') {
  const host = hostKey(ref);
  if (!host) return [];
  const owners = new Set(Object.values(state.brandFieldSources || {}));
  const out = [];
  for (const src of state.brandSources || []) {
    if (src?.kind !== 'url' || !src.values || !owners.has(src.id)) continue;
    if (hostKey(src.ref) === host) continue;
    for (const [key, val] of Object.entries(src.values)) {
      if (val && String(state[key] ?? '') === String(val)) out.push({ key, sourceId: src.id });
    }
  }
  return out;
}

// Liten deterministisk hash — id:t ska vara stabilt för samma källa i samma
// ögonblick, och Math.random() skulle göra två identiska importer olika.
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) { h = ((h << 5) - h + str.charCodeAt(i)) | 0; }
  return h;
}

// Får en inkommande källa skriva `field`? Regel 1 och 3 bor här; regel 2 följer
// av att anroparen bara skickar de fält den faktiskt fick ut ett värde för.
export function canWrite(field, fieldSources = {}, value) {
  if (!BRAND_FIELDS.includes(field)) return false;
  if (isEmpty(value)) return false;              // regel 3
  if (fieldSources[field] === USER) return false; // regel 1
  return true;
}

function isEmpty(v) {
  return v == null || (typeof v === 'string' && v.trim() === '');
}

// Filtrera en avläst spec till det den FÅR skriva. Returnerar både den tillåtna
// delen och vad som hölls tillbaka — det andra är inte skräp, det är vad
// panelen ska kunna säga ("din accent behölls, du satte den själv").
export function filterBySources(readValues = {}, fieldSources = {}) {
  const allowed = {};
  const blocked = [];
  for (const field of BRAND_FIELDS) {
    const value = readValues[field];
    if (isEmpty(value)) continue;
    if (canWrite(field, fieldSources, value)) allowed[field] = value;
    else blocked.push(field);
  }
  return { allowed, blocked };
}

// Skriv in en källa i boken och peka de fält den gav på den. Rent state in,
// nytt state ut — anroparen sätter det i storen.
export function applySource(state = {}, source, fields = []) {
  const sources = [...(state.brandSources || [])];
  const fieldSources = { ...(state.brandFieldSources || {}) };
  const gave = fields.filter((f) => BRAND_FIELDS.includes(f));
  if (!gave.length) return { brandSources: sources, brandFieldSources: fieldSources };

  const entry = { ...source, gave };
  const at = sources.findIndex((s) => s.id === entry.id);
  if (at >= 0) sources[at] = entry; else sources.push(entry);
  for (const f of gave) fieldSources[f] = entry.id;
  return { brandSources: sources, brandFieldSources: fieldSources };
}

// Användaren rättade ett fält själv — hennes val låser fältet mot framtida
// importer tills hon släpper det.
export function claimForUser(state = {}, field) {
  if (!BRAND_FIELDS.includes(field)) return { brandFieldSources: state.brandFieldSources || {} };
  return { brandFieldSources: { ...(state.brandFieldSources || {}), [field]: USER } };
}

// Ta bort en källa ur boken. Fälten den ägde blir HERRELÖSA (undefined), inte
// nollställda: värdet står kvar i katalogen, men nästa import får skriva det
// igen. "Ta bort källa" är alltså inte "återställ" — det är att släppa greppet.
export function forgetSource(state = {}, sourceId) {
  const sources = (state.brandSources || []).filter((s) => s.id !== sourceId);
  const fieldSources = { ...(state.brandFieldSources || {}) };
  for (const [field, owner] of Object.entries(fieldSources)) {
    if (owner === sourceId) delete fieldSources[field];
  }
  return { brandSources: sources, brandFieldSources: fieldSources };
}

// Vad kan vi säga om ett fälts ursprung? Returnerar null när ingen vet — och
// det är ett ärligt svar, inte ett fel: fälten fanns före källboken.
export function originOf(field, state = {}) {
  const owner = (state.brandFieldSources || {})[field];
  if (!owner) return null;
  if (owner === USER) return { kind: USER };
  return (state.brandSources || []).find((s) => s.id === owner) || null;
}

// Kort brand-identity-from-store-url (mätt 2026-11-12): every profile is born with these three
// placeholder colours, and the store import only filled an EMPTY palette, so a store's colours
// never reached the brand (Goatlane, Växbo Lin and Maria Nilsdotter all still had them).
export const PLACEHOLDER_PALETTE = Object.freeze(['#1a1a2e', '#c9a96e', '#e94560']);
export function isPlaceholderPalette(colors) {
  if (!Array.isArray(colors) || !colors.length) return true;
  return colors.length === PLACEHOLDER_PALETTE.length
    && colors.every((c, i) => String(c?.hex || '').toLowerCase() === PLACEHOLDER_PALETTE[i]);
}

/** The palette entry a source writes, and the identity field it stands for. */
const PALETTE_FIELD = { background: 'paper', text: 'text', accent: 'accent', heading: 'heading' };
export function fieldOfPaletteName(name) {
  return PALETTE_FIELD[String(name || '').trim().toLowerCase()] || null;
}

/**
 * May a store import write its colours into the palette? Only when nobody chose them: the
 * palette is still the placeholder, or every colour field it would write came from a source
 * (a re-import). A colour the user set herself is hers (claimed) and stops it.
 */
export function storeMayWriteColours(colors, fieldSources = {}) {
  const fields = ['paper', 'text', 'accent'];
  if (fields.some((f) => fieldSources[f] === USER)) return false;
  if (isPlaceholderPalette(colors)) return true;
  return fields.every((f) => fieldSources[f] && fieldSources[f] !== SEED);
}

// Kort profile-drawer-everywhere-and-polished, punkt 2: the profile store's key for a
// field → the source book's readable word. A hand edit on ANY surface (drawer,
// catalog panel, inspector) locks that word, so the next import leaves it.
const PROFILE_KEY_TO_FIELD = {
  brandLogo: 'logo', brandStory: 'story', tagline: 'tagline', brandImage: 'storyImage',
  websiteUrl: 'website', email: 'email', phone: 'phone', contacts: 'contacts',
  companyAddress: 'address', addressLine2: 'address', postalCode: 'address', city: 'address', country: 'address',
  seasonTitle: 'collection', seasonDescription: 'collectionText', seasonImage: 'collectionImage',
  headingFont: 'headingFont', bodyFont: 'bodyFont',
  instagram: 'instagram', facebook: 'facebook', twitter: 'twitter', linkedin: 'linkedin',
  youtube: 'youtube', tiktok: 'tiktok', pinterest: 'pinterest',
};
export function brandFieldOfProfileKey(key) {
  return PROFILE_KEY_TO_FIELD[key] || null;
}
