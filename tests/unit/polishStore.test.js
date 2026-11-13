import { describe, it, expect } from 'vitest';
import { toStored } from '../../src/lib/customizer/polishStore.js';

describe('toStored', () => {
  it('keeps a picture and its facts, never the design behind it', () => {
    const r = toStored({ id: 2, n: 2, thumb: 't', key: 'k', src: 'data:image/jpeg;base64,AA', recipe: { layers: [1] }, frame: null, warn: true, marks: [{}] });
    expect(r).toMatchObject({ id: 2, n: 2, key: 'k', src: 'data:image/jpeg;base64,AA', warn: true });
    expect(r).not.toHaveProperty('recipe');
    expect(r).not.toHaveProperty('marks');
  });
  it('nothing to keep without a picture', () => {
    expect(toStored({ id: 1 })).toBeNull();
    expect(toStored(null)).toBeNull();
  });
});

// Kort custom-ai-pictures-belong-to-the-brand (Calle 2026-11-13): a guest saw a picture made while signed in.
import { polishScope, polishOwnerKey } from '../../src/lib/customizer/polishStore.js';
describe('whose drawer the AI pictures are in', () => {
  it('a brand keeps its own, a demo brand its own, a bare guest its own', () => {
    expect(polishScope(false, { prefix: 'ws-team1-' })).toBe('ws-team1-');
    expect(polishScope(true, { prefix: 'ws-guestabc-' })).toBe('ws-guestabc-');
    expect(polishScope(true, { prefix: '', demoBrand: 'maja' })).toBe('demo-maja');
    expect(polishScope(true, { prefix: '', demoBrand: 'nordbrenn' })).toBe('demo-nordbrenn');
    expect(polishScope(true, { prefix: '', demoBrand: '' })).toBe('demo-guest');
  });
  it('never the old shared key', () => {
    for (const scope of ['ws-team1-', 'demo-maja', 'demo-guest']) expect(polishOwnerKey(scope, 'studio')).not.toBe('studio');
  });
});
