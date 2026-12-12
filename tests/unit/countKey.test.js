import { describe, it, expect } from 'vitest';
import { countKey, makeT } from '../../src/i18n/useI18n';

// cowork-plural-status-copy: "Writing 1 missing descriptions" läste slarvigt.
describe('countKey', () => {
  it('ger singularnyckeln för exakt 1, annars pluralnyckeln', () => {
    expect(countKey('assistantFillWorking', 1)).toBe('assistantFillWorkingOne');
    expect(countKey('assistantFillWorking', 0)).toBe('assistantFillWorking');
    expect(countKey('assistantFillWorking', 2)).toBe('assistantFillWorking');
  });

  it('Kaisas fyll-i-rader säger 1 beskrivning i singular på båda språken', () => {
    for (const lang of ['en', 'sv']) {
      const t = makeT(lang);
      for (const key of ['assistantFillWorking', 'assistantFillReview', 'assistantFillApplied']) {
        const one = t(countKey(key, 1), 1, 'Beskrivning');
        expect(one).not.toBe(`${key}One`);
        expect(one).toContain('"Beskrivning"');
        expect(one).not.toMatch(/descriptions|beskrivningar/);
        const many = t(countKey(key, 3), 3, 'Beskrivning');
        expect(many).toMatch(/3 .*(descriptions|beskrivningar)/);
      }
    }
  });
});
