import { useState, useRef, useEffect } from 'react';
import useProfileStore from '../../store/useProfileStore';

// A custom colour control that REPLACES the browser-native <input type="color">
// so we own the popup: a saturation/value square + hue slider + hex field, with
// the brand palette (from Profile) as one-click swatches right inside it. Same
// popover everywhere a colour is picked in the catalog Inspector.
//
// Props: value (hex string), onChange(hex), title?, size? (trigger px).

const HEX6 = /^#[0-9a-f]{6}$/i;

function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length !== 6) return { r: 0, g: 0, b: 0 };
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
const h2 = (x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0');
const rgbToHex = (r, g, b) => `#${h2(r)}${h2(g)}${h2(b)}`;
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}
function hsvToRgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r, g, b;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function ColorPopover({ anchorRect, value, onChange, onClose }) {
  const brandColors = useProfileStore((s) => s.brandColors);
  const ref = useRef(null);
  const svRef = useRef(null);
  const hueRef = useRef(null);
  const safe = HEX6.test(value || '') ? value : '#888888';
  const { r, g, b } = hexToRgb(safe);
  const [hsv, setHsv] = useState(() => rgbToHsv(r, g, b));
  const [hexText, setHexText] = useState(safe);

  // Keep local state in sync if the external value changes (e.g. swatch click).
  useEffect(() => {
    if (HEX6.test(value || '')) {
      const rgb = hexToRgb(value);
      // Don't fight the user mid-drag: only resync when the prop differs from
      // what our hsv currently produces.
      const cur = hsvToRgb(hsv.h, hsv.s, hsv.v);
      if (rgbToHex(cur.r, cur.g, cur.b).toLowerCase() !== value.toLowerCase()) {
        setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b));
        setHexText(value);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (next) => {
    const rgb = hsvToRgb(next.h, next.s, next.v);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setHsv(next);
    setHexText(hex);
    onChange(hex);
  };

  // Close on outside click / Escape.
  useEffect(() => {
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) onClose(); }
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  // Latest hsv for the drag handlers (avoid stale closure).
  const hsvRef = useRef(hsv); hsvRef.current = hsv;
  // Pointer drag helpers for the SV square + hue slider.
  const dragSV = (e) => {
    const el = svRef.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = clamp01((e.clientX - rect.left) / rect.width);
    const v = 1 - clamp01((e.clientY - rect.top) / rect.height);
    emit({ ...hsvRef.current, s, v });
  };
  const dragHue = (e) => {
    const el = hueRef.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const h = clamp01((e.clientX - rect.left) / rect.width) * 360;
    emit({ ...hsvRef.current, h });
  };
  const startDrag = (mover) => (e) => {
    e.preventDefault();
    mover(e);
    const move = (ev) => mover(ev);
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const W = 200, SVH = 130;
  const hueColor = (() => { const c = hsvToRgb(hsv.h, 1, 1); return rgbToHex(c.r, c.g, c.b); })();
  const cur = (() => { const c = hsvToRgb(hsv.h, hsv.s, hsv.v); return rgbToHex(c.r, c.g, c.b); })();

  // Position: below the anchor, clamped to the viewport.
  const top = Math.min(anchorRect.bottom + 6, window.innerHeight - 280);
  const left = Math.min(Math.max(8, anchorRect.left), window.innerWidth - W - 24);

  return (
    <div ref={ref} className="pl-mono"
      style={{ position: 'fixed', top, left, zIndex: 4000, width: W + 16, padding: 8,
        background: 'var(--bg-2)', border: '1px solid var(--rule)', boxShadow: '0 12px 32px rgba(0,0,0,0.4)' }}>
      {/* Saturation / Value square */}
      <div ref={svRef} onPointerDown={startDrag(dragSV)}
        style={{ position: 'relative', width: W, height: SVH, cursor: 'crosshair',
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), ${hueColor}` }}>
        <div style={{ position: 'absolute', width: 12, height: 12, borderRadius: '50%', border: '2px solid #fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.4)',
          left: `calc(${hsv.s * 100}% - 6px)`, top: `calc(${(1 - hsv.v) * 100}% - 6px)`, background: cur, pointerEvents: 'none' }} />
      </div>
      {/* Hue slider */}
      <div ref={hueRef} onPointerDown={startDrag(dragHue)}
        style={{ position: 'relative', width: W, height: 12, marginTop: 8, cursor: 'ew-resize',
          background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }}>
        <div style={{ position: 'absolute', width: 6, height: 16, top: -2, border: '2px solid #fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.4)',
          left: `calc(${(hsv.h / 360) * 100}% - 3px)`, pointerEvents: 'none' }} />
      </div>
      {/* Hex field + eyedropper (pick any pixel on screen) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
        <div style={{ width: 22, height: 22, background: cur, border: '1px solid var(--rule-2)' }} />
        <input value={hexText} onChange={(e) => {
            const t = e.target.value; setHexText(t);
            if (HEX6.test(t)) { const rgb = hexToRgb(t); setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b)); onChange(t); }
          }}
          style={{ flex: 1, padding: '5px 7px', fontSize: 11, background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }} />
        {typeof window !== 'undefined' && 'EyeDropper' in window && (
          <button type="button" title="Pick a colour from anywhere on screen"
            onClick={async () => {
              try {
                const res = await new window.EyeDropper().open();
                const hex = res?.sRGBHex;
                if (HEX6.test(hex || '')) { const rgb = hexToRgb(hex); setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b)); setHexText(hex); onChange(hex); }
              } catch { /* user cancelled */ }
            }}
            style={{ width: 26, height: 26, flexShrink: 0, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m2 22 1-1h3l9-9" /><path d="M3 21v-3l9-9" />
              <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
            </svg>
          </button>
        )}
      </div>
      {/* Brand palette */}
      {brandColors?.length > 0 && (
        <>
          <div className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '10px 0 5px' }}>Brand colors</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {brandColors.map((c, i) => (
              <button key={i} type="button" title={`${c.name} · ${c.hex}`}
                onClick={() => { if (HEX6.test(c.hex)) { const rgb = hexToRgb(c.hex); setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b)); setHexText(c.hex); onChange(c.hex); } }}
                style={{ width: 22, height: 22, padding: 0, cursor: 'pointer', background: c.hex, borderRadius: 3,
                  border: (c.hex || '').toLowerCase() === (value || '').toLowerCase() ? '2px solid var(--accent)' : '1px solid var(--rule-2)' }} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function ColorField({ value, onChange, title, size = 24 }) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState(null);
  const btnRef = useRef(null);
  const shown = HEX6.test(value || '') ? value : (value || '');
  const toggle = () => {
    if (!open && btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    setOpen((o) => !o);
  };
  return (
    <>
      <button ref={btnRef} type="button" onClick={toggle} title={title || value}
        style={{ width: size + 4, height: size, padding: 0, cursor: 'pointer', border: '1px solid var(--rule-2)',
          background: shown || 'var(--bg-3)', position: 'relative' }}>
        {!shown && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--fg-4)' }}>?</span>}
      </button>
      {open && rect && (
        <ColorPopover anchorRect={rect} value={shown || '#888888'} onChange={onChange} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
