import { describe, it, expect } from 'vitest';
import { brandName, brandLogo } from '../../src/components/workspace/brandDisplay';

// Calle 2026-09-07, två skärmbilder samma sekund: varumärkesmenyn sa
// "GOATLANE" med Majas logga, MANAGE BRANDS sa "Test" med en annan. Samma
// varumärke, två svar — för att ytorna läste olika fält ur samma objekt.
// Testet pinnar ordningen, så en tredje yta inte kan uppfinna en tredje.
const team = { id: 't1', name: 'Test', displayName: 'GOATLANE', logo: 'cloud.png' };

describe('brandDisplay', () => {
  it('aktivt varumärke: live-värdet ur profilen vinner', () => {
    expect(brandName(team, { activeId: 't1', liveName: 'Goatlane AB' })).toBe('Goatlane AB');
    expect(brandLogo(team, { activeId: 't1', liveLogo: 'live.png' })).toBe('live.png');
  });

  it('utan live-värde faller det på molnprofilens namn — ALDRIG på utrymmets etikett', () => {
    expect(brandName(team, { activeId: 't1' })).toBe('GOATLANE');
    expect(brandName(team, { activeId: 'annan' })).toBe('GOATLANE');
  });

  it('etiketten är sista utvägen, inte förstahandsvalet', () => {
    expect(brandName({ id: 't2', name: 'Test' }, { activeId: 't2' })).toBe('Test');
    expect(brandLogo({ id: 't2', name: 'Test' }, { activeId: 't2' })).toBe(null);
  });

  it('ett annat varumärkes live-värde läcker aldrig in', () => {
    // Bara det aktiva varumärkets profil är laddad. Utan id-vakten hade varje
    // rad i listan visat det aktiva varumärkets logga.
    expect(brandName(team, { activeId: 'annan', liveName: 'Goatlane AB' })).toBe('GOATLANE');
    expect(brandLogo(team, { activeId: 'annan', liveLogo: 'live.png' })).toBe('cloud.png');
  });

  it('tål ett tomt varumärke', () => {
    expect(brandName(null, {})).toBe('');
    expect(brandLogo(undefined, {})).toBe(null);
  });
});
