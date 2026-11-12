// Kort custom-polish-one-mark (Calle 2026-11-12): the AI drew the crest a little larger; putting
// back only our ink left the AI's ring around ours. The footprint takes ours.
import { describe, it, expect } from 'vitest';
import { restoreMark } from '../../src/lib/customizer/paint.js';

const W = 200; const H = 200;
const img = (fn) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b] = fn(x, y); const i = (y * W + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } return { width: W, height: H, data: d }; };
const red = [200, 20, 30]; const white = [245, 245, 245];
const inDisc = (x, y, r) => Math.hypot(x - 100, y - 100) <= r;

describe('restoreMark', () => {
  // Ours: a small white mark (r 20) on red. The AI: the same mark drawn larger (r 28).
  const ours = img((x, y) => (inDisc(x, y, 20) ? white : red));
  const theirs = img((x, y) => (inDisc(x, y, 28) ? white : red));
  const ink = new Uint8Array(W * H).map((_, p) => (inDisc(p % W, Math.floor(p / W), 20) ? 255 : 0));
  const px = (im, x, y) => Array.from(im.data.slice((y * W + x) * 4, (y * W + x) * 4 + 3));

  it('the AI mark outside ours is gone: red where the AI drew its larger ring', () => {
    const { image } = restoreMark(ours, theirs, ink);
    const [r, g] = px(image, 100 + 24, 100);
    expect(r).toBeGreaterThan(150); expect(g).toBeLessThan(90);
  });
  it('our mark stays white, and far away the AI picture is untouched', () => {
    const { image } = restoreMark(ours, theirs, ink);
    expect(px(image, 100, 100)[1]).toBeGreaterThan(200);
    expect(px(image, 5, 5)).toEqual(px(theirs, 5, 5));
  });
  it('around the mark the material takes the AI colour, not our flatter one (no light square)', () => {
    const oursLight = img((x, y) => (inDisc(x, y, 20) ? white : [225, 60, 70]));
    const theirsDark = img((x, y) => (inDisc(x, y, 28) ? white : [180, 12, 24]));
    const { image } = restoreMark(oursLight, theirsDark, ink);
    const [r, g, b] = px(image, 100 + 24, 100);
    expect(Math.abs(r - 180)).toBeLessThan(16); expect(Math.abs(g - 12)).toBeLessThan(16); expect(Math.abs(b - 24)).toBeLessThan(16);
    expect(px(image, 100, 100)[1]).toBeGreaterThan(200); // our white mark stays white
  });
  it('no ink, nothing changes', () => {
    const { image } = restoreMark(ours, theirs, new Uint8Array(W * H));
    expect(image).toBe(theirs);
  });
});
