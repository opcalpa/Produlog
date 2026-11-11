// Kort custom-customer-kit-from-url: the site reader offers up to four logos and
// never an icon (mätt 2026-11-11: augustacountryclub.co gave a 24×33 padlock).
import { describe, it, expect } from 'vitest';
import { rankLogoCandidates, bytesToDataUrl, isPhoto } from '../../functions/api/capture-site.js';

describe('rankLogoCandidates', () => {
  it('keeps page order, each picture once, at most four', () => {
    const raw = ['a', 'b', 'a', 'c', 'd', 'e'].map((n) => ({ src: `https://x.se/${n}.png`, from: 'header', rw: 120, rh: 60, nw: 240, nh: 120 }));
    expect(rankLogoCandidates(raw).map((c) => c.src)).toEqual(['a', 'b', 'c', 'd'].map((n) => `https://x.se/${n}.png`));
  });
  it('drops a padlock-sized icon but keeps a small-on-screen logo with a real file', () => {
    const out = rankLogoCandidates([
      { src: 'https://augusta.co/lock.png', from: 'header', rw: 24, rh: 33, nw: 24, nh: 33 },
      { src: 'https://club.se/crest.png', from: 'header', rw: 36, rh: 36, nw: 260, nh: 260 },
      { src: 'https://club.se/tiny.svg', from: 'header', rw: 20, rh: 20 },
      { src: 'data:image/svg+xml;utf8,%3Csvg', from: 'home-svg', rw: 255, rh: 49 },
    ]);
    expect(out.map((c) => c.from)).toEqual(['header', 'home-svg']);
    expect(out[0].src).toContain('crest');
  });
});

describe('bytesToDataUrl', () => {
  it('encodes an image and refuses what is not one', () => {
    expect(bytesToDataUrl(new Uint8Array([1, 2, 3]), 'image/png').dataUrl).toBe('data:image/png;base64,AQID');
    expect(bytesToDataUrl(new Uint8Array([1]), 'text/html').dataUrl).toBe(null);
  });
});

describe('isPhoto', () => {
  it('a large JPEG is a photo, a PNG or SVG logo is not', () => {
    expect(isPhoto('data:image/jpeg;base64,AAA', { nw: 1200, nh: 800 })).toBe(true);
    expect(isPhoto('data:image/jpeg;base64,AAA', { nw: 260, nh: 260 })).toBe(false);
    expect(isPhoto('data:image/png;base64,AAA', { nw: 1200, nh: 800 })).toBe(false);
    expect(isPhoto('data:image/svg+xml;utf8,%3Csvg', {})).toBe(false);
  });
});
