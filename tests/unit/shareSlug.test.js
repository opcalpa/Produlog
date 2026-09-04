import { describe, it, expect } from 'vitest';
import { brandSlug } from '../../src/lib/shareCatalog';

// Kortet `share-url-carries-the-brand`. Länken är ofta det FÖRSTA mottagaren
// ser av oss — i ett mejl, en Slack-tråd, ett SMS. 14 slumpade tecken ser ut
// som spårningsskräp; butikens namn ser ut som en katalog.

describe('varumärket i delningslänken', () => {
  it('gör butiksnamnet till en läsbar stump', () => {
    expect(brandSlug('Goatlane')).toBe('goatlane');
    expect(brandSlug('Maja Linen Studio')).toBe('maja-linen-studio');
  });

  it('🔑 svenska tecken överlever — å ä ö blir a a o, inte ingenting', () => {
    // Utan NFD-normaliseringen hade "Näsström & Söner" blivit "n-sstr-m-s-ner".
    // De flesta kunderna heter något med å, ä eller ö.
    expect(brandSlug('Näsström & Söner')).toBe('nasstrom-soner');
    expect(brandSlug('Åhléns')).toBe('ahlens');
    expect(brandSlug('Ödmjuk')).toBe('odmjuk');
  });

  it('sveper bort allt som inte hör hemma i en URL', () => {
    expect(brandSlug('  Björk & Co. (AB)  ')).toBe('bjork-co-ab');
    expect(brandSlug('a/b\\c?d#e')).toBe('a-b-c-d-e');
    // Aldrig ett inledande eller avslutande bindestreck — `/share/-goatlane-`
    // ser trasigt ut.
    expect(brandSlug('---Goatlane---')).toBe('goatlane');
  });

  it('kapas utan att lämna ett hängande bindestreck', () => {
    const long = brandSlug('Ett Väldigt Långt Varumärkesnamn Som Aldrig Slutar');
    expect(long.length).toBeLessThanOrEqual(24);
    expect(long.endsWith('-')).toBe(false);
  });

  it('ett namnlöst utrymme ger tom stump — då faller id:t tillbaka på ren slump', () => {
    expect(brandSlug('')).toBe('');
    expect(brandSlug(null)).toBe('');
    expect(brandSlug(undefined)).toBe('');
    expect(brandSlug('   ')).toBe('');
    // Ett namn helt utan latinska tecken får inte ge en stump av bara streck.
    expect(brandSlug('日本語')).toBe('');
  });
});
