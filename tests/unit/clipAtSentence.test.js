import { describe, it, expect } from 'vitest';
import { clipAtSentence } from '../../functions/api/site-story.js';
import { clipAtSentence as clipEdge } from '../../supabase/functions/_shared/storeCrawl.js';

// Kort `story-cut-midword-and-contact-all`: Drakenberg-texten slutade
// "…capture these moments and ma" = exakt 1200 tecken.
const sentence = 'We make bags from leather that ages well and lasts for years. ';

describe.each([['site-story', clipAtSentence], ['storeCrawl', clipEdge]])('clipAtSentence (%s)', (_, clip) => {
  it('en kort text lämnas orörd', () => {
    expect(clip('Hej. Kort text.', 1200)).toBe('Hej. Kort text.');
  });

  it('en text på 1300 tecken slutar på en hel mening, inom taket', () => {
    const text = sentence.repeat(21) + 'And so we want to capture these moments and make them last.';
    expect(text.length).toBeGreaterThan(1300);
    const out = clip(text, 1200);
    expect(out.length).toBeLessThanOrEqual(1200);
    expect(out.endsWith('years.')).toBe(true);
  });

  it('meningen som slutar exakt på taket behålls', () => {
    const out = clip('Aaaa bbbb cccc. Dddd eeee.', 15);
    expect(out).toBe('Aaaa bbbb cccc.');
  });

  it('utan meningsgräns klipps vid sista hela ordet med …', () => {
    const out = clip('word '.repeat(300), 1200);
    expect(out.endsWith('word…')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(1201);
  });

  it('stycken behålls, och citattecken efter punkten följer med', () => {
    const text = `${'Första stycket är här. '.repeat(10)}\n\n"Vi tror på hantverk."\n\n${'x '.repeat(800)}`;
    expect(clip(text, 400).endsWith('"Vi tror på hantverk."')).toBe(true);
  });
});
