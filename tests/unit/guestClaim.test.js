import { describe, it, expect, beforeEach, vi } from 'vitest';

// The guest claim decides whether a brand-new account starts with the work the
// person just did, or with an empty table. Both failure directions are bad and
// both have precedent in this codebase:
//   • claiming NOTHING lost the import (the bug this card fixes),
//   • claiming TOO MUCH would push a demo seed's identity into a real account
//     (the sample-starter identity leak, fixed 2026-08-25 in loadSeedProfile).
// These tests pin the boundary between them.

const table = { importData: vi.fn() };
const page = { loadCatalogState: vi.fn() };
const profileState = {
  brandLogo: '',
  setField: vi.fn(),
  setBrandColors: vi.fn(),
  setBrandLogo: vi.fn(),
  claimBrandField: vi.fn(),
  recordBrandSource: vi.fn(),
};

vi.mock('../../src/store/useTableStore', () => ({ default: { getState: () => table } }));
vi.mock('../../src/store/useCatalogPageStore', () => ({ default: { getState: () => page } }));
vi.mock('../../src/store/useProfileStore', () => ({ default: { getState: () => profileState } }));

const { markGuestWork, readGuestClaim, clearGuestClaim, claimGuestWorkspace, hasClaimableGuestWork, refreshGuestWork, harvestedForClaim } =
  await import('../../src/lib/guestClaim');

const GUEST_TABLE = {
  headers: [{ id: 'h1', name: 'Namn' }, { id: 'h2', name: 'Pris' }],
  rows: [{ id: 'r1', cells: ['Kudde', '499'] }],
};

describe('guest claim', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    profileState.brandLogo = '';
  });

  it('claims nothing when the guest never brought their own data', async () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    // No marker → this could be a returning member's stale local data.
    expect((await claimGuestWorkspace())).toBeNull();
    expect(table.importData).not.toHaveBeenCalled();
  });

  it('claims the table when the guest did import', async () => {
    markGuestWork('import', { rows: 1 });
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    const receipt = (await claimGuestWorkspace());

    expect(table.importData).toHaveBeenCalledWith(GUEST_TABLE.headers, GUEST_TABLE.rows);
    expect(receipt).toMatchObject({ rows: 1, columns: 2, hadDesign: false, hadLogo: false });
  });

  it('carries design and brand identity, and reports them honestly', async () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-catalog-pages', JSON.stringify({ documentStyles: { catalogBgColor: '#eee' } }));
    localStorage.setItem('produlog-profile', JSON.stringify({
      brandName: 'Nopong', brandColors: ['#111'], brandLogo: 'data:image/png;base64,x',
    }));

    const receipt = (await claimGuestWorkspace());

    expect(page.loadCatalogState).toHaveBeenCalled();
    expect(profileState.setField).toHaveBeenCalledWith('brandName', 'Nopong');
    expect(profileState.setBrandColors).toHaveBeenCalledWith(['#111']);
    expect(profileState.setBrandLogo).toHaveBeenCalled();
    expect(receipt).toMatchObject({ hadDesign: true, hadLogo: true });
  });

  it('never overwrites a logo the new account already has', async () => {
    markGuestWork('import');
    profileState.brandLogo = 'data:image/png;base64,MINE';
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-profile', JSON.stringify({ brandLogo: 'data:image/png;base64,GUEST' }));

    const receipt = (await claimGuestWorkspace());

    expect(profileState.setBrandLogo).not.toHaveBeenCalled();
    expect(receipt.hadLogo).toBe(false);
  });

  it('does not carry demo-seed identity fields it was not told to carry', async () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-profile', JSON.stringify({
      brandName: 'Nordbrenn', contactEmail: 'demo@example.com', vatNumber: 'SE123',
    }));

    (await claimGuestWorkspace());

    const fields = profileState.setField.mock.calls.map(([f]) => f);
    expect(fields).toContain('brandName');
    expect(fields).not.toContain('contactEmail');
    expect(fields).not.toContain('vatNumber');
  });

  it('ignores an empty guest table rather than wiping the new account', async () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify({ headers: [], rows: [] }));

    expect((await claimGuestWorkspace())).toBeNull();
    expect(table.importData).not.toHaveBeenCalled();
  });

  // Adoptionsbeslutet 2026-11-01 (kort `adopt-guest-work-30-days`): den som
  // provar på måndag och skapar konto på torsdag ska få med sitt arbete.
  it('still claims a day-old sandbox — she came back on Thursday', async () => {
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 25 * 3600 * 1000, kind: 'import' }));
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    expect(readGuestClaim()).not.toBeNull();
  });

  it('expires a month-old sandbox — that is not "my work" any more', async () => {
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 31 * 24 * 3600 * 1000, kind: 'import' }));
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    expect(readGuestClaim()).toBeNull();
    expect((await claimGuestWorkspace())).toBeNull();
  });

  it('claims once — a second signup on the same browser gets nothing', async () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    expect((await claimGuestWorkspace())).not.toBeNull();
    expect((await claimGuestWorkspace())).toBeNull();
  });

  it('survives corrupt storage without throwing', async () => {
    localStorage.setItem('pl-guest-claim', '{broken');
    expect(readGuestClaim()).toBeNull();
    await expect(claimGuestWorkspace()).resolves.toBeNull();
    expect(() => clearGuestClaim()).not.toThrow();
  });
});

