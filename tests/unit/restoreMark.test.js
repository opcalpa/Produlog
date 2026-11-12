// Kort custom-polish-one-mark (Calle 2026-11-12): the AI drew the crest a little larger; putting
// back only our ink left the AI's ring around ours. The footprint takes ours.
import { describe, it, expect } from 'vitest';
import { restoreMark, markSurface } from '../../src/lib/customizer/paint.js';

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

  // Kort custom-mark-patch-stays-on-its-part (Calle 2026-11-12, mätt: green 157 where the AI had 18):
  // our sketch has an unpainted 2 px gap between two red areas 26 px from the mark's centre.
  it('the patch never carries our gap between two areas into the AI picture', () => {
    const gap = (x) => x === 126 || x === 127;
    const oursGap = img((x, y) => (inDisc(x, y, 20) ? white : gap(x) ? white : red));
    const theirsSmooth = img((x, y) => (inDisc(x, y, 20) ? white : [190, 18, 28]));
    const areaA = new Uint8Array(W * H).map((_, p) => (p % W < 126 ? 255 : 0));
    const areaB = new Uint8Array(W * H).map((_, p) => (p % W > 127 ? 255 : 0));
    const within = markSurface([areaA, areaB], ink, W, H);
    // Kort custom-mark-patch-keeps-the-ai-leather: the AI's leather is kept pixel by pixel, so even
    // without `within` our gap does not come through any more (it measured green 157 before).
    const before = restoreMark(oursGap, theirsSmooth, ink).image;
    expect(px(before, 126, 100)).toEqual(px(theirsSmooth, 126, 100));
    const { image } = restoreMark(oursGap, theirsSmooth, ink, { within });
    for (const x of [125, 126, 127, 128, 130]) expect(px(image, x, 100)).toEqual(px(theirsSmooth, x, 100));
    expect(px(image, 100, 100)[1]).toBeGreaterThan(200); // our mark stays
    expect(px(image, 100 + 23, 100)[1]).toBeLessThan(60); // the AI's own ring still goes, on the mark's own area
  });
  it('ink across two areas is still all ours; no areas means no limit', () => {
    const areaA = new Uint8Array(W * H).map((_, p) => (p % W < 100 ? 255 : 0));
    const areaB = new Uint8Array(W * H).map((_, p) => (p % W >= 100 ? 255 : 0));
    const within = markSurface([areaA, areaB], ink, W, H);
    const { image } = restoreMark(ours, theirs, ink, { within });
    expect(px(image, 110, 100)[1]).toBeGreaterThan(200);
    expect(px(image, 90, 100)[1]).toBeGreaterThan(200);
    expect(markSurface([], ink, W, H).every((v) => v === 255)).toBe(true);
  });

  // Kort custom-mark-patch-keeps-the-ai-leather (Calle 2026-11-12: "en svag fyrkantig linje runt"):
  // grained AI leather and an AI mark drawn larger. Outside the AI's mark every pixel is the AI's,
  // so no edge can show; the AI's mark is gone; our ink is ours.
  it('no square: the AI leather around the mark stays the AI\'s own, grain and all', () => {
    let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const grain = new Float32Array(W * H).map(() => (rnd() - 0.5) * 18);
    const leather = (x, y) => { const g = grain[y * W + x]; return [190 + g, 18 + g * 0.3, 28 + g * 0.3]; };
    const theirsGrain = img((x, y) => (inDisc(x, y, 26) ? white : leather(x, y)));
    const oursFlat = img((x, y) => (inDisc(x, y, 20) ? white : red));
    const { image } = restoreMark(oursFlat, theirsGrain, ink);
    // The four corners of what used to be a square reach, and the ring just outside the AI's mark.
    for (const [x, y] of [[100 + 27, 100 + 27], [100 - 27, 100 - 27], [100 + 30, 100], [100, 100 - 30], [100 + 19, 100 + 22]]) {
      if (inDisc(x, y, 26)) continue;
      expect(px(image, x, y)).toEqual(px(theirsGrain, x, y));
    }
    expect(px(image, 100 + 23, 100)[1]).toBeLessThan(80); // the AI's larger white mark is gone
    expect(px(image, 100, 100)[1]).toBeGreaterThan(200); // our white mark stays
  });
});
