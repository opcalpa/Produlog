import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSupabase } from './fakeSupabase.js';

// Kort cloud-older-local-overwrites-newer (UX-ronden 2026-12-07). En dator med en
// gammal lokal kopia fick förr vinna över molnet vid start, och dess första ändring
// gick förbi vakten. Nu minns varje dator vilken molnversion den senast skrev eller
// tog emot; skiljer sig molnet vid start har en annan dator sparat sedan dess.

const fake = createFakeSupabase();
vi.mock('../../src/lib/supabase.js', () => ({ supabase: fake.client }));

const TEAM = 'team1'; // utan bindestreck: stripWsPrefix tar bara första ledet
const USER = { id: 'user-1', email: 'vanessa@example.com' };
const KEY = `ws-${TEAM}-produlog-data`;

async function loadModule() {
  vi.resetModules();
  return import('../../src/lib/cloudStorage.js');
}

beforeEach(() => {
  fake.reset();
  localStorage.clear();
  localStorage.setItem('produlog-active-team-id', TEAM);
  vi.useFakeTimers({ now: new Date('2026-12-08T09:00:00.000Z') });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('molnet ändrat av en annan dator', () => {
  it('säger nej när molnet är det den här datorn själv skrev', async () => {
    fake.signIn(USER);
    let cs = await loadModule();
    cs.saveStore(KEY, { rows: ['A'] });
    await vi.advanceTimersByTimeAsync(1000);
    // Omstart av samma dator.
    cs = await loadModule();
    await cs.loadStoreForTeam(TEAM, KEY);
    expect(cs.cloudChangedElsewhere(TEAM, KEY)).toBe(false);
  });

  it('säger ja när en annan dator sparat efter den här', async () => {
    fake.signIn(USER);
    let cs = await loadModule();
    cs.saveStore(KEY, { rows: ['A gammal'] });
    await vi.advanceTimersByTimeAsync(1000);
    // Dator B sparar senare (raden i molnet byter updated_at och innehåll).
    const cleanKey = 'produlog-data';
    const row = fake.read('user_data', { team_id: TEAM, store_key: cleanKey });
    fake.seed('user_data', { ...row, data: { rows: ['B nyare'] }, updated_at: '2026-12-08T10:00:00.000Z' });
    // Dator A startar om med sin gamla lokala kopia.
    cs = await loadModule();
    const cloud = await cs.loadStoreForTeam(TEAM, KEY);
    expect(cloud).toEqual({ rows: ['B nyare'] });
    expect(cs.cloudChangedElsewhere(TEAM, KEY)).toBe(true);
    // A tar emot molnet: märket följer med, och nästa start säger nej igen.
    cs.markAdoptedFromCloud(TEAM, KEY);
    cs = await loadModule();
    await cs.loadStoreForTeam(TEAM, KEY);
    expect(cs.cloudChangedElsewhere(TEAM, KEY)).toBe(false);
  });

  it('säger nej på en dator som aldrig synkat (inget märke: det gamla beteendet gäller)', async () => {
    fake.signIn(USER);
    fake.seed('user_data', { user_id: USER.id, team_id: TEAM, store_key: 'produlog-data', data: { rows: [1] }, updated_at: '2026-12-01T00:00:00.000Z' });
    const cs = await loadModule();
    await cs.loadStoreForTeam(TEAM, KEY);
    expect(cs.cloudChangedElsewhere(TEAM, KEY)).toBe(false);
  });

  it('A:s nästa ändring efter att ha tagit emot molnet går igenom vakten och skriver inte över B tyst', async () => {
    fake.signIn(USER);
    let cs = await loadModule();
    cs.saveStore(KEY, { rows: ['A'] });
    await vi.advanceTimersByTimeAsync(1000);
    const row = fake.read('user_data', { team_id: TEAM, store_key: 'produlog-data' });
    fake.seed('user_data', { ...row, data: { rows: ['B'] }, updated_at: '2026-12-08T10:00:00.000Z' });
    cs = await loadModule();
    await cs.loadStoreForTeam(TEAM, KEY);
    expect(cs.cloudChangedElsewhere(TEAM, KEY)).toBe(true);
  });
});

describe('undanlagda kopior', () => {
  it('ligger kvar i sju dagar och städas sedan', async () => {
    const cs = await loadModule();
    cs.stashLocalCopy(KEY, '{"rows":["gammal"]}');
    const stored = JSON.parse(localStorage.getItem(`produlog-backup::${KEY}`));
    expect(stored.raw).toBe('{"rows":["gammal"]}');
    cs.pruneLocalCopies(Date.now() + 6 * 86400000);
    expect(localStorage.getItem(`produlog-backup::${KEY}`)).not.toBe(null);
    cs.pruneLocalCopies(Date.now() + 8 * 86400000);
    expect(localStorage.getItem(`produlog-backup::${KEY}`)).toBe(null);
  });
});
