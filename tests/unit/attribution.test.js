import { describe, it, expect, beforeEach } from 'vitest';
import { buildAttribution, readAttribution } from '../../src/lib/attribution';

// Attribution exists because all 5 signups in 90 days were logged as $direct:
// the Google OAuth round trip lands on our own origin and eats the referrer.
// These tests pin the properties that make it useful AND safe — the referrer
// HOST but never its path, and a graceful empty read — because a regression
// here is invisible until someone asks "where do our users come from?" and
// gets a confidently wrong answer.

describe('buildAttribution (pure)', () => {
  it('keeps utm params', () => {
    const snap = buildAttribution({ search: '?utm_source=facebook&utm_campaign=launch&utm_medium=social' });
    expect(snap.utm_source).toBe('facebook');
    expect(snap.utm_campaign).toBe('launch');
    expect(snap.utm_medium).toBe('social');
  });

  it('stores the referrer HOST and never the referring path', () => {
    const snap = buildAttribution({ referrer: 'https://m.facebook.com/groups/private/posts/123?q=secret' });
    expect(snap.referrer_domain).toBe('m.facebook.com');
    expect(JSON.stringify(snap)).not.toContain('private');
    expect(JSON.stringify(snap)).not.toContain('secret');
  });

  it('records the landing path so /demo arrivals are separable from / arrivals', () => {
    expect(buildAttribution({ pathname: '/demo/onboarding' }).landing_path).toBe('/demo/onboarding');
  });

  it('survives a malformed referrer and a malformed query string', () => {
    const snap = buildAttribution({ referrer: 'not a url', search: '?%%%' });
    expect(snap.referrer_domain).toBeUndefined();
    expect(snap.landedAt).toBeTruthy();
  });

  it('caps long utm values so one crafted link cannot bloat every event', () => {
    const snap = buildAttribution({ search: `?utm_campaign=${'x'.repeat(500)}` });
    expect(snap.utm_campaign).toHaveLength(120);
  });

  it('omits utm keys that are absent rather than writing empty strings', () => {
    const snap = buildAttribution({ search: '?utm_source=facebook' });
    expect(snap).not.toHaveProperty('utm_medium');
    expect(snap).not.toHaveProperty('utm_term');
  });
});

describe('vägen in via en delad katalog (adopt-guest-share-link)', () => {
  it('badgens ?ref=share&sid= blir via + share_id', () => {
    const snap = buildAttribution({ search: '?ref=share&sid=Goatlane-x7k2m9q4bn3r', now: 'T' });
    expect(snap.via).toBe('share');
    expect(snap.share_id).toBe('goatlane-x7k2m9q4bn3r');
  });
  it('okänd ref och farliga tecken bärs inte med', () => {
    expect(buildAttribution({ search: '?ref=evil&sid=x', now: 'T' }).via).toBeUndefined();
    expect(buildAttribution({ search: '?ref=owner&sid=<script>a', now: 'T' }).share_id).toBe('scripta');
  });
});

describe('readAttribution', () => {
  beforeEach(() => { localStorage.clear(); });

  it('reads back what was stored', () => {
    localStorage.setItem('pl-attr', JSON.stringify({ utm_source: 'facebook' }));
    expect(readAttribution().utm_source).toBe('facebook');
  });

  it('returns an empty object when nothing is stored', () => {
    expect(readAttribution()).toEqual({});
  });

  it('returns an empty object rather than crashing on corrupt json', () => {
    localStorage.setItem('pl-attr', '{not json');
    expect(readAttribution()).toEqual({});
  });
});

describe('mergeAttribution: delningsvägen vinner även för en återkommande besökare', () => {
  it('en tidigare Facebook-besökare som klickar badgen räknas via share', async () => {
    const { mergeAttribution } = await import('../../src/lib/attribution');
    const stored = buildAttribution({ search: '?utm_source=facebook', now: 'A' });
    const fresh = buildAttribution({ search: '?ref=share&sid=maja-abc', now: 'B' });
    const out = mergeAttribution(stored, fresh);
    expect(out.utm_source).toBe('facebook');
    expect(out.landedAt).toBe('A');
    expect(out.via).toBe('share');
    expect(out.share_id).toBe('maja-abc');
    expect(out.viaAt).toBe('B');
  });
  it('första länken vinner, och ett vanligt besök ändrar ingenting', async () => {
    const { mergeAttribution } = await import('../../src/lib/attribution');
    const first = buildAttribution({ search: '?ref=share&sid=one', now: 'A' });
    expect(mergeAttribution(first, buildAttribution({ search: '?ref=share&sid=two', now: 'B' }))).toBe(first);
    const plain = buildAttribution({ now: 'A' });
    expect(mergeAttribution(plain, buildAttribution({ now: 'B' }))).toBe(plain);
  });
});
