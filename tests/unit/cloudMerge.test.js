import { describe, it, expect, vi, beforeEach } from 'vitest';

// Korten cloud-profile-merge-keeps-brand och cloud-table-load-drops-collection-meta
// (UX-ronden 2026-12-07). Molnet möter det lokala på en ny dator: varumärket ska
// komma tillbaka, och tabellens molnväg ska läsa in varje fält som sparas.

const saved = [];
vi.mock('../../src/lib/cloudStorage', () => ({ saveStore: (key, data) => saved.push({ key, data }) }));
vi.mock('../../src/lib/supabase.js', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));

const { isProfileDefault, mergeCloudProfile, tableStateFromCloud, TABLE_PERSIST_KEYS } = await import('../../src/lib/cloudMerge.js');

const PLACEHOLDER = [
  { name: 'Primary', hex: '#1a1a2e' },
  { name: 'Secondary', hex: '#c9a96e' },
  { name: 'Accent', hex: '#e94560' },
];
const CLOUD_COLOURS = [{ name: 'Background', hex: '#f4efe6' }, { name: 'Accent', hex: '#7a5c3e' }];

describe('isProfileDefault', () => {
  it('räknar platshållarpaletten, tomma listor och tomma objekt som förval', () => {
    expect(isProfileDefault('brandColors', PLACEHOLDER)).toBe(true);
    expect(isProfileDefault('customFonts', [])).toBe(true);
    expect(isProfileDefault('brandFieldSources', {})).toBe(true);
    expect(isProfileDefault('email', '')).toBe(true);
  });
  it('räknar ett valt värde som valt', () => {
    expect(isProfileDefault('brandColors', CLOUD_COLOURS)).toBe(false);
    expect(isProfileDefault('contacts', [{ name: 'Ann' }])).toBe(false);
    expect(isProfileDefault('email', 'a@b.se')).toBe(false);
  });
});

describe('mergeCloudProfile', () => {
  const freshLocal = {
    brandName: '', brandColors: PLACEHOLDER, customFonts: [], contacts: [],
    brandSources: [], brandFieldSources: {}, email: '', setField: () => {},
  };
  const cloud = {
    brandName: 'Maja', brandColors: CLOUD_COLOURS, customFonts: [{ family: 'A' }, { family: 'B' }],
    contacts: [{ name: 'Ann' }], brandSources: [{ id: 'src_1' }], brandFieldSources: { accent: 'src_1' },
    email: '',
  };

  it('ger molnets färger, typsnitt, kontakter och källbok till en ny dator', () => {
    const patch = mergeCloudProfile(freshLocal, cloud);
    expect(patch.brandColors).toEqual(CLOUD_COLOURS);
    expect(patch.customFonts).toHaveLength(2);
    expect(patch.contacts).toHaveLength(1);
    expect(patch.brandSources).toHaveLength(1);
    expect(patch.brandFieldSources).toEqual({ accent: 'src_1' });
    expect(patch.brandName).toBe('Maja');
    expect('email' in patch).toBe(false); // molnet hade inget att ge
  });

  it('skriver aldrig över ett lokalt val', () => {
    const local = { ...freshLocal, brandColors: [{ name: 'Accent', hex: '#000000' }], contacts: [{ name: 'Bo' }] };
    const patch = mergeCloudProfile(local, cloud);
    expect('brandColors' in patch).toBe(false);
    expect('contacts' in patch).toBe(false);
  });

  it('skriver aldrig över ett fält användaren tagit, även när det är tomt', () => {
    const local = { ...freshLocal, brandFieldSources: { accent: 'user', email: 'user' } };
    const patch = mergeCloudProfile(local, { ...cloud, email: 'x@y.se' });
    expect('brandColors' in patch).toBe(false);
    expect('email' in patch).toBe(false);
  });

  it('rör inte funktioner', () => {
    expect('setField' in mergeCloudProfile(freshLocal, { setField: 'x' })).toBe(false);
  });
});

describe('profilstoren sparar molnets värden en gång', () => {
  beforeEach(() => { saved.length = 0; localStorage.clear(); });
  it('applyCloudProfile ger en sparning med molnets färger, inte platshållarna', async () => {
    vi.resetModules();
    const { default: store } = await import('../../src/store/useProfileStore.js');
    const patch = mergeCloudProfile(store.getState(), { brandColors: CLOUD_COLOURS, contacts: [{ name: 'Ann' }] });
    store.getState().applyCloudProfile(patch);
    const profileSaves = saved.filter((s) => s.key.endsWith('profile') || s.key.includes('profile'));
    expect(profileSaves).toHaveLength(1);
    expect(profileSaves[0].data.brandColors).toEqual(CLOUD_COLOURS);
    expect(profileSaves[0].data.contacts).toHaveLength(1);
  });
});

describe('tabellens molnväg läser samma fält som sparningen skriver', () => {
  beforeEach(() => { saved.length = 0; localStorage.clear(); });
  it('tableStateFromCloud bär varje fält i TABLE_PERSIST_KEYS', () => {
    const state = tableStateFromCloud({
      headers: [{ id: 'h' }], rows: [],
      collectionImages: { Vår: 'img' }, collectionDescriptions: { Vår: 'text' },
    });
    expect(Object.keys(state).sort()).toEqual([...TABLE_PERSIST_KEYS].sort());
    expect(state.collectionImages).toEqual({ Vår: 'img' });
    expect(state.collectionDescriptions).toEqual({ Vår: 'text' });
  });

  it('TABLE_PERSIST_KEYS är exakt det tabellstoren sparar (nästa nya fält tappas inte tyst)', async () => {
    vi.resetModules();
    const { default: table } = await import('../../src/store/useTableStore.js');
    table.getState().loadSeedTable({ headers: table.getState().headers, rows: table.getState().rows });
    const tableSave = saved.find((s) => s.key.endsWith('produlog-data'));
    expect(tableSave).toBeTruthy();
    expect(Object.keys(tableSave.data).sort()).toEqual([...TABLE_PERSIST_KEYS].sort());
  });

  it('kollektionernas bilder överlever första cellredigeringen efter molnstart', async () => {
    vi.resetModules();
    const { default: table } = await import('../../src/store/useTableStore.js');
    table.setState(tableStateFromCloud({
      headers: table.getState().headers, rows: table.getState().rows,
      collectionImages: { Vår: 'img' }, collectionDescriptions: { Vår: 'text' },
    }));
    table.getState().loadSeedTable({ rows: table.getState().rows });
    const last = saved.filter((s) => s.key.endsWith('produlog-data')).at(-1);
    expect(last.data.collectionImages).toEqual({ Vår: 'img' });
    expect(last.data.collectionDescriptions).toEqual({ Vår: 'text' });
  });
});
