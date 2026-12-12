import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSupabase } from './fakeSupabase.js';

// The data-loss class. Everything here is a bug that has either happened or is
// one flaky connection away:
//   · a save dropped silently, so the user's last edits never reached the cloud
//   · a second session clobbering a newer snapshot
//   · a red "SAVE FAILED" for a save that actually landed (the single biggest
//     trust-killer users reported — it reads as data loss even when there is none)
//   · the in-flight counter sticking on "saving" forever
//
// The module keeps all of its state at module scope, so every test re-imports
// it fresh via loadModule().

const fake = createFakeSupabase();
vi.mock('../../src/lib/supabase.js', () => ({ supabase: fake.client }));

const TEAM = 'team-1';
const USER = { id: 'user-1', email: 'vanessa@example.com' };
const DEMO = { id: 'demo-user', email: 'demo@getprodulog.com' };

async function loadModule() {
  vi.resetModules();
  return import('../../src/lib/cloudStorage.js');
}

/** Let the 1s debounce fire and any awaited promises inside it settle. */
async function flushDebounce(ms = 1000) {
  await vi.advanceTimersByTimeAsync(ms);
}

beforeEach(() => {
  fake.reset();
  localStorage.clear();
  localStorage.setItem('produlog-active-team-id', TEAM);
  vi.useFakeTimers({ now: new Date('2026-08-25T10:00:00.000Z') });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('saveStore — the write path', () => {
  it('writes the payload to the team-scoped row after the debounce', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1, 2, 3] });
    expect(fake.writes('user_data')).toHaveLength(0);   // still debouncing

    await flushDebounce();

    const row = fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' });
    expect(row.data).toEqual({ rows: [1, 2, 3] });
    expect(row.user_id).toBe(USER.id);
    expect(cs.getSaveStatusSnapshot().state).toBe('saved');
    expect(cs.hasPendingSaves()).toBe(false);
  });

  it('batches rapid edits into a single write', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    await vi.advanceTimersByTimeAsync(300);
    cs.saveStore('produlog-data', { rows: [1, 2] });
    await vi.advanceTimersByTimeAsync(300);
    cs.saveStore('produlog-data', { rows: [1, 2, 3] });
    await flushDebounce();

    expect(fake.writes('user_data')).toHaveLength(1);
    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: [1, 2, 3] });
  });

  // CHARACTERIZATION, not an endorsement. stripWsPrefix is `/^ws-[^-]+-/`, and
  // `[^-]+` cannot span the hyphens in a UUID team id, so only the first UUID
  // segment is stripped and the rest is left glued to the base key. Verified
  // against prod 2026-08-25: nearly every user_data row is keyed
  // "<uuid-tail>-produlog-data" rather than "produlog-data".
  //
  // It is harmless TODAY only because reads and writes mangle identically, and
  // it is pinned here rather than fixed because changing the rule would orphan
  // every existing row — that needs a migration, not a one-line edit. The one
  // caller that would have broken, syncFromCloud, read the CLEAN key and was
  // removed as dead code 2026-12-13. See BACKLOG: cloud-store-key-uuid-mangling.
  it('mangles a UUID workspace prefix — pinned so a "fix" cannot silently orphan prod rows', async () => {
    const uuidTeam = '550e8400-e29b-41d4-a716-446655440000';
    localStorage.setItem('produlog-active-team-id', uuidTeam);
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore(`ws-${uuidTeam}-produlog-data`, { rows: [1] });
    await flushDebounce();

    const mangled = 'e29b-41d4-a716-446655440000-produlog-data';
    expect(fake.read('user_data', { team_id: uuidTeam, store_key: mangled })).not.toBe(null);
    expect(fake.read('user_data', { team_id: uuidTeam, store_key: 'produlog-data' })).toBe(null);
  });

  it('reads back exactly what it wrote — the mangling is at least symmetric', async () => {
    const uuidTeam = '550e8400-e29b-41d4-a716-446655440000';
    localStorage.setItem('produlog-active-team-id', uuidTeam);
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore(`ws-${uuidTeam}-produlog-data`, { rows: ['round trip'] });
    await flushDebounce();

    expect(await cs.loadStore(`ws-${uuidTeam}-produlog-data`)).toEqual({ rows: ['round trip'] });
  });

  it('a short (non-UUID) prefix strips cleanly', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore(`ws-${TEAM.replace('-', '')}-produlog-data`, { rows: [1] });
    await flushDebounce();

    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' })).not.toBe(null);
  });

  it('routes the demo account to demo_data and never touches user_data', async () => {
    fake.signIn(DEMO);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();

    expect(fake.read('demo_data', 'produlog-data').data).toEqual({ rows: [1] });
    expect(fake.writes('user_data')).toHaveLength(0);
  });
});

