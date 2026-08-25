// Minimal browser shims for the node test environment.
//
// jsdom would give us these, but it is a heavy dependency for two globals, and
// the modules under test only need a synchronous key/value store. `window` is
// left UNDEFINED on purpose: cloudStorage registers its beforeunload exit-beacon
// behind `typeof window !== 'undefined'`, and a listener that fires during a
// test run would write to a mocked Supabase at unpredictable times.

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
  clear() { this.map.clear(); }
  key(i) { return [...this.map.keys()][i] ?? null; }
  get length() { return this.map.size; }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();

// 🔑 SÄNK NER DEN LOKALA KÖRNINGEN TILL CI:s NODE.
//
// CI kör Node 20 (.nvmrc). En utvecklarmaskin kan köra vad som helst — min kör
// 24. Globaler som tillkommit efter 20 finns då lokalt men saknas i CI, så kod
// som lutar sig mot dem blir GRÖN här och RÖD där. Det hände 2026-08-25: ett
// test importerade en komponent som drar in i18n, i18n läser `navigator`, och
// bygget föll med `ReferenceError: navigator is not defined` — efter push, som
// ett mejl till Calles telefon.
//
// `.nvmrc` och engines-fältet DEKLARERAR versionen men tvingar ingen. Det här
// gör deklarationen kännbar: saknas globalen i CI ska den saknas här också.
// Listan innehåller bara globaler som tillkom EFTER Node 20 — växer CI:s
// version, krymper listan.
for (const g of ['navigator']) {
  if (g in globalThis) delete globalThis[g];
}
