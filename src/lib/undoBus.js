// EN ångra-historik för katalogen.
//
// 🔑 DET FANNS TVÅ, OCH DE VISSTE INTE OM VARANDRA (mätt 2026-08-27 efter
// Coworks fynd "ingen ångra för fältordning eller dolda fält"):
//
//   • `useUndoRedo` (src/hooks/useUndoRedo.js), monterad i CatalogPage, bevakar
//     { specialPages, pageOrder, documentStyles, overrides }. Det är DEN som
//     verktygsradens Ångra-knapp läser `canUndo` ur.
//   • `useCatalogPageStore._undoStack`, med egna `snapshot/undo/redo`, bevakar
//     { specialPages, pageOrder, _nextId, overrides } — alltså UTAN
//     documentStyles, där all typografi, layout och fältordning bor.
//
// Konsekvensen var värre än en dubblett. Store-versionens `snapshot()` anropas
// från ett tjugotal ställen (fria objekt, omslagets transform, sidredigeraren,
// Kaisas förslag) medan dess `undo()` bara nåddes av sidredigerarens EGEN
// Cmd+Z-lyssnare. Verktygsradens knapp och tangentbordet läste alltså två olika
// historiker: knappen stod kvar `disabled` medan tangenten poppade en stack som
// saknade det man just ändrat. Det syntes som "Cmd+Z gör ingenting".
//
// Bussen löser det utan att röra ett enda av de tjugo anropsställena: storen
// behåller sitt `snapshot/undo/redo`-API, men de delegerar hit, och hooken
// registrerar sig som den enda riktiga implementationen. Ett API, en historik,
// ett svar på frågan "går det här att ångra?".
//
// Modulnivå, inte context: storen är inte en React-komponent och kan inte läsa
// en provider. Registreringen är därför en enkel referens som hooken sätter när
// den monterar och nollar när den lämnar — utanför katalogen finns ingen
// historik, och då är varje anrop en tyst no-op (PDF-renderaren och testerna
// kör i just det läget).

let impl = null;

/** Hooken tar över som historik. Returnerar en avregistrerare för cleanup. */
export function registerUndoImpl(next) {
  impl = next;
  return () => { if (impl === next) impl = null; };
}

function call(name) {
  try {
    impl?.[name]?.();
  } catch {
    // En ångra-bokföring får aldrig fälla handlingen den bokför.
  }
}

let lastKey = null;
let lastAt = 0;
export const takeUndoSnapshot = () => { lastKey = null; call('snapshot'); };

/**
 * Ett ångra-steg för en följd av ändringar på samma sak (kort undo-covers-text-and-brand):
 * tangenttryck i ett textfält, eller en färgväljare som dras. Samma nyckel inom `ms` sedan
 * förra ändringen tar ingen ny ögonblicksbild, så ett tryck på Ångra tar tillbaka hela följden.
 */
export function takeCoalescedUndoSnapshot(key, ms = 1500) {
  const now = Date.now();
  if (key && key === lastKey && now - lastAt < ms) { lastAt = now; return; }
  lastKey = key; lastAt = now;
  call('snapshot');
}
export const performUndo = () => call('undo');
export const performRedo = () => call('redo');