describe('the save indicator must always settle', () => {
  // Every one of these used to be able to leave the app-bar spinning on
  // "Saving…" forever, which trains the user not to trust the indicator at all.
  it('settles for a signed-out guest instead of sticking on "saving"', async () => {
    fake.signOut();
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    expect(cs.getSaveStatusSnapshot().state).toBe('saving');
    await flushDebounce();

    expect(cs.getSaveStatusSnapshot().state).toBe('saved');
    expect(cs.hasPendingSaves()).toBe(false);
    expect(fake.writes('user_data')).toHaveLength(0);   // nothing persists for a guest
  });

  it('settles when there is no active team', async () => {
    fake.signIn(USER);
    localStorage.removeItem('produlog-active-team-id');
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();

    expect(cs.hasPendingSaves()).toBe(false);
    expect(cs.getSaveStatusSnapshot().state).toBe('saved');
  });

  it('notifies subscribers on every transition', async () => {
    fake.signIn(USER);
    const cs = await loadModule();
    const seen = [];
    cs.subscribeSaveStatus(() => seen.push(cs.getSaveStatusSnapshot().state));

    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();

    expect(seen).toContain('saving');
    expect(seen).toContain('saved');
  });
});

describe('transient failures must never silently drop the payload', () => {
  it('keeps the payload and retries with backoff', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    fake.failNext(1);
    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();

    // The first attempt failed — the write must still be owed, not forgotten.
    expect(cs.hasPendingSaves()).toBe(true);
    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' })).toBe(null);

    await vi.advanceTimersByTimeAsync(2000);   // first backoff step

    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: [1] });
    expect(cs.getSaveStatusSnapshot().state).toBe('saved');
    expect(cs.hasPendingSaves()).toBe(false);
  });

  it('gives up after a bounded number of retries and reports the error', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    fake.failNext(20);
    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();
    await vi.advanceTimersByTimeAsync(120_000);   // well past every backoff step

    expect(cs.getSaveStatusSnapshot().state).toBe('error');
    // Bounded: it must not still be retrying forever.
    expect(Object.keys(fake.db.tables.user_data)).toHaveLength(0);
  });
});

describe('optimistic concurrency — a second session must not clobber newer work', () => {
  it('refuses the write when the cloud row advanced past our baseline', async () => {
    fake.signIn(USER);
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['original'] }, updated_at: '2026-08-25T09:00:00.000Z',
    });
    const cs = await loadModule();

    // This session loads the row — that sets the baseline it is allowed to overwrite.
    await cs.loadStore('produlog-data');

    // Another device saves in the meantime.
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['from the other device'] }, updated_at: '2026-08-25T11:00:00.000Z',
    });

    const conflicts = [];
    cs.subscribeSaveConflict((key) => conflicts.push(key));

    cs.saveStore('produlog-data', { rows: ['stale local'] });
    await flushDebounce();

    // The newer snapshot survives — this is the whole point.
    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: ['from the other device'] });
    expect(conflicts).toEqual(['produlog-data']);
  });

  it('reports a conflict as its own calm state, never as a failed save', async () => {
    fake.signIn(USER);
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['a'] }, updated_at: '2026-08-25T09:00:00.000Z',
    });
    const cs = await loadModule();
    await cs.loadStore('produlog-data');
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['b'] }, updated_at: '2026-08-25T11:00:00.000Z',
    });

    cs.saveStore('produlog-data', { rows: ['c'] });
    await flushDebounce();

    expect(cs.getSaveStatusSnapshot().state).toBe('conflict');
    expect(cs.getSaveStatusSnapshot().state).not.toBe('error');
  });

  it('does not retry a conflict forever', async () => {
    fake.signIn(USER);
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['a'] }, updated_at: '2026-08-25T09:00:00.000Z',
    });
    const cs = await loadModule();
    await cs.loadStore('produlog-data');
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['b'] }, updated_at: '2026-08-25T11:00:00.000Z',
    });

    cs.saveStore('produlog-data', { rows: ['c'] });
    await flushDebounce();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(cs.hasPendingSaves()).toBe(false);
  });

  it('lets our OWN successive saves through — the guard must not block a single session', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();
    cs.saveStore('produlog-data', { rows: [1, 2] });
    await flushDebounce();
    cs.saveStore('produlog-data', { rows: [1, 2, 3] });
    await flushDebounce();

    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: [1, 2, 3] });
    expect(cs.getSaveStatusSnapshot().state).toBe('saved');
  });

  it('recreates the row when it was deleted elsewhere instead of erroring out', async () => {
    fake.signIn(USER);
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['a'] }, updated_at: '2026-08-25T09:00:00.000Z',
    });
    const cs = await loadModule();
    await cs.loadStore('produlog-data');

    fake.db.tables.user_data.clear();   // row vanished

    cs.saveStore('produlog-data', { rows: ['b'] });
    await flushDebounce();

    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: ['b'] });
    expect(cs.getSaveStatusSnapshot().state).toBe('saved');
  });
});

