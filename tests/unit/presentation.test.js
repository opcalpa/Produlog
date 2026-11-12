import { describe, it, expect } from 'vitest';
import { stripColourWords, customTitle, pageLook, hostOf, mailtoHref, mailHtml, mailText } from '../../src/lib/customizer/presentation.js';

// Kort custom-share-page-sells (Calle 2026-11-12): a red custom shoe went out titled "Tour Classic White/Navy".
describe('the sales page title', () => {
  it('drops trailing colour words, keeps the product', () => {
    expect(stripColourWords('Tour Classic White/Navy')).toBe('Tour Classic');
    expect(stripColourWords('Tour Classic white navy')).toBe('Tour Classic');
    expect(stripColourWords('Tour Classic')).toBe('Tour Classic');
    expect(stripColourWords('Navy')).toBe('Navy'); // never empty
  });
  it('product × customer, or just one of them', () => {
    expect(customTitle('Tour Classic White/Navy', 'Djursholms Golfklubb')).toBe('Tour Classic × Djursholms Golfklubb');
    expect(customTitle('Tour Classic', '')).toBe('Tour Classic');
    expect(customTitle('', 'Djursholms Golfklubb')).toBe('Djursholms Golfklubb');
  });
});

describe('the page follows the brand', () => {
  it('the page wears what the catalog renders, never the palette list (the placeholder painted it #1a1a2e)', () => {
    expect(pageLook({ catalogBgColor: '#000000', cellColor: '#ffffff' }).paper).toBe('#000000');
    expect(pageLook({ catalogBgColor: '#ffffff' }).paper).toBe('#ffffff');
    expect(pageLook({}).paper).toBe('#ffffff'); // Calle: "Vit får bli default fallback"
  });
  it('a chosen heading font goes, the system default does not', () => {
    expect(pageLook({ headerFontFamily: 'Montserrat' }).font).toBe('Montserrat');
    expect(pageLook({ headerFontFamily: 'Arial' }).font).toBe('');
  });
  it('the website as a short host', () => {
    expect(hostOf('https://www.goatlane.com/sv')).toBe('goatlane.com');
    expect(hostOf('goatlane.com')).toBe('goatlane.com');
    expect(hostOf('')).toBe('');
  });
});

describe('the link in the sender\'s own mail', () => {
  const p = { title: 'Tour Classic × Djursholms GK', message: 'Hej Gustav!\nHär är skon.', url: 'https://getprodulog.com/share/abc', imageUrl: 'https://getprodulog.com/share-image/abc' };
  it('mailto has the title as subject and the message + link as body', () => {
    const h = mailtoHref(p);
    expect(h.startsWith('mailto:?subject=Tour%20Classic')).toBe(true);
    expect(decodeURIComponent(h.split('body=')[1])).toBe('Hej Gustav!\nHär är skon.\n\nhttps://getprodulog.com/share/abc');
  });
  it('the pasted block has the picture as a public address linking to the page, and escapes text', () => {
    const html = mailHtml({ ...p, message: '<b>hej</b>' });
    expect(html).toContain('<img src="https://getprodulog.com/share-image/abc"');
    expect(html).toContain('<a href="https://getprodulog.com/share/abc">');
    expect(html).toContain('&lt;b&gt;hej&lt;/b&gt;');
    expect(mailText(p)).toContain('https://getprodulog.com/share/abc');
  });
});

// Kort share-page-swatches-you-choose (Calle 2026-11-12): "Area 1" stod på säljsidan bredvid "Cap Toe · Patent (glossy)".
import { isPlaceholderZoneName, swatchChoices, pageSwatches } from '../../src/lib/customizer/presentation.js';
describe('the swatches the sales page shows', () => {
  const words = ['Yta', 'Area'];
  it('knows the studio’s own names in either language', () => {
    expect(isPlaceholderZoneName('Area 1', words)).toBe(true);
    expect(isPlaceholderZoneName('yta 12', words)).toBe(true);
    expect(isPlaceholderZoneName('', words)).toBe(true);
    expect(isPlaceholderZoneName('Cap Toe', words)).toBe(false);
    expect(isPlaceholderZoneName('Djursholms GK Brand Red', words)).toBe(false);
    expect(isPlaceholderZoneName('Panel 2', words)).toBe(false); // the seller's own numbering is theirs
  });
  const zones = { a: { name: 'Area 1' }, b: { name: 'Cap Toe', finish: 'patent' }, c: { name: 'Heel', finish: 'patent' } };
  const layers = [
    { kind: 'color', zone: 'a', color: '#ff0000' },
    { kind: 'color', zone: 'b', color: '#880000' },
    { kind: 'color', zone: 'b', color: '#000000' }, // second fill on the same part: one swatch
    { kind: 'logo', zone: 'c' },
    { kind: 'color', zone: 'c', color: '#880000' },
    { kind: 'color', zone: 'd', color: '#111111', hidden: true },
  ];
  const opts = { zoneOf: (id) => zones[id], productId: 'product', productName: 'Whole product', finishName: (f) => ({ patent: 'Patent leather (glossy)' }[f]), words };
  it('lists every coloured part once, and marks the unnamed one', () => {
    const c = swatchChoices(layers, opts);
    expect(c.map((x) => x.zone)).toEqual(['a', 'b', 'c']);
    expect(c[0].unnamed).toBe(true);
    expect(c[1]).toMatchObject({ hex: '#880000', name: 'Cap Toe', material: 'Patent leather (glossy)', unnamed: false });
  });
  it('the page gets the named, not crossed out', () => {
    expect(pageSwatches(swatchChoices(layers, opts)).map((x) => x.name)).toEqual(['Cap Toe', 'Heel']);
    expect(pageSwatches(swatchChoices(layers, { ...opts, hidden: ['c'] })).map((x) => x.name)).toEqual(['Cap Toe']);
  });
  it('the whole product is always named', () => {
    const c = swatchChoices([{ kind: 'color', zone: 'product', color: '#fff' }], opts);
    expect(c[0]).toMatchObject({ name: 'Whole product', unnamed: false });
  });
});
