// Resize and rotate an object straight on the picture (kort custom-logo-transform-handles).
// Same gesture as the catalog's cover frame: corners scale around the centre and
// keep the proportion, the knob above the top edge turns the object. Pure maths
// in the picture's own pixels, so the studio (canvas) and tests share it.

const rad = (d) => (d * Math.PI) / 180;

/**
 * The handles of a w×h box centred on (cx, cy), turned `rotation` degrees.
 * `knob` is how far above the top edge the turn handle sits (picture px).
 * @returns {{ id: 'nw'|'ne'|'se'|'sw'|'rot', x: number, y: number }[]}
 */
export function handlesOf({ cx, cy, w, h, rotation = 0 }, knob = 24) {
  const c = Math.cos(rad(rotation)); const s = Math.sin(rad(rotation));
  const at = (u, v) => ({ x: cx + u * c - v * s, y: cy + u * s + v * c });
  return [
    { id: 'nw', ...at(-w / 2, -h / 2) },
    { id: 'ne', ...at(w / 2, -h / 2) },
    { id: 'se', ...at(w / 2, h / 2) },
    { id: 'sw', ...at(-w / 2, h / 2) },
    { id: 'rot', ...at(0, -h / 2 - knob) },
  ];
}

/** The handle within `r` px of (x, y), the turn knob first. */
export function handleAt(handles, x, y, r) {
  const order = [...handles].sort((a, b) => (a.id === 'rot' ? -1 : b.id === 'rot' ? 1 : 0));
  return order.find((p) => Math.hypot(p.x - x, p.y - y) <= r) || null;
}

/**
 * A corner dragged from `start` to `now`: the new width, scaled around the centre
 * so the proportion stays. Never below `min`.
 */
export function scaleFromCorner({ cx, cy, w }, start, now, min = 8) {
  const d0 = Math.hypot(start[0] - cx, start[1] - cy);
  if (!d0) return w;
  return Math.max(min, w * (Math.hypot(now[0] - cx, now[1] - cy) / d0));
}

/**
 * The knob dragged from `start` to `now`: the new rotation in degrees, in
 * (-180, 180]. `snap` (e.g. 15 with Shift) rounds to steps.
 */
export function rotateFromKnob({ cx, cy, rotation = 0 }, start, now, snap = 0) {
  const a0 = Math.atan2(start[1] - cy, start[0] - cx);
  const a1 = Math.atan2(now[1] - cy, now[0] - cx);
  let deg = rotation + ((a1 - a0) * 180) / Math.PI;
  if (snap) deg = Math.round(deg / snap) * snap;
  deg = ((((deg + 180) % 360) + 360) % 360) - 180;
  return deg === -180 ? 180 : Math.round(deg * 10) / 10;
}

/** The resize cursor for a corner at this rotation (the arrow follows the turn). */
export function cursorFor(id, rotation = 0) {
  if (id === 'rot') return 'grab';
  const base = id === 'nw' || id === 'se' ? 45 : 135;
  const a = ((((base + rotation) % 180) + 180) % 180);
  return a < 22.5 || a >= 157.5 ? 'ew-resize' : a < 67.5 ? 'nwse-resize' : a < 112.5 ? 'ns-resize' : 'nesw-resize';
}
