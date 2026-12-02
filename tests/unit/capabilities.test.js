import { describe, it, expect } from 'vitest';
import { pickCapability, CAPABILITIES, SLOTS, capabilityById } from '../../src/lib/capabilities';

// The register decides what a user is told about, and when. Two failure modes
// matter: telling them nothing (the store-URL import sat invisible for a day),
// and telling them everything at once (a column of tips is noise, not help).
// These tests pin both edges, plus the smell rules that keep it from nagging.

const never = () => false;
const always = () => true;

const base = {
  rows: 0,
  designTouched: false,
  hasLogo: false,
  websiteUrl: '',
  userTemplates: 0,
  milestones: {},
  onCatalog: false,
  fieldDragSupported: true,
};

describe('capability register', () => {
  it('every entry answers the four PLG questions', () => {
    CAPABILITIES.forEach((c) => {
      expect(c.id, 'id').toBeTruthy();
      expect(Object.values(SLOTS), `slot of ${c.id}`).toContain(c.slot);
      expect(typeof c.when, `when of ${c.id}`).toBe('function');
      expect(c.labelKey, `label of ${c.id}`).toBeTruthy();
      expect(c.gestureKey, `gesture of ${c.id}`).toBeTruthy();
    });
  });

  it('ids are unique — two entries would fight over the same memory', () => {
    const ids = CAPABILITIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('offers the shop-URL import on an empty table', () => {
    const cap = pickCapability(SLOTS.EMPTY_TABLE, base, never);
    expect(cap?.id).toBe('paste-shop-url');
  });

  it('stops offering it once products are in', () => {
    expect(pickCapability(SLOTS.EMPTY_TABLE, { ...base, rows: 12 }, never)).toBeNull();
  });

  it('returns only ONE card even when several are eligible', () => {
    const signals = { ...base, rows: 10, designTouched: true, onCatalog: true };
    const cap = pickCapability(SLOTS.CATALOG_IDLE, signals, never);
    expect(cap).not.toBeNull();
    expect(Array.isArray(cap)).toBe(false);
  });

  it('ranks the share link above the field-drag tip — it is the viral loop', () => {
    const signals = { ...base, rows: 10, designTouched: true, onCatalog: true };
    expect(pickCapability(SLOTS.CATALOG_IDLE, signals, never).id).toBe('share-link');
  });

  it('falls through to the next card once the top one is quiet', () => {
    const signals = { ...base, rows: 10, designTouched: true, onCatalog: true };
    const quiet = (id) => id === 'share-link';
    expect(pickCapability(SLOTS.CATALOG_IDLE, signals, quiet).id).toBe('drag-field');
  });

  it('stops offering the share link after the first share', () => {
    const signals = { ...base, rows: 10, designTouched: true, onCatalog: true, milestones: { firstShareAt: 'x' } };
    expect(pickCapability(SLOTS.CATALOG_IDLE, signals, never).id).not.toBe('share-link');
  });

  it('offers the logo fetch only when a website is known and no logo is set', () => {
    const withSite = { ...base, rows: 5, websiteUrl: 'nopong.com' };
    const quietBuild = (id) => id === 'build-catalog';
    expect(pickCapability(SLOTS.AFTER_IMPORT, withSite, quietBuild).id).toBe('fetch-logo');
    expect(pickCapability(SLOTS.AFTER_IMPORT, { ...withSite, hasLogo: true }, quietBuild)).toBeNull();
  });

  it('shows nothing at all when everything is quiet', () => {
    expect(pickCapability(SLOTS.EMPTY_TABLE, base, always)).toBeNull();
  });

  it('a throwing predicate hides that card instead of breaking the surface', () => {
    const broken = { ...base };
    Object.defineProperty(broken, 'rows', { get() { throw new Error('boom'); } });
    expect(() => pickCapability(SLOTS.EMPTY_TABLE, broken, never)).not.toThrow();
    expect(pickCapability(SLOTS.EMPTY_TABLE, broken, never)).toBeNull();
  });

  it('stays silent about field-drag on a renderer that has no field order', () => {
    // Editorial puts name/price/description in fixed slots — the composition IS
    // the design there, so the gesture does not exist and must not be offered.
    const editorial = { ...base, rows: 10, designTouched: true, onCatalog: true, fieldDragSupported: false };
    const quietShare = (id) => id === 'share-link';
    expect(pickCapability(SLOTS.CATALOG_IDLE, editorial, quietShare)?.id).not.toBe('drag-field');
  });

  it('capabilityById finds a real entry and tolerates a stale id', () => {
    expect(capabilityById('paste-shop-url')?.slot).toBe(SLOTS.EMPTY_TABLE);
    expect(capabilityById('nope')).toBeNull();
  });
});

describe('fill-from-spreadsheet — golvets löfte hålls i katalogen (Calle 2026-11-03)', () => {
  const floor = { count: 12, total: 60, chapter: 'Alla Förlovningsringar', host: 'vanbruun.com' };
  const onCat = { ...base, rows: 12, onCatalog: true, designTouched: true, floorImport: floor };

  it('går före varje annat katalogtips när katalogen kom ur golvet', () => {
    const cap = pickCapability(SLOTS.CATALOG_IDLE, onCat, never);
    expect(cap.id).toBe('fill-from-spreadsheet');
    expect(cap.labelArgs(onCat)).toEqual([12, 60]);
  });

  it('tystnar av sig själv när kalkylarket kommit in (tabellen växte)', () => {
    expect(pickCapability(SLOTS.CATALOG_IDLE, { ...onCat, rows: 60 }, never)?.id).not.toBe('fill-from-spreadsheet');
  });

  it('visas aldrig för en import som inte kom ur golvet, eller när golvet tog allt', () => {
    expect(pickCapability(SLOTS.CATALOG_IDLE, { ...onCat, floorImport: null }, never)?.id).not.toBe('fill-from-spreadsheet');
    expect(pickCapability(SLOTS.CATALOG_IDLE, { ...onCat, floorImport: { ...floor, total: 12 } }, never)?.id).not.toBe('fill-from-spreadsheet');
  });
});

// Kort fresh-start-images-reflektion (dom 2026-12-02): katalogen säger till när
// minst hälften saknar bild, går före versaltipset, och erbjuder tabellen bara
// när katalogen inte redan är en.
describe('catalog-missing-images', () => {
  const onCat = { ...base, rows: 10, onCatalog: true, namesUppercase: true, productsTotal: 10 };
  it('tar tipsplatsen när minst hälften saknar bild', () => {
    expect(pickCapability(SLOTS.CATALOG_IDLE, { ...onCat, productsMissingImage: 5 }, never)?.id).toBe('catalog-missing-images');
    expect(pickCapability(SLOTS.CATALOG_IDLE, { ...onCat, productsMissingImage: 4 }, never)?.id).not.toBe('catalog-missing-images');
  });
  it('säger antalet, och tabellknappen bara när upplägget inte redan är tabell', () => {
    const c = capabilityById('catalog-missing-images');
    expect(c.labelArgs({ productsMissingImage: 10 })).toEqual(['10']);
    expect(c.alt.when({ layoutIsTable: false })).toBe(true);
    expect(c.alt.when({ layoutIsTable: true })).toBe(false);
  });
});
