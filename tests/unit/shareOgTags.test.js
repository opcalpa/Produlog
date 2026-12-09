import { describe, it, expect } from 'vitest';
import { esc, safeImage, tagsFor } from '../../functions/share/[id].js';

// share-og-preview (2026-09-03).
//
// OG-fälten lagrades i `shared_catalogs` men serverades ALDRIG — en delad
// katalog visades som en tom ruta i varje chatt. Nu injiceras de. Det testet
// vaktar är inte att taggarna finns, utan de TRE REGLER som avgör om
// injiceringen är säker: en utgången länk får inte läcka sin titel (den kan
// bära ett kundnamn), en lösenordsskyddad länk får aldrig läcka sin BILD
// (bilden ÄR innehållet), och användarskriven text får inte bryta ut ur sitt
// attribut.

const URL_ = 'https://getprodulog.com/share/abcdefghijklmn';
const live = {
  exists: true, expired: false, has_password: false,
  title: 'AW26', og_title: 'AW26 Collection', og_description: 'Åtta plagg',
  og_image: 'https://cdn.example.com/cover.jpg',
};

describe('länkförhandsvisningens tre säkerhetsregler', () => {
  it('en levande, öppen länk får full förhandsvisning med stort kort', () => {
    const t = tagsFor(live, URL_);
    expect(t).toContain('AW26 Collection');
    expect(t).toContain('https://cdn.example.com/cover.jpg');
    expect(t).toContain('summary_large_image');
  });

  it('REGEL 1: en utgången länk läcker varken titel eller bild', () => {
    // Titeln kan innehålla ett kundnamn ("AW26 för Åhléns"). Att fortsätta visa
    // den efter utgång vore en läcka genom en dörr som stängts med flit.
    const t = tagsFor({ ...live, expired: true }, URL_);
    expect(t).not.toContain('AW26');
    expect(t).not.toContain('cdn.example.com');
    expect(t).toContain('made with Produlog');
  });

  it('REGEL 1b: en obefintlig länk ger generiska taggar, inte ett fel', () => {
    for (const meta of [null, undefined, { exists: false }]) {
      const t = tagsFor(meta, URL_);
      expect(t).toContain('made with Produlog');
      expect(t).not.toContain('undefined');
    }
  });

  it('REGEL 2: lösenordsskyddad länk får titel men ALDRIG bild', () => {
    // Bilden är innehållet — att förhandsvisa den hade gjort lösenordet
    // meningslöst.
    const t = tagsFor({ ...live, has_password: true }, URL_);
    expect(t).toContain('AW26 Collection');
    expect(t).not.toContain('cdn.example.com');
    expect(t).toContain('name="twitter:card" content="summary"');
    expect(t).not.toContain('summary_large_image');
  });

  it('REGEL 3: användarskriven titel kan inte bryta ut ur attributet', () => {
    const nasty = '"><script>alert(1)</script><meta x="';
    const t = tagsFor({ ...live, og_title: nasty }, URL_);
    expect(t).not.toContain('<script>');
    expect(t).toContain('&quot;');
    expect(esc(nasty)).not.toContain('<');
  });

  it('bara absoluta https-bilder släpps igenom som og:image', () => {
    expect(safeImage('https://cdn.x.com/a.jpg')).toBe('https://cdn.x.com/a.jpg');
    // data:-URL är värdelös för varje crawler och kan vara megabytes.
    expect(safeImage('data:image/png;base64,AAAA')).toBe('');
    expect(safeImage('/relativ/bild.jpg')).toBe('');
    expect(safeImage('http://osäkert.com/a.jpg')).toBe('');
    expect(safeImage('https://x.com/' + 'a'.repeat(1000))).toBe('');
    expect(safeImage(null)).toBe('');
  });
});

// Mätt 2026-11-12: the live RPC answers `row_exists`, never `exists`; the tags must read it.
import { tagsFor as tagsForLive } from '../../functions/share/[id].js';
import { describe as d2, it as i2, expect as e2 } from 'vitest';
d2('the live meta shape (row_exists)', () => {
  i2('a live link gets its own title and picture', () => {
    const t = tagsForLive({ row_exists: true, expired: false, has_password: false, title: 'Tour for Djursholm', og_image: 'https://getprodulog.com/share-image/abc123' }, 'https://getprodulog.com/share/abc123');
    e2(t).toContain('Tour for Djursholm');
    e2(t).toContain('og:image" content="https://getprodulog.com/share-image/abc123"');
  });
});

import { isShareId } from '../../functions/share/[id].js';
d2('isShareId — båda formerna av delningslänken får förhandsvisning', () => {
  i2('godkänner gästens 14 tecken och varumärkets slug + 12 tecken', () => {
    e2(isShareId('k3m9x2vq7bnr4t')).toBe(true);
    e2(isShareId('maja-linen-studio-aj9rbzg6a0lt')).toBe(true);
    e2(isShareId('goatlane-x7k2m9q4bn3r')).toBe(true);
  });
  i2('släpper inte igenom skräp', () => {
    e2(isShareId('')).toBe(false);
    e2(isShareId('maja-linen-studio')).toBe(false);
    e2(isShareId('-aj9rbzg6a0lt')).toBe(false);
    e2(isShareId('MAJA-aj9rbzg6a0lt')).toBe(false);
    e2(isShareId('a'.repeat(40) + '-aj9rbzg6a0lt')).toBe(false);
  });
});
