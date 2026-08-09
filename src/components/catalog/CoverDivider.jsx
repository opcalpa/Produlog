import { useRef, useState, useLayoutEffect } from 'react';

/* Cover / special-page divider as a real form object (not a glyph — the old
   'asterisk' motif rendered a literal asterisk character, which Apple turns into a colour
   emoji). Every variant is a crisp SVG driven by the shared divider style
   (color / thickness / length) from resolveDividerStyle. Add a variant here and
   it shows up in the Inspector's Form picker (DIVIDER_VARIANTS) automatically. */

// Order here is the order shown in the inspector picker.
export const DIVIDER_VARIANTS = [
  { id: 'hairline', label: 'Hairline' },
  { id: 'tapered', label: 'Tapered' },
  { id: 'dot', label: 'Dot' },
  { id: 'beads', label: 'Beads' },
  { id: 'dashed', label: 'Dashed' },
  { id: 'double', label: 'Double' },
  { id: 'diamond', label: 'Diamond' },
];

const VARIANT_IDS = new Set(DIVIDER_VARIANTS.map((v) => v.id));

// "Mark" forms (a discrete shape) lean on the template's saturated accent so
// they read as intentional; "line" forms use the muted rule tone. Mirrors the
// old motifColor-vs-ruleColor split so the redesign keeps the same taste.
const ACCENT_FORMS = new Set(['dot', 'beads', 'diamond']);
export function dividerColorFor(variant, ruleColor, motifColor) {
  return ACCENT_FORMS.has(normalizeDividerVariant(variant)) ? motifColor : ruleColor;
}

// Map legacy coverAccent values (and anything unknown) to a current variant so
// old catalogs / templates keep working: rule → hairline, asterisk → tapered.
export function normalizeDividerVariant(v) {
  if (v === 'rule') return 'hairline';
  if (v === 'asterisk') return 'tapered';
  return VARIANT_IDS.has(v) ? v : 'hairline';
}

// Each variant returns { h, children } — its tight box height + SVG markup —
// so the divider never reserves more vertical space than the form needs.
function build(variant, color, t, L) {
  const th = Math.max(t, 1);
  switch (variant) {
    case 'tapered': {
      const H = Math.max(t * 3, 6);
      const m = H / 2;
      return { h: H, children: <path d={`M0 ${m} Q ${L / 2} 0 ${L} ${m} Q ${L / 2} ${H} 0 ${m} Z`} fill={color} /> };
    }
    case 'dot': {
      const r = Math.max(t * 1.8, 4);
      return { h: r * 2, children: <circle cx={L / 2} cy={r} r={r} fill={color} /> };
    }
    case 'beads': {
      const r = Math.max(t * 1.05, 3);
      const g = r * 4;
      const cy = r;
      return { h: r * 2, children: <>
        <circle cx={L / 2 - g} cy={cy} r={r} fill={color} />
        <circle cx={L / 2} cy={cy} r={r} fill={color} />
        <circle cx={L / 2 + g} cy={cy} r={r} fill={color} />
      </> };
    }
    case 'dashed': {
      const m = th / 2;
      return { h: th, children: <line x1={0} y1={m} x2={L} y2={m} stroke={color} strokeWidth={th} strokeLinecap="butt" strokeDasharray={`${Math.max(t * 3.5, 7)} ${Math.max(t * 2.4, 5)}`} /> };
    }
    case 'double': {
      const lt = Math.max(t * 0.5, 1);
      const gap = Math.max(t * 2.2, 5);
      const H = lt * 2 + gap;
      return { h: H, children: <>
        <rect x={0} y={0} width={L} height={lt} fill={color} />
        <rect x={0} y={lt + gap} width={L} height={lt} fill={color} />
      </> };
    }
    case 'diamond': {
      const lt = Math.max(t * 0.7, 1);
      const d = Math.max(t * 3, 9);
      const H = Math.max(d, lt);
      const m = H / 2;
      const cx = L / 2;
      const seg = Math.max(cx - d - 6, 0);
      return { h: H, children: <>
        <rect x={0} y={m - lt / 2} width={seg} height={lt} fill={color} />
        <rect x={cx + d + 6} y={m - lt / 2} width={seg} height={lt} fill={color} />
        <rect x={cx - d / 2} y={m - d / 2} width={d} height={d} fill={color} transform={`rotate(45 ${cx} ${m})`} />
      </> };
    }
    case 'hairline':
    default:
      return { h: th, children: <rect x={0} y={0} width={L} height={th} rx={th / 2} fill={color} /> };
  }
}

export default function CoverDivider({ variant = 'hairline', color = 'currentColor', thickness = 2, length = 54, fullWidth = false, style }) {
  const v = normalizeDividerVariant(variant);
  // fullWidth: measure the container and render at that pixel width, so line
  // forms stretch edge-to-edge while marks (dot/beads/diamond) stay centred —
  // lets the same form set drive a full-width structural rule (the "panel"
  // cover layout) as well as the centred motif dividers.
  const ref = useRef(null);
  const [measured, setMeasured] = useState(0);
  useLayoutEffect(() => {
    if (!fullWidth) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    // offsetWidth (not getBoundingClientRect) — the catalog pages render inside a
    // CSS zoom transform; offsetWidth is the untransformed layout width, which is
    // the coordinate space the SVG is drawn in. getBoundingClientRect would give
    // the scaled width and shrink the divider by the zoom factor.
    const update = () => setMeasured(el.offsetWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullWidth]);

  const L = Math.max(fullWidth ? measured : length, 1);
  const { h, children } = build(v, color, thickness, L);
  const svg = (
    <svg
      width={L}
      height={h}
      viewBox={`0 0 ${L} ${h}`}
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', overflow: 'visible', ...(fullWidth ? null : style) }}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
  if (fullWidth) {
    return (
      <span ref={ref} style={{ display: 'block', width: '100%', ...style }}>
        {measured > 0 ? svg : null}
      </span>
    );
  }
  return svg;
}
