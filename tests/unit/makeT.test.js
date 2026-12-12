import { describe, it, expect } from 'vitest';
import { makeT } from '../../src/i18n/useI18n';

describe('makeT: översättningen useT minns per språk', () => {
  it('slår upp på språket, faller tillbaka på engelska och sedan på nyckeln', () => {
    const sv = makeT('sv');
    expect(sv('wsHideNamed', 'Pris')).toBe('Dölj Pris');
    expect(makeT('xx')('wsHideNamed', 'Price')).toBe('Hide Price');
    expect(sv('finns-inte')).toBe('finns-inte');
  });
});