describe('loadStore', () => {
  it('returns the team-scoped payload', async () => {
    fake.signIn(USER);
    fake.seed('user_data', {
      user_id: USER.id, team_id: TEAM, store_key: 'produlog-data',
      data: { rows: ['x'] }, updated_at: '2026-08-25T09:00:00.000Z',
    });
    const cs = await loadModule();

    expect(await cs.loadStore('produlog-data')).toEqual({ rows: ['x'] });
  });

  it('never leaks another team\'s row', async () => {
    fake.signIn(USER);
    fake.seed('user_data', {
      user_id: 'someone-else', team_id: 'team-2', store_key: 'produlog-data',
      data: { rows: ['not yours'] }, updated_at: '2026-08-25T09:00:00.000Z',
    });
    const cs = await loadModule();

    expect(await cs.loadStore('produlog-data')).toBe(null);
  });

  it('returns null for a signed-out user rather than throwing', async () => {
    fake.signOut();
    const cs = await loadModule();
    expect(await cs.loadStore('produlog-data')).toBe(null);
  });
});

describe('flushPendingSaves — the brand-switch / logout / reload escape hatch', () => {
  it('writes debounced edits immediately instead of losing them to the 1s window', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: ['last typed'] });
    // No timer advance at all — this is the "user hit reload after 200ms" case.
    await cs.flushPendingSaves();

    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: ['last typed'] });
    expect(cs.hasPendingSaves()).toBe(false);
  });

  it('flushes every pending store, not just the first', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    cs.saveStore('produlog-images', { folders: [] });
    cs.saveStore('produlog-catalog-pages', { pageOrder: [] });
    await cs.flushPendingSaves();

    for (const key of ['produlog-data', 'produlog-images', 'produlog-catalog-pages']) {
      expect(fake.read('user_data', { team_id: TEAM, store_key: key })).not.toBe(null);
    }
  });

  it('keeps the payload when the flush hits a transient error', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    cs.saveStore('produlog-data', { rows: [1] });
    fake.failNext(1);
    await cs.flushPendingSaves();

    // Still owed — a later edit or flush can still get it out, and the exit
    // beacon must know about it.
    expect(cs.hasUnsavedPayloads()).toBe(true);
    // …but no write is on its way any more, so nothing may block a navigation.
    expect(cs.hasPendingSaves()).toBe(false);

    await cs.flushPendingSaves();
    expect(fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' }).data)
      .toEqual({ rows: [1] });
    expect(cs.hasUnsavedPayloads()).toBe(false);
  });

  // The regression this split exists to prevent: switchCatalog reloads THROUGH
  // the beforeunload guard, so if a permanently-stuck payload kept reporting
  // "pending", every catalog switch after one failed save would be cancelled
  // and leave the editor showing the previous catalog.
  it('a payload that exhausted its retries does not keep blocking navigation', async () => {
    fake.signIn(USER);
    const cs = await loadModule();

    fake.failNext(20);
    cs.saveStore('produlog-data', { rows: [1] });
    await flushDebounce();
    await vi.advanceTimersByTimeAsync(120_000);

    expect(cs.hasUnsavedPayloads()).toBe(true);   // still worth beaconing
    expect(cs.hasPendingSaves()).toBe(false);     // but nothing to wait for
  });

  it('is a no-op when nothing is pending', async () => {
    fake.signIn(USER);
    const cs = await loadModule();
    await cs.flushPendingSaves();
    expect(fake.writes('user_data')).toHaveLength(0);
  });
});