// The same question, asked before re-seeding a demo brand rather than at
// signup. Restoring a picked brand used to stamp the 8-row sample back over a
// guest's 24-product import — the work was still on disk, just off screen.
describe('hasClaimableGuestWork', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('is false on a pristine demo seed (no marker)', async () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    expect(hasClaimableGuestWork()).toBe(false);
  });

  it('is true once the guest imported their own products', async () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    markGuestWork('import', { rows: 1 });
    expect(hasClaimableGuestWork()).toBe(true);
  });

  it('is false when the marker outlived the data', async () => {
    // A stale flag must not protect an empty table from being seeded.
    markGuestWork('import', { rows: 24 });
    expect(hasClaimableGuestWork()).toBe(false);
    localStorage.setItem('produlog-data', JSON.stringify({ headers: [], rows: [] }));
    expect(hasClaimableGuestWork()).toBe(false);
  });

  it('is false again after the claim is cleared', async () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    markGuestWork('import', { rows: 1 });
    clearGuestClaim();
    expect(hasClaimableGuestWork()).toBe(false);
  });
});

describe('refreshGuestWork — ett återbesök förnyar 30-dagarshorisonten', () => {
  const DAY = 24 * 3600 * 1000;
  beforeEach(() => localStorage.clear());

  it('förnyar claimen för det utrymme hon står i', async () => {
    localStorage.setItem('produlog-guest-workspace-id', 'guestabc');
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 29 * DAY, kind: 'import', workspaceId: 'guestabc' }));
    refreshGuestWork();
    expect(Date.now() - readGuestClaim().at).toBeLessThan(1000);
  });

  it('väcker aldrig en claim som hör till ett ANNAT utrymme', async () => {
    localStorage.setItem('produlog-guest-workspace-id', 'guestnytt');
    const old = { at: Date.now() - 29 * DAY, kind: 'import', workspaceId: 'guestabc' };
    localStorage.setItem('pl-guest-claim', JSON.stringify(old));
    refreshGuestWork();
    expect(readGuestClaim().at).toBe(old.at);
  });

  it('väcker aldrig en utgången claim', async () => {
    localStorage.setItem('produlog-guest-workspace-id', 'guestabc');
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 31 * DAY, kind: 'import', workspaceId: 'guestabc' }));
    refreshGuestWork();
    expect(readGuestClaim()).toBeNull();
  });
});

// Kort `guest-claim-drops-harvested-contact`: story, kontakt och kanaler från
// HENNES butik följer med in i kontot; demots påhittade identitet gör det inte.
describe('guest claim: skördade fält följer källboken', () => {
  const SHOP = { id: 'src_1_goat', kind: 'url', ref: 'https://goatlane.com', at: 1, gave: ['story', 'email', 'instagram', 'address'] };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    profileState.brandLogo = '';
  });

  it('en gäst i ett demovarumärke tar inte med demots story, e-post eller Instagram', async () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-profile', JSON.stringify({
      brandName: 'Maja', brandStory: 'Majas påhittade historia', email: 'hej@maja.se',
      instagram: '@majasdemo', brandLogo: '/demo-assets/maja/logo.svg',
      brandFieldSources: { logo: 'seed' }, brandSources: [],
    }));

    const receipt = await claimGuestWorkspace();

    const written = profileState.setField.mock.calls.map(([f]) => f);
    expect(written).not.toContain('brandStory');
    expect(written).not.toContain('email');
    expect(written).not.toContain('instagram');
    expect(profileState.recordBrandSource).not.toHaveBeenCalled();
    expect(receipt.harvested).toBe(0);
  });

  it('en gäst som läst in sin egen butik tar med story, kontakt och kanaler, med källan', async () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-profile', JSON.stringify({
      brandName: 'Goatlane', brandStory: 'Golf för dem som går.', email: 'begoat@goatlane.com',
      instagram: 'https://instagram.com/goatlanegolfers', companyAddress: 'Storgatan 1', city: 'Stockholm',
      tiktok: '@hennes', facebook: 'fb.com/ingenkalla',
      brandSources: [SHOP],
      brandFieldSources: { story: SHOP.id, email: SHOP.id, instagram: SHOP.id, address: SHOP.id, tiktok: 'user' },
    }));

    const receipt = await claimGuestWorkspace();

    for (const [f, v] of [['brandStory', 'Golf för dem som går.'], ['email', 'begoat@goatlane.com'],
      ['instagram', 'https://instagram.com/goatlanegolfers'], ['companyAddress', 'Storgatan 1'], ['city', 'Stockholm'], ['tiktok', '@hennes']]) {
      expect(profileState.setField).toHaveBeenCalledWith(f, v);
    }
    // Ett värde utan ägare i källboken följer inte med.
    expect(profileState.setField).not.toHaveBeenCalledWith('facebook', expect.anything());
    expect(profileState.recordBrandSource).toHaveBeenCalledTimes(1);
    const [src, words] = profileState.recordBrandSource.mock.calls[0];
    expect(src.id).toBe(SHOP.id);
    expect([...words].sort()).toEqual(['address', 'email', 'instagram', 'story']);
    expect(profileState.claimBrandField).toHaveBeenCalledWith('tiktok');
    expect(receipt.harvested).toBe(6);
  });

  it('harvestedForClaim släpper aldrig ett seed-ägt värde, även om källan säger url', () => {
    const { values } = harvestedForClaim({
      brandImage: '/demo-assets/maja/story.jpg',
      brandSources: [SHOP], brandFieldSources: { storyImage: SHOP.id },
    });
    expect(values).toEqual({});
  });
});
