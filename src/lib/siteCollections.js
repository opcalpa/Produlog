// siteCollections.js — vilken av butikens kollektioner som öppnar Collection-sidan.
//
// Kort `collection-page-from-shop-collection` (Calle 2026-09-11). Servern
// (functions/api/site-story.js → `shopCollections`) lämnar råa kandidater med
// handlarens egna titlar och beskrivningar, och hur ofta startsidan länkar dem.
// Här avgörs vilken som är värd en helsida — deterministiskt, 0 credits, och
// aldrig med en text vi hittat på.
//
// MÄTT på goatlane.com: 50 kollektioner, sorterade alfabetiskt (ingen
// kurateringsordning), ungefär hälften interna (`Siblings *`, 2–3 produkter,
// ingen beskrivning). Startsidan länkar The Contour Collection 11 gånger — det
// är butikens egen rangordning, och den enda signal som säger "det här lyfter
// jag fram" utan att vi gissar.
//
// Ingen kvalificerad kollektion → null, och sidan förblir släckt som förut.
// Tomt är ett giltigt svar; en påhittad kollektion är det inte.

// Kollektioner som beskriver HELA butiken eller en kampanj, inte en kollektion.
// En "Bestsellers"-sida med 132 produkter är en lista, inte ett kapitel.
const GENERIC_HANDLE_RE = /^(frontpage|home|search|check-?out|shop|shop-all|all|all-[a-z0-9-]+|[a-z0-9-]+-all|new|new-in|new-arrivals?|newest|latest(-[a-z0-9-]+)?|best-?sellers?(-[a-z0-9-]+)?|bestseller-[a-z0-9-]+|featured(-[a-z0-9-]+)?|sale|[a-z0-9-]*-sale(-[a-z0-9-]+)?|sale-[a-z0-9-]+|outlet|clearance|black-?(week|friday)(-[a-z0-9-]+)?|cyber-?monday|gift-?cards?|giftcards?)$/i;

const MIN_DESCRIPTION = 60;
const MIN_PRODUCTS = 3;
const MAX_PRODUCTS = 60;

/** De två första meningarna — en Collection-sida bär en ingress, inte en katalogtext. */
export function leadSentences(text, max = 2) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sentences = clean.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [clean];
  return sentences.slice(0, max).map((x) => x.trim()).join(' ');
}

/**
 * @param {object[]} collections  `shopCollections` ur site-story
 * @returns {{handle:string,title:string,description:string,image:string}|null}
 */
export function pickShopCollection(collections = [], { prefer = '' } = {}) {
  // 🔑 DEN IMPORTERADE KOLLEKTIONEN VINNER (kort `ingest-collection-url-scope`).
  // Klistrade hon in `/collections/eau-de-parfums` är produkterna den
  // kollektionen; en Collection-sida om julkampanjen vore en annan katalog.
  // Bara titeln krävs: urvalet är hennes, inte vår gissning, så navräkning och
  // beskrivningslängd är inte bevisen som behövs här.
  if (prefer) {
    const own = (Array.isArray(collections) ? collections : [])
      .find((c) => c && String(c.handle || '').toLowerCase() === String(prefer).toLowerCase() && String(c.title || '').trim());
    if (own) {
      return {
        handle: own.handle,
        title: String(own.title).trim(),
        description: leadSentences(own.description),
        image: String(own.image || ''),
      };
    }
  }
  const candidates = (Array.isArray(collections) ? collections : [])
    .filter((c) => c && typeof c.handle === 'string' && String(c.title || '').trim())
    .filter((c) => !GENERIC_HANDLE_RE.test(c.handle))
    // Butiken måste lyfta fram den själv. Utan länk på startsidan har vi inget
    // bevis för att den är viktigare än de andra 49.
    .filter((c) => Number(c.navCount) > 0)
    .filter((c) => String(c.description || '').length >= MIN_DESCRIPTION)
    // Okänt antal (äldre Shopify) räknas som godkänt: det är frånvaro av
    // data, inte ett bevis mot kollektionen.
    .filter((c) => c.productsCount == null || (c.productsCount >= MIN_PRODUCTS && c.productsCount <= MAX_PRODUCTS));
  if (!candidates.length) return null;
  candidates.sort((a, b) => (Number(b.navCount) - Number(a.navCount))
    || (String(b.description).length - String(a.description).length));
  const best = candidates[0];
  return {
    handle: best.handle,
    title: String(best.title).trim(),
    description: leadSentences(best.description),
    image: String(best.image || ''),
  };
}
