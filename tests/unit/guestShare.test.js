import { describe, it, expect } from 'vitest';
import {
  validateGuestShareBody, makeShareId, brandSlug, GUEST_SHARE_LIMITS,
} from '../../supabase/functions/_shared/guestShare.js';
import { brandSlug as clientBrandSlug } from '../../src/lib/shareCatalog';

const snap = (rows = 3) => ({ table: { headers: [{ name: 'Produktnamn' }], rows: Array.from({ length: rows }, (_, i) => ({ id: `r${i}`, cells: [`P${i}`] })) }, profile: { brandName: 'Väst & Co' } });
const key = 'abcd1234-ef56-7890-abcd-1234567890ab';

describe('gästens delningslänk (adopt-guest-share-link)', () => {
  it('taket är 1 länk per vecka (Calle 2026-11-04)', () => {
    expect(GUEST_SHARE_LIMITS.dailyPerUser).toBe(1);
    expect(GUEST_SHARE_LIMITS.windowMs).toBe(7 * 24 * 3600 * 1000);
  });

  it('badgen är alltid på, oavsett vad klienten skickar', () => {
    const v = validateGuestShareBody({ guestKey: key, snapshot: snap(), showPoweredBy: false });
    expect(v.error).toBeUndefined();
    expect(v.showPoweredBy).toBe(true);
    expect(v.brandName).toBe('Väst & Co');
  });

  it('nekar tom katalog, fel nyckel och för stor katalog', () => {
    expect(validateGuestShareBody({ guestKey: key, snapshot: snap(0) }).error).toBe('Empty catalog');
    expect(validateGuestShareBody({ guestKey: 'kort', snapshot: snap() }).error).toBe('Invalid guest key');
    expect(validateGuestShareBody({ guestKey: key, snapshot: snap(2001) }).error).toBe('Catalog too large');
    expect(validateGuestShareBody({ guestKey: key, snapshot: { table: {} } }).error).toBe('Invalid snapshot');
  });

  it('id:t har samma form som kontots länkar (samma slug som klienten)', () => {
    expect(brandSlug('Väst & Co')).toBe(clientBrandSlug('Väst & Co'));
    const id = makeShareId('Goatlane', new Uint8Array(14).fill(1));
    expect(id).toMatch(/^goatlane-[a-z0-9]{12}$/);
    expect(makeShareId('', new Uint8Array(14).fill(2))).toMatch(/^[a-z0-9]{14}$/);
  });
});
