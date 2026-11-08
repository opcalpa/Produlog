import { describe, it, expect } from 'vitest';
import { handlesOf, handleAt, scaleFromCorner, rotateFromKnob, cursorFor } from '../../src/lib/transformGesture.js';

describe('transformGesture (custom-logo-transform-handles)', () => {
  const box = { cx: 100, cy: 100, w: 80, h: 40, rotation: 0 };
  it('places four corners and a knob above the top edge', () => {
    const h = handlesOf(box, 20);
    expect(h.find((p) => p.id === 'nw')).toMatchObject({ x: 60, y: 80 });
    expect(h.find((p) => p.id === 'se')).toMatchObject({ x: 140, y: 120 });
    expect(h.find((p) => p.id === 'rot')).toMatchObject({ x: 100, y: 60 });
  });
  it('turns the handles with the object', () => {
    const h = handlesOf({ ...box, rotation: 90 }, 20);
    const rot = h.find((p) => p.id === 'rot');
    expect(rot.x).toBeCloseTo(140); expect(rot.y).toBeCloseTo(100);
  });
  it('finds the handle under the pointer, the knob first', () => {
    const h = handlesOf(box, 20);
    expect(handleAt(h, 61, 81, 5).id).toBe('nw');
    expect(handleAt(h, 100, 100, 5)).toBeNull();
  });
  it('a corner dragged twice as far from the centre doubles the width, never below the minimum', () => {
    expect(scaleFromCorner(box, [140, 120], [180, 140])).toBeCloseTo(160);
    expect(scaleFromCorner(box, [140, 120], [100, 100])).toBe(8);
  });
  it('the knob turns by the angle around the centre, Shift snaps to 15°', () => {
    expect(rotateFromKnob(box, [100, 60], [140, 100])).toBe(90);
    expect(rotateFromKnob(box, [100, 60], [139, 95], 15)).toBe(90);
    expect(rotateFromKnob({ ...box, rotation: 170 }, [100, 60], [140, 100])).toBe(-100);
  });
  it('the resize cursor follows the turn', () => {
    expect(cursorFor('nw', 0)).toBe('nwse-resize');
    expect(cursorFor('nw', 90)).toBe('nesw-resize');
    expect(cursorFor('rot', 30)).toBe('grab');
  });
});
