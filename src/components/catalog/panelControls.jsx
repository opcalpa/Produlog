/* Shared Direction-B panel primitives.
   Extracted from EditorInspector.jsx so the right-side Inspector AND the
   left-menu Design/Content panels render pixel-identical controls from a
   single source of truth (avoids the look-drift that duplicated constants
   produced — e.g. 78px vs 70px label columns, 'number' vs 'plain' enums).

   Pure / presentational — no store coupling. The label column, field box,
   font-picker trigger and the Chrome* row controls all live here; both the
   Inspector and the left panel import them. New shared primitives the left
   panel needs but the Inspector lacked — ChromeSelect, PanelGroup — are
   added here too (the Inspector can adopt them later). */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ColorField from './ColorField';
import useUiPrefsStore from '../../store/useUiPrefsStore';

// Panel popover — dropdown menus opened from inside the (often narrow) left
// panel or Inspector. Portals to <body> at a fixed position clamped to the
// viewport, so it ALWAYS fits regardless of panel width, and closes on any
// outside mousedown or Escape (no forced choice). Anchor is the opener's
// getBoundingClientRect(), captured at open time.
export function PanelPopover({ anchorRect, onClose, align = 'left', minWidth = 160, children }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !anchorRect) return;
    const w = Math.max(el.offsetWidth, minWidth);
    const h = el.offsetHeight;
    let left = align === 'right' ? anchorRect.right - w : anchorRect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    let top = anchorRect.bottom + 2;
    if (top + h > window.innerHeight - 8) top = Math.max(8, anchorRect.top - h - 2);
    setPos({ left, top });
  }, [anchorRect, align, minWidth]);

  useLayoutEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
    }
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  if (!anchorRect) return null;
  return createPortal(
    <div
      ref={ref}
      className="pl-grid-menu rounded py-1"
      style={{
        position: 'fixed', zIndex: 200, minWidth,
        left: pos?.left ?? -9999, top: pos?.top ?? -9999,
        maxHeight: 320, overflowY: 'auto',
        background: 'var(--bg-2)', border: '1px solid var(--rule-2)',
        boxShadow: '0 8px 28px rgba(0,0,0,0.4)',
        visibility: pos ? 'visible' : 'hidden',
      }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>,
    document.body
  );
}

// Row layout shared by every labelled control: a fixed label column + control.
// minmax(0, 1fr): en kolumn på 1fr får annars inte bli smalare än sitt innehåll,
// och ett reglage + sifferfält sköt fältet 12 px utanför panelen (småskav 2,
// UX-ronden 2026-12-07, mätt 1452 mot 1440).
export const ROW = { display: 'grid', gridTemplateColumns: '78px minmax(0, 1fr)', alignItems: 'center', gap: 8, marginBottom: 8 };
// Etiketten vid en kontroll läses i vanliga bokstäver (Calle 2026-12-14: små
// spärrade versaler som FAMILJ och SKIFTLÄGE kändes som en instrumentpanel).
// Stilen vinner över klasserna pl-mono pl-caps som de 69 etiketterna bär, så
// en ändring här räcker; rubrikerna (CHROME_HEAD) behåller Produlogs mono.
export const LABEL = { fontSize: 12, color: 'var(--fg-3)', fontFamily: 'inherit', textTransform: 'none', letterSpacing: 0, lineHeight: 1.25 };
export const FIELD = {
  width: '100%', padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)',
  color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 0,
};
// Dark-inspector trigger for the font-preview FontPicker (its popup follows the
// app theme since 2026-12-08).
export const FONT_TRIGGER = { ...FIELD, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, cursor: 'pointer', textAlign: 'left' };
// Section sub-header inside a panel body (mono-caps, used with className "pl-mono pl-caps").
export const CHROME_HEAD = { fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' };

export function ChromeSlider({ label, value, min, max, step = 1, suffix = 'px', onChange, disabled = false }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="range" min={min} max={max} step={step} value={value} disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ flex: 1, accentColor: 'var(--accent)', opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }} />
        <span className="pl-mono" style={{ fontSize: 11, width: 44, textAlign: 'right' }}>{value}{suffix}</span>
      </div>
    </div>
  );
}

// `testId` finns för att e2e ska fästa i data-attribut, aldrig i etiketttext:
// knappens egen text är bara "On"/"Off", och etiketten är ett SYSKON — alltså
// har växeln inget tillgängligt namn att söka på. Smoke blev röd 2026-08-27 på
// just textfästen.
// Hjälptext flyttas, raderas aldrig (ui-proffs 16, kort
// `insp-helpers-to-title-sweep`): ett stycke som förklarar ett reglage blir en ⓘ
// med texten som title, så panelen läses på en gång och förklaringen finns kvar
// en hovring bort.
export function HintMark({ text, style }) {
  if (!text) return null;
  return (
    <span data-hint-mark title={text} aria-label={text} role="img" className="pl-mono"
      style={{ cursor: 'help', color: 'var(--fg-4)', marginLeft: 6, textTransform: 'none', fontSize: 11, ...style }}>ⓘ</span>
  );
}

export function ChromeToggle({ label, on, onChange, testId }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <button onClick={() => onChange(!on)} data-toggle={testId || undefined} className="pl-mono pl-caps"
        style={{
          width: 48, height: 26, fontSize: 9, cursor: 'pointer',
          background: on ? 'var(--accent)' : 'transparent',
          color: on ? 'var(--bg)' : 'var(--fg-2)',
          border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
        }}>{on ? 'On' : 'Off'}</button>
    </div>
  );
}

