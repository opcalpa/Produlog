import { describe, it, expect, beforeEach } from 'vitest';
import { writeDemoSeedToDisk, demoWorkBelongsTo, demoWorkIsDirty, stashDemoWorkBeforeSwitch, readDemoUndo, applyDemoUndo, signature } from '../../src/lib/demoWork.js';

// Kort demo-says-what-is-kept (UX-ronden 2026-12-07): en omladdning i samma
// demovarumärke tappar inget, och ett byte går att ångra.

const table = { headers: [{ id: 'h' }], rows: [{ id: 'r', cells: ['189 kr'] }], categoryImages: {}, categoryDescriptions: {}, collectionImages: {}, collectionDescriptions: {} };
const profile = { brandName: 'Maja', setField: () => {} };

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe('demovarumärkets arbete', () => {
  it('stämplas när varumärket väljs, och är orört tills något ändras', () => {
    writeDemoSeedToDisk('maja', table, profile);
    expect(demoWorkBelongsTo('maja')).toBe(true);
    expect(demoWorkBelongsTo('nordbrenn')).toBe(false);
    expect(demoWorkIsDirty('maja')).toBe(false);
    expect(JSON.parse(localStorage.getItem('produlog-profile')).setField).toBeUndefined();
  });

  it('är ändrat när tabellen på disk ändrats, eller när katalogen fått varumärkets stämpel', () => {
    writeDemoSeedToDisk('maja', table, profile);
    localStorage.setItem('produlog-data', JSON.stringify({ ...table, rows: [{ id: 'r', cells: ['777 kr'] }] }));
    expect(demoWorkIsDirty('maja')).toBe(true);
    writeDemoSeedToDisk('maja', table, profile);
    localStorage.setItem('produlog-catalog-pages', JSON.stringify({ guestSeedId: 'maja' }));
    expect(demoWorkIsDirty('maja')).toBe(true);
  });

  it('ett byte utan ändringar ger ingen ångra-rad', () => {
    writeDemoSeedToDisk('maja', table, profile);
    expect(stashDemoWorkBeforeSwitch('maja', 'Maja Linen Studio')).toBe(false);
    expect(readDemoUndo()).toBe(null);
  });

  it('ett byte med ändringar går att ångra, och ångra skriver tillbaka arbetet och stämpeln', () => {
    writeDemoSeedToDisk('maja', table, profile);
    const edited = JSON.stringify({ ...table, rows: [{ id: 'r', cells: ['777 kr'] }] });
    localStorage.setItem('produlog-data', edited);
    expect(stashDemoWorkBeforeSwitch('maja', 'Maja Linen Studio')).toBe(true);
    expect(readDemoUndo().label).toBe('Maja Linen Studio');
    // Bytet: nästa varumärke seedas.
    writeDemoSeedToDisk('nordbrenn', { ...table, rows: [] }, { brandName: 'Nordbrenn' });
    expect(applyDemoUndo()).toBe('maja');
    expect(localStorage.getItem('produlog-data')).toBe(edited);
    expect(demoWorkBelongsTo('maja')).toBe(true);
    expect(demoWorkIsDirty('maja')).toBe(true);
    expect(readDemoUndo()).toBe(null);
  });

  it('ångra går inte efter två minuter', () => {
    sessionStorage.setItem('produlog-demo-undo', JSON.stringify({ fromId: 'maja', at: Date.now() - 3 * 60 * 1000, keys: {} }));
    expect(readDemoUndo()).toBe(null);
  });

  it('signaturen skiljer två olika texter', () => {
    expect(signature('a')).not.toBe(signature('b'));
  });
});
