import { vi } from 'vitest';

// A Supabase double that actually implements the two things the concurrency
// guard depends on: a conditional UPDATE (`.lte('updated_at', known)`) that
// matches zero rows when the cloud has moved on, and an upsert keyed on
// (team_id, store_key). Asserting against a `vi.fn()` that returns a canned
// `{ rows: [] }` would only prove we call the right method names — it would not
// prove the guard refuses to clobber, which is the whole point.

const rowKey = (table, row) =>
  table === 'demo_data' ? row.store_key : `${row.team_id}::${row.store_key}`;

class Query {
  constructor(db, table, op, payload) {
    this.db = db;
    this.table = table;
    this.op = op;
    this.payload = payload;
    this.filters = [];
    this.single = false;
  }

  eq(col, val) { this.filters.push(['eq', col, val]); return this; }
  lte(col, val) { this.filters.push(['lte', col, val]); return this; }
  select() { return this; }
  maybeSingle() { this.single = true; return Promise.resolve(this.run()); }
  // Thenable so a chain can be awaited at whatever point the caller stops.
  then(onOk, onErr) { return Promise.resolve(this.run()).then(onOk, onErr); }

  matches(row) {
    return this.filters.every(([kind, col, val]) =>
      kind === 'eq' ? row[col] === val : row[col] <= val);
  }

  run() {
    const err = this.db.takeError();
    if (err) return { data: null, error: err };
    this.db.calls.push({ table: this.table, op: this.op });

    const store = this.db.tables[this.table];
    if (this.op === 'select') {
      const hits = [...store.values()].filter((r) => this.matches(r));
      return { data: this.single ? (hits[0] ?? null) : hits, error: null };
    }
    if (this.op === 'update') {
      const hits = [...store.values()].filter((r) => this.matches(r));
      for (const r of hits) Object.assign(r, this.payload);
      return { data: hits.map((r) => ({ ...r })), error: null };
    }
    // upsert
    const key = rowKey(this.table, this.payload);
    const existing = store.get(key);
    if (existing) Object.assign(existing, this.payload);
    else store.set(key, { ...this.payload });
    return { data: null, error: null };
  }
}

export function createFakeSupabase() {
  const db = {
    tables: { user_data: new Map(), demo_data: new Map() },
    calls: [],
    errorQueue: [],
    takeError() { return this.errorQueue.length ? this.errorQueue.shift() : null; },
  };

  const client = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: db.user ?? null } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
    },
    from(table) {
      return {
        select: () => new Query(db, table, 'select'),
        update: (patch) => new Query(db, table, 'update', patch),
        upsert: (row) => new Query(db, table, 'upsert', row),
      };
    },
  };

  return {
    client,
    db,
    // Test helpers
    signIn(user) { db.user = user; },
    signOut() { db.user = null; },
    reset() {
      db.tables.user_data.clear();
      db.tables.demo_data.clear();
      db.calls.length = 0;
      db.errorQueue.length = 0;
      db.user = null;
    },
    /** Make the next N database operations fail, like a flaky connection. */
    failNext(n = 1, message = 'network') {
      for (let i = 0; i < n; i++) db.errorQueue.push({ message });
    },
    seed(table, row) { db.tables[table].set(rowKey(table, row), { ...row }); },
    read(table, key) {
      const k = table === 'demo_data' ? key : `${key.team_id}::${key.store_key}`;
      const row = db.tables[table].get(k);
      return row ? { ...row } : null;
    },
    writes(table) { return db.calls.filter((c) => c.table === table && c.op !== 'select'); },
  };
}
