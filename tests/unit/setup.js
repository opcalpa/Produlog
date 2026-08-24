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
