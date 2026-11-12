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
