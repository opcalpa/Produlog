import { describe, it, expect } from 'vitest';
import { splitUrlList } from '../../src/lib/urlList';
import { imageUrlsOf } from '../../src/components/table/cellDisplay';

describe('splitUrlList — en bildcell med flera adresser', () => {
  it('klipper inte en Cloudflare-bildadress vid kommat i sökvägen (byredo 2026-11-04)', () => {
    const cf = 'https://www.byredo.com/cdn-cgi/image/format=auto,width=800/media/a.jpg';
    expect(splitUrlList(cf)).toEqual([cf]);
    expect(imageUrlsOf(`${cf}, https://x.com/b.jpg`)).toEqual([cf, 'https://x.com/b.jpg']);
  });
  it('delar vanliga listor med och utan mellanslag', () => {
    expect(splitUrlList('https://a.se/1.jpg,https://a.se/2.jpg')).toEqual(['https://a.se/1.jpg', 'https://a.se/2.jpg']);
    expect(splitUrlList('https://a.se/1.jpg , https://a.se/2.jpg')).toEqual(['https://a.se/1.jpg', 'https://a.se/2.jpg']);
    expect(splitUrlList('https://a.se/1.jpg https://a.se/2.jpg')).toEqual(['https://a.se/1.jpg', 'https://a.se/2.jpg']);
  });
  it('håller ihop en data-URI när den tillåts, och släpper den annars', () => {
    const d = 'data:image/png;base64,iVBORw0KGgo=';
    expect(splitUrlList(`${d}, https://a.se/2.jpg`, { allowData: true })).toEqual([d, 'https://a.se/2.jpg']);
    expect(splitUrlList(d)).toEqual([]);
  });
  it('tomt och icke-text ger tom lista', () => {
    expect(splitUrlList('')).toEqual([]);
    expect(splitUrlList(null)).toEqual([]);
  });
});
