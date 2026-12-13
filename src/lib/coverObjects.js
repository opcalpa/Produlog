// Shared "object library" for special-page covers (Front + Back). ONE
// definition of the typical brand objects — company details, website, and
// social handles — so the sidebar toggles, the store's show-flags, and the
// rendered contact block all read the same source (no duplicate sets). Values
// are read LIVE from the profile at render time, so there is no data
// duplication: a brand edits its address/handles in ONE place (the Profile).
//
// Styling is unified too: the rendered block uses the single `pageContact`
// text-role, so its format is controlled from one place across every cover,
// with an optional per-page override (keyed by the block's eid).

// Compose a cover object's non-destructive transform from its override entry:
// a drag/nudge offset (dx, dy) + an on-canvas rotation (degrees). The template
// layout is the zero state; this only shifts/rotates the object off its anchor.
// Returns a style patch ({ transform }) or null when untouched, so it can be
// spread straight into the element's inline style. Shared by every cover render
// site (front/back/season/brand) + the transform frame overlay.
export function coverTransform(o) {
  if (!o) return null;
  const dx = o.dx || 0;
  const dy = o.dy || 0;
  const rot = o.rotation || 0;
  if (!dx && !dy && !rot) return null;
  const parts = [];
  if (dx || dy) parts.push(`translate(${dx}px, ${dy}px)`);
  if (rot) parts.push(`rotate(${rot}deg)`);
  // Ett flyttat objekt ligger ALLTID ovanpå sidans bilder. Utan det hamnade
  // loggan bakom bildhalvan när hon drog den över mitten på det delade omslaget
  // (bilden kommer senare i DOM:en och vann). Calle 2026-12-03.
  return { transform: parts.join(' '), position: 'relative', zIndex: 2 };
}

// Loggans färg. Mallen väljer ljus eller mörk efter sidans BAKGRUND (`onDark`),
// men en flyttad logga kan ligga på ett foto där mallens val blir oläsligt
// (Studio Argile 2026-12-03: mörk logga på ljust foto). `logoTone` i loggans
// override låter henne välja själv: 'light' | 'dark' | 'original', annars mallens filter.
export function logoToneFilter(o, templateFilter) {
  if (o?.logoTone === 'light') return 'brightness(0) invert(1)';
  if (o?.logoTone === 'dark') return 'brightness(0)';
  // Loggans egna färger, oavsett sidans bakgrund: en magenta logga får vara
  // magenta även på ett mörkt omslag (Cowork-fynd 25 aug).
  if (o?.logoTone === 'original') return 'none';
  return templateFilter;
}

// Logo width resolution shared by every cover: the template default (`def`)
// until the user takes manual control on the canvas — an explicit width box
// (logoW, from an e/w resize) wins; any manual scale (logoScale ≠ 1) uncaps the
// width so a deliberately-large logo isn't strangled by the template %.
export function logoMaxWidth(o, def) {
  if (o?.logoW != null) return o.logoW;
  if (o?.logoScale != null && o.logoScale !== 1) return 'none';
  return def;
}

// Loggans höjd. Mallens värde är ett TAK (maxHeight) tills hon förstorar den
// för hand: då blir det en bestämd höjd. Ett tak kan bara krympa en bild, så
// en liten loggfil (Majas svg, 280×104) tog stopp vid sin egen storlek hur
// långt hon än drog (Calle 2026-12-01).
export function logoHeightStyle(o, base) {
  const scale = o?.logoScale ?? 1;
  if (scale === 1) return { maxHeight: base };
  return { height: base * scale, maxHeight: 'none' };
}

export const COVER_COMPANY_OBJECTS = [
  { source: 'companyName', label: 'Company Name' },
  { source: 'brandName', label: 'Brand Name' },
  { source: 'companyAddress', label: 'Company Address' },
];

