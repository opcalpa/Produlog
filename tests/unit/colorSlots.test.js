import { describe, it, expect } from 'vitest';
import { SLOTS, slotColor, resolveFill, isSlot } from '../../src/lib/colorSlots';

// Slot-lagret är det som gör "URL → hela katalogen" möjligt: en form som pekar
// på `accent` följer med när paletten byts, i stället för att frysa en hex vid
// den sekund den skapades. Testerna nedan pinnar den EGENSKAP som gör
// införandet ofarligt — att ingenting befintligt ändras.

const ds = {
  catalogBgColor: '#f5f2ec',
  cellColor: '#23231f',
  headerColor: '#374151',
  accentColor: '#c46a1b',
};

describe('slotColor', () => {
  it('läser de fyra slotarna ur documentStyles', () => {
    expect(slotColor(ds, 'paper')).toBe('#f5f2ec');
    expect(slotColor(ds, 'text')).toBe('#23231f');
    expect(slotColor(ds, 'heading')).toBe('#374151');
    expect(slotColor(ds, 'accent')).toBe('#c46a1b');
  });

  it('faller igenom samma kedja som renderarna redan använder', () => {
    // accentColor saknas i defaultDocumentStyles — den skrivs bara av
    // palettmotorn. Utan accent ska sloten ge det renderarna ändå hade valt.
    expect(slotColor({ groupHeaderColor: '#3730a3', headerColor: '#374151' }, 'accent')).toBe('#3730a3');
    expect(slotColor({ headerColor: '#374151' }, 'accent')).toBe('#374151');
    expect(slotColor({ cellColor: '#222' }, 'heading')).toBe('#222');
  });

  it('ger alltid en färg, även för ett tomt dokument', () => {
    SLOTS.forEach((s) => expect(slotColor({}, s)).toMatch(/^#[0-9a-f]{6}$/i));
  });

  it('svarar null på ett okänt slotnamn i stället för att gissa', () => {
    expect(slotColor(ds, 'brand')).toBeNull();
    expect(isSlot('brand')).toBe(false);
    expect(isSlot('accent')).toBe(true);
  });
});

describe('resolveFill', () => {
  it('en EXPLICIT fill vinner alltid — inget befintligt objekt ändras', () => {
    // Hela säkerheten i övergången ligger här: varje form som finns i dag har
    // en fill, och den ska se exakt likadan ut efter att slotarna införts.
    expect(resolveFill(ds, { fill: '#3B82F6' })).toBe('#3B82F6');
    expect(resolveFill(ds, { fill: '#3B82F6', slot: 'accent' })).toBe('#3B82F6');
  });

  it('en slot-bunden form följer paletten', () => {
    expect(resolveFill(ds, { slot: 'accent' })).toBe('#c46a1b');
    expect(resolveFill({ ...ds, accentColor: '#0f766e' }, { slot: 'accent' })).toBe('#0f766e');
  });

  it('faller tillbaka när varken fill eller slot finns', () => {
    expect(resolveFill(ds, {}, '#3B82F6')).toBe('#3B82F6');
    expect(resolveFill(ds, null, '#3B82F6')).toBe('#3B82F6');
  });
});
