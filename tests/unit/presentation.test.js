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
