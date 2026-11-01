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
};

vi.mock('../../src/store/useTableStore', () => ({ default: { getState: () => table } }));
vi.mock('../../src/store/useCatalogPageStore', () => ({ default: { getState: () => page } }));
vi.mock('../../src/store/useProfileStore', () => ({ default: { getState: () => profileState } }));

const { markGuestWork, readGuestClaim, clearGuestClaim, claimGuestWorkspace, hasClaimableGuestWork, refreshGuestWork } =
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

  it('claims nothing when the guest never brought their own data', () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    // No marker → this could be a returning member's stale local data.
    expect(claimGuestWorkspace()).toBeNull();
    expect(table.importData).not.toHaveBeenCalled();
  });

  it('claims the table when the guest did import', () => {
    markGuestWork('import', { rows: 1 });
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    const receipt = claimGuestWorkspace();

    expect(table.importData).toHaveBeenCalledWith(GUEST_TABLE.headers, GUEST_TABLE.rows);
    expect(receipt).toMatchObject({ rows: 1, columns: 2, hadDesign: false, hadLogo: false });
  });

  it('carries design and brand identity, and reports them honestly', () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-catalog-pages', JSON.stringify({ documentStyles: { catalogBgColor: '#eee' } }));
    localStorage.setItem('produlog-profile', JSON.stringify({
      brandName: 'Nopong', brandColors: ['#111'], brandLogo: 'data:image/png;base64,x',
    }));

    const receipt = claimGuestWorkspace();

    expect(page.loadCatalogState).toHaveBeenCalled();
    expect(profileState.setField).toHaveBeenCalledWith('brandName', 'Nopong');
    expect(profileState.setBrandColors).toHaveBeenCalledWith(['#111']);
    expect(profileState.setBrandLogo).toHaveBeenCalled();
    expect(receipt).toMatchObject({ hadDesign: true, hadLogo: true });
  });

  it('never overwrites a logo the new account already has', () => {
    markGuestWork('import');
    profileState.brandLogo = 'data:image/png;base64,MINE';
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-profile', JSON.stringify({ brandLogo: 'data:image/png;base64,GUEST' }));

    const receipt = claimGuestWorkspace();

    expect(profileState.setBrandLogo).not.toHaveBeenCalled();
    expect(receipt.hadLogo).toBe(false);
  });

  it('does not carry demo-seed identity fields it was not told to carry', () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    localStorage.setItem('produlog-profile', JSON.stringify({
      brandName: 'Nordbrenn', contactEmail: 'demo@example.com', vatNumber: 'SE123',
    }));

    claimGuestWorkspace();

    const fields = profileState.setField.mock.calls.map(([f]) => f);
    expect(fields).toContain('brandName');
    expect(fields).not.toContain('contactEmail');
    expect(fields).not.toContain('vatNumber');
  });

  it('ignores an empty guest table rather than wiping the new account', () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify({ headers: [], rows: [] }));

    expect(claimGuestWorkspace()).toBeNull();
    expect(table.importData).not.toHaveBeenCalled();
  });

  // Adoptionsbeslutet 2026-11-01 (kort `adopt-guest-work-30-days`): den som
  // provar på måndag och skapar konto på torsdag ska få med sitt arbete.
  it('still claims a day-old sandbox — she came back on Thursday', () => {
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 25 * 3600 * 1000, kind: 'import' }));
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    expect(readGuestClaim()).not.toBeNull();
  });

  it('expires a month-old sandbox — that is not "my work" any more', () => {
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 31 * 24 * 3600 * 1000, kind: 'import' }));
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    expect(readGuestClaim()).toBeNull();
    expect(claimGuestWorkspace()).toBeNull();
  });

  it('claims once — a second signup on the same browser gets nothing', () => {
    markGuestWork('import');
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));

    expect(claimGuestWorkspace()).not.toBeNull();
    expect(claimGuestWorkspace()).toBeNull();
  });

  it('survives corrupt storage without throwing', () => {
    localStorage.setItem('pl-guest-claim', '{broken');
    expect(readGuestClaim()).toBeNull();
    expect(() => claimGuestWorkspace()).not.toThrow();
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

  it('is false on a pristine demo seed (no marker)', () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    expect(hasClaimableGuestWork()).toBe(false);
  });

  it('is true once the guest imported their own products', () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    markGuestWork('import', { rows: 1 });
    expect(hasClaimableGuestWork()).toBe(true);
  });

  it('is false when the marker outlived the data', () => {
    // A stale flag must not protect an empty table from being seeded.
    markGuestWork('import', { rows: 24 });
    expect(hasClaimableGuestWork()).toBe(false);
    localStorage.setItem('produlog-data', JSON.stringify({ headers: [], rows: [] }));
    expect(hasClaimableGuestWork()).toBe(false);
  });

  it('is false again after the claim is cleared', () => {
    localStorage.setItem('produlog-data', JSON.stringify(GUEST_TABLE));
    markGuestWork('import', { rows: 1 });
    clearGuestClaim();
    expect(hasClaimableGuestWork()).toBe(false);
  });
});

describe('refreshGuestWork — ett återbesök förnyar 30-dagarshorisonten', () => {
  const DAY = 24 * 3600 * 1000;
  beforeEach(() => localStorage.clear());

  it('förnyar claimen för det utrymme hon står i', () => {
    localStorage.setItem('produlog-guest-workspace-id', 'guestabc');
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 29 * DAY, kind: 'import', workspaceId: 'guestabc' }));
    refreshGuestWork();
    expect(Date.now() - readGuestClaim().at).toBeLessThan(1000);
  });

  it('väcker aldrig en claim som hör till ett ANNAT utrymme', () => {
    localStorage.setItem('produlog-guest-workspace-id', 'guestnytt');
    const old = { at: Date.now() - 29 * DAY, kind: 'import', workspaceId: 'guestabc' };
    localStorage.setItem('pl-guest-claim', JSON.stringify(old));
    refreshGuestWork();
    expect(readGuestClaim().at).toBe(old.at);
  });

  it('väcker aldrig en utgången claim', () => {
    localStorage.setItem('produlog-guest-workspace-id', 'guestabc');
    localStorage.setItem('pl-guest-claim', JSON.stringify({ at: Date.now() - 31 * DAY, kind: 'import', workspaceId: 'guestabc' }));
    refreshGuestWork();
    expect(readGuestClaim()).toBeNull();
  });
});
