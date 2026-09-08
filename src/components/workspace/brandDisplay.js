// EN upplösning av ett varumärkes NAMN och LOGGA — delad av varje yta som
// visar dem.
//
// 🔑 BUGGEN SOM GAV FILEN DESS EXISTENS (Calle 2026-09-07, skärmbilder):
// varumärkesmenyn i sidhuvudet sa "GOATLANE" med Majas logga, och MANAGE
// BRANDS sa "Test" med en annan. Samma varumärke, samma sekund, två svar.
// Orsaken var att de läste OLIKA FÄLT ur samma objekt:
//   · BrandSwitcher  → `displayName` (profilens brandName) + live-loggan
//   · ManageBrands   → `team.name` (etiketten som skrevs när utrymmet skapades)
// `useWorkspaceStore.load()` härleder redan `displayName`/`logo` ur varje
// varumärkes profilrad i molnet; den ena ytan använde det bara inte.
//
// Ordningen är densamma överallt, och den har ett skäl per steg:
//   1. LIVE-värdet ur profilstoren, men bara för det AKTIVA varumärket — det är
//      det enda vars profil är laddad, och det ska uppdateras i samma ögonblick
//      hon byter namn eller logga i Profilen.
//   2. `displayName`/`logo` — molnprofilens värden, härledda vid inloggning.
//   3. `name` — etiketten på utrymmet. Sista utvägen, aldrig förstahandsvalet:
//      det är namnet på en MAPP, inte på ett varumärke.
export function brandName(team, { activeId, liveName } = {}) {
  if (!team) return '';
  if (team.id === activeId && liveName) return liveName;
  return team.displayName || team.name || '';
}

export function brandLogo(team, { activeId, liveLogo } = {}) {
  if (!team) return null;
  if (team.id === activeId && liveLogo) return liveLogo;
  return team.logo || null;
}