export function ChromeSeg({ label, value, options, onChange, seg }) {
  return (
    <div style={ROW} {...(seg ? { 'data-seg': seg } : {})}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {options.map((o) => (
          <button key={o.value} onClick={() => onChange(o.value)} className="pl-mono"
            {...(seg ? { 'data-seg-value': o.value } : {})}
            title={o.title || o.label}
            style={{
              flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
              background: value === o.value ? 'var(--accent)' : 'transparent',
              color: value === o.value ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (value === o.value ? 'var(--accent)' : 'var(--rule-2)'),
            }}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

export function ChromeColor({ label, value, onChange }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ColorField value={value} onChange={onChange} title={label} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{value}</span>
      </div>
    </div>
  );
}

export function ChromeText({ label, value, placeholder, onChange }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <span className="pl-mono pl-caps" style={{ ...LABEL, display: 'block', marginBottom: 4 }}>{label}</span>
      <input type="text" value={value || ''} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} style={FIELD} />
    </div>
  );
}

// FIELD-styled <select> in a ROW — the left panel has many dropdowns
// (ratio / shadow / density / placement / category-header style) that were
// raw Tailwind <select>s. options: [{ value, label }].
export function ChromeSelect({ label, value, options, onChange }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="pl-mono" style={{ ...FIELD, cursor: 'pointer' }}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// Lightweight section sub-header for grouping rows inside a panel body.
export function PanelGroup({ title, children }) {
  return (
    <div>
      {title ? <div className="pl-mono pl-caps" style={CHROME_HEAD}>{title}</div> : null}
      {children}
    </div>
  );
}

// Compact collapsible group (Direction-B header). Shared so the right-side
// Inspector sections (Images/Spacing/Table colours in DocumentStylePanel AND
// Layout/Lifestyle/Swatches/Accessories/Group-by in LayoutPanel) all collapse
// identically and default collapsed. Keeps the `.pb-3` content class —
// focusStyleSection() (CatalogSidebar) detects an open group by querying it.
// En länk på ett annat objekt ("Hela tabellens utseende →") byter selektion
// och vill att gruppen står öppen när den nya kroppen monteras. Begäran
// överlever ommonteringen här; en redan monterad grupp hör eventet.
let pendingOpenGroup = null;
export function requestOpenStyleGroup(id) {
  pendingOpenGroup = id;
  try { window.dispatchEvent(new CustomEvent('pl-open-style-group', { detail: id })); } catch { /* no window */ }
}

export function StyleGroup({ id, label, defaultOpen = false, flat = false, children, ...rest }) {
  // Öppet läge MINNS (kort `insp-page-groups-remember-open`): byter man
  // markering eller laddar om ska det man fällt upp stå kvar uppfällt. Samma
  // minne som Kortets texter (useUiPrefsStore.inspectorOpenSections), nyckel = id.
  const openMap = useUiPrefsStore((st) => st.inspectorOpenSections);
  const setPref = useUiPrefsStore((st) => st.setPref);
  const remembered = id ? openMap?.[id] : undefined;
  const [localOpen, setLocalOpen] = useState(() => {
    if (id && pendingOpenGroup === id) return true;
    return remembered ?? defaultOpen;
  });
  const open = id && remembered !== undefined ? remembered : localOpen;
  const setOpen = (v) => {
    const next = typeof v === 'function' ? v(open) : v;
    setLocalOpen(next);
    if (id) setPref('inspectorOpenSections', { ...(useUiPrefsStore.getState().inspectorOpenSections || {}), [id]: next });
  };
  const rootRef = useRef(null);
  useEffect(() => {
    if (!id) return undefined;
    const reveal = () => {
      pendingOpenGroup = null;
      setLocalOpen(true);
      const st = useUiPrefsStore.getState();
      st.setPref('inspectorOpenSections', { ...(st.inspectorOpenSections || {}), [id]: true });
      requestAnimationFrame(() => rootRef.current?.scrollIntoView?.({ block: 'nearest' }));
    };
    if (pendingOpenGroup === id) reveal();
    const onReq = (e) => { if (e.detail === id) reveal(); };
    window.addEventListener('pl-open-style-group', onReq);
    return () => window.removeEventListener('pl-open-style-group', onReq);
  }, [id]);
  // flat: inne i en dörr (kort insp-what-then-how) syns valen direkt, utan
  // rubrik att fälla ut. Samma barn, samma nycklar.
  if (flat) return <div id={id} ref={rootRef} data-style-group-open="true" data-style-group-flat {...rest}>{children}</div>;
  return (
    <div id={id} ref={rootRef} data-style-group-open={open ? 'true' : 'false'} {...rest} style={{ borderBottom: '1px solid var(--rule)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="pl-mono pl-caps flex items-center justify-between w-full"
        style={{ padding: '9px 0', fontSize: 9, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' }}
      >
        {label}
        <svg
          width="12" height="12" viewBox="0 0 16 16" fill="none"
          className={`transition-transform duration-150 ${open ? '' : '-rotate-90'}`}
          style={{ color: 'var(--fg-3)' }}
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  );
}
