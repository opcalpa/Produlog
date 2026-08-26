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
export const BRAND_FIELDS = ['paper', 'text', 'heading', 'accent', 'headingFont', 'bodyFont', 'logo'];

export const SOURCE_KINDS = ['url', 'folder', 'drive', 'dropbox', 'csv', 'pdf', 'image', 'user'];

// Markören för ett fält användaren själv satt. Ingen post i sources[] behövs —
// hon ÄR inte en importkälla, och en egen rättning har inget att falla tillbaka
// på annat än nästa import.
export const USER = 'user';

export function makeSource({ kind, ref = '', gave = [], at = 0, id }) {
  return {
    id: id || `src_${at || 0}_${Math.abs(hash(`${kind}:${ref}:${gave.join(',')}`))}`,
    kind: SOURCE_KINDS.includes(kind) ? kind : 'url',
    ref: String(ref || ''),
    at: at || 0,
    gave: (gave || []).filter((f) => BRAND_FIELDS.includes(f)),
  };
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