export const COVER_SOCIAL_OBJECTS = [
  { source: 'websiteUrl', label: 'Website URL', icon: 'websiteUrl' },
  // E-post bor bland kanalerna, inte bland företagsraderna: den ska stå som en
  // kontaktväg med ikon bredvid webben, precis som i en butiks egen sidfot.
  { source: 'email', label: 'E-mail', icon: 'email' },
  { source: 'instagram', label: 'Instagram', icon: 'instagram' },
  { source: 'facebook', label: 'Facebook', icon: 'facebook' },
  { source: 'twitter', label: 'X (Twitter)', icon: 'twitter' },
  { source: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
  { source: 'youtube', label: 'YouTube', icon: 'youtube' },
  { source: 'tiktok', label: 'TikTok', icon: 'tiktok' },
  { source: 'pinterest', label: 'Pinterest', icon: 'pinterest' },
];

// The flat list of every toggleable field key (company + social).
export const COVER_FIELD_KEYS = [...COVER_COMPANY_OBJECTS, ...COVER_SOCIAL_OBJECTS].map((o) => o.source);

// Fresh show-flags object (all off → cover stays minimal/premium until opted in).
export function defaultCoverFields() {
  return COVER_FIELD_KEYS.reduce((o, k) => { o[k] = false; return o; }, {});
}

// Format the profile's address parts into one line (mirrors formatAddress in
// the sidebar, joined with ' · ' for a single-line cover footer).
export function formatCoverAddress(profile = {}) {
  return [
    profile.companyAddress,
    profile.addressLine2,
    [profile.postalCode, profile.city].filter(Boolean).join(' '),
    profile.country,
  ].filter(Boolean).join(' · ');
}

// Kanalen skrivs som varumärket SÄGER den, inte som webbläsaren stavar den.
// En scrapead om-sida ger fulla URL:er ("https://www.instagram.com/goatlanegolfers"),
// och fem sådana på ett omslag läser som en adresslista, inte som ett varumärke —
// tryckta kataloger skriver handtaget ("@goatlanegolfers") bredvid plattformens
// ikon, och handtaget är oftast detsamma på alla kanaler.
//
// ALDRIG DESTRUKTIVT: det här är ett VISNINGSlager. Profilens fält behåller det
// hela värdet (det är den klickbara/redigerbara sanningen) — bara omslagets text
// kortas. Ett handtag som redan skrivits för hand ("@goatlane") går oförändrat
// igenom.
//
// LinkedIn är undantaget som inte har någon @-form (linkedin.com/company/goatlane
// → "goatlane"), och websiteUrl skrivs som ren domän ("goatlane.com").
const NO_AT_SOURCES = new Set(['websiteUrl', 'linkedin']);

export function socialDisplay(source, value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  // En adress är redan sin egen korta form — handtagstolkningen nedan hade
  // gjort "hello@goatlane.com" till "@hello@goatlane.com".
  if (source === 'email') return raw.replace(/^mailto:/i, '');
  // Bort med protokoll, query/hash och avslutande slash — inget av det säger
  // varumärket högt.
  const s = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').split(/[?#]/)[0].replace(/^www\./i, '');
  if (source === 'websiteUrl') return s.replace(/\/+$/, '');
  const parts = s.split('/').filter(Boolean);
  // Är första biten en värd (instagram.com) är resten stigen, och handtaget är
  // dess sista segment. Saknas stig helt ("https://instagram.com/") finns inget
  // handtag att skriva — bättre tomt än "@instagram.com".
  const isHost = /^[^/@\s]+\.[a-z]{2,}$/i.test(parts[0] || '');
  const handle = (isHost ? (parts.length > 1 ? parts[parts.length - 1] : '') : (parts[0] || '')).replace(/^@+/, '');
  if (!handle) return '';
  return NO_AT_SOURCES.has(source) ? handle : `@${handle}`;
}

// Resolve the enabled objects (flag ON + a live profile value) into the two
// rendered groups. Pure data — the render component maps socials to icons.
//   → { companyLines: string[], socials: { source, value, display }[] }
// `value` är profilens hela värde (sanningen), `display` den korta form omslaget
// sätter (se socialDisplay ovan).
export function coverContactGroups(coverFields = {}, profile = {}) {
  const companyLines = [];
  if (coverFields.companyName && profile.companyName) companyLines.push(profile.companyName);
  if (coverFields.brandName && profile.brandName) companyLines.push(profile.brandName);
  const address = formatCoverAddress(profile);
  if (coverFields.companyAddress && address) companyLines.push(address);

  // Samma @handtag på flera kanaler skrivs EN gång, med kanalernas ikoner före
  // (kort `ingest-versatility-findings-2026-11-06`, bugg 8: "@goatlane" stod fyra
  // gånger i rad för IG, FB, TikTok och Pinterest). Den första kanalen bär raden,
  // de andra följer med i `also`; ingen kanal försvinner, bara texten upprepas inte.
  const socials = [];
  const byHandle = new Map();
  for (const o of COVER_SOCIAL_OBJECTS) {
    if (!coverFields[o.source] || !profile[o.source]) continue;
    const display = socialDisplay(o.source, profile[o.source]);
    const key = display.startsWith('@') ? display.toLowerCase() : '';
    const first = key ? byHandle.get(key) : null;
    if (first) { first.also = [...(first.also || []), o.source]; continue; }
    const entry = { source: o.source, value: profile[o.source], display };
    if (key) byHandle.set(key, entry);
    socials.push(entry);
  }

  return { companyLines, socials };
}

// ── Kontaktuppgifterna i en delningslänk ─────────────────────────────────────
//
// Profilfälten som omslagens kontaktblock läser. `formatCoverAddress` bygger
// adressraden av fem fält, så flaggan `companyAddress` gäller alla fem.
const ADDRESS_PROFILE_FIELDS = ['companyAddress', 'addressLine2', 'postalCode', 'city', 'country'];
export const CONTACT_PROFILE_FIELDS = [
  ...COVER_SOCIAL_OBJECTS.map((o) => o.source),
  ...ADDRESS_PROFILE_FIELDS,
];

/**
 * Kontaktfälten en delad katalog får bära: varje nyckel ALLTID med, värdet
 * bara när något omslag faktiskt visar det.
 *
 * 🔑 Mätt 2026-09-11: delningslänkens profil bar namn, story och kollektion,
 * men inte ett enda kontaktfält. `ShareViewer` slår ihop snapshotens profil
 * med mottagarens EGEN lokala profil, så (1) en mottagare utan Produlog såg
 * ett omslag utan kontaktblock, och (2) en mottagare MED en profil såg sin
 * egen webbadress på någon annans katalog. Ägaren märkte inget: hennes egen
 * lokala profil fyllde luckan.
 *
 * Tomma strängar för dolda fält är avsikten, inte slarv: de skriver över
 * mottagarens lokala värden, och det som inte syns i katalogen lämnar aldrig
 * avsändarens dator.
 *
 * @param {object} specialPages  katalogens specialsidor (front/back bär coverFields)
 * @param {object} profile       profilens state
 * @returns {object} { websiteUrl, email, instagram, …, companyAddress, city, … }
 */
export function sharedContactProfile(specialPages = {}, profile = {}) {
  const shown = new Set();
  for (const id of ['page_front', 'page_back']) {
    const page = specialPages?.[id];
    if (!page?.enabled) continue;
    for (const [key, on] of Object.entries(page.coverFields || {})) if (on) shown.add(key);
  }
  const out = {};
  for (const key of CONTACT_PROFILE_FIELDS) {
    const visible = ADDRESS_PROFILE_FIELDS.includes(key) ? shown.has('companyAddress') : shown.has(key);
    out[key] = visible ? String(profile?.[key] ?? '') : '';
  }
  return out;
}

/**
 * Taket för omslagstitelns storlek i en smal kolumn (Aesop Clean, `split-left`).
 *
 * Mätt 2026-12-11 (tre butiksimporter): titeln bröts mitt i ord, "FURNITUR/E",
 * "SANDQVI/ST", eftersom textkolumnen är 44 % av sidan och titelns storlek är
 * densamma som på ett helt omslag. Taket gör det längsta ordet en rad: storleken
 * krymps bara när ordet annars inte ryms, aldrig förstoras.
 *
 * @param {string} title        titeln som visas
 * @param {number} columnPx     textens bredd i kolumnen, px
 * @returns {number|null}       största storlek i px, eller null när inget tak behövs
 */
export function longestWordFontCap(title = '', columnPx = 290) {
  const longest = String(title || '').split(/\s+/).reduce((m, w) => Math.max(m, w.length), 0);
  if (!longest) return null;
  // Versaler med omslagens spärrning är upp till 0,8 em breda (mätt: Jost, Aesop).
  return Math.floor(columnPx / (longest * 0.8));
}
