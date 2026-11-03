// Har en valfri specialsida något att visa? EN regel, två anropare.
//
// 1. Gallringen vid genereringen (`pruneEmptySpecialPages` i onboardingen)
//    släcker sidan i SIDOR.
// 2. Exporten (DocumentPreview i bareMode: PDF, delningslänk, presentation)
//    hoppar över sidan även när den står tänd.
//
// 🔑 Varför båda (Calle 2026-11-03, vanbruun-PDF:en): sida 3 var en helgrå
// Collection-sida med bara en linje. Gallringen kan bara släcka det som är
// tomt VID genereringen; en sida som tänds senare eller stod på sedan förra
// butiken slank igenom. I redigeraren ska sidan synas med sin uppmaning att
// fyllas i, i ett utskick aldrig.
//
// Bara de två sidtyper vars renderare har ett tomläge (SeasonContent,
// BrandIntroContent). Övriga bär alltid något: innehållsförteckningen
// genereras ur kategorierna, baksidan ur kontaktuppgifterna.
export function specialPageHasContent(page, profile = {}) {
  if (page?.type === 'season') return !!(profile.seasonTitle || profile.seasonSubtitle || profile.seasonImage);
  if (page?.type === 'brand') return !!(profile.brandStory || profile.brandImage || profile.brandName);
  return true;
}
