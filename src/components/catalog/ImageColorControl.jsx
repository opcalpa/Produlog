import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { COVER_COLOR_PRESETS, PRESET_TO_TREATMENT, CATALOG_PRESET_KEYS, templatePresetKey } from '../../lib/coverTreatments';

// A compact "Color" button that opens a popover to recolour ONE image (a cover
// photo) without dumping every slider inline. A preset row (the filter-gallery
// embryo) + fine sliders. Writes a per-image colour override object
// { preset, sat, warm, bright, contrast }; onChange(null) clears it back to the
// template treatment. Rendered fixed so it escapes the Inspector's overflow.
const SLIDERS = [
  { key: 'sat', label: 'Saturation', min: 0, max: 200, def: 100, suffix: '%' },
  { key: 'warm', label: 'Warmth', min: -50, max: 50, def: 0, suffix: '' },
  { key: 'bright', label: 'Brightness', min: 50, max: 150, def: 100, suffix: '%' },
  { key: 'contrast', label: 'Contrast', min: 50, max: 150, def: 100, suffix: '%' },
];
const W = 224;

// `documentStyles` + `onDocumentStyleChange` slår på "All pages"-läget: samma
// popup byter då adress från den här bilden till hela katalogens
// `coverImageTreatment` (`tpl-treatment-all-pages`). Utan dem beter sig
// kontrollen exakt som förut — per bild, inget scope-val.
export default function ImageColorControl({ value, onChange, templatePreset = 'true', src, documentStyles, onDocumentStyleChange }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [allScope, setAllScope] = useState(false);
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const canScope = !!onDocumentStyleChange;
  const isAll = canScope && allScope;
  const c = value || {};
  const hasAny = !!(c.preset || c.sat != null || c.warm != null || c.bright != null || c.contrast != null);
  // With no per-image override, reflect the TEMPLATE's active look (e.g. "Warm")
  // so the popup shows what's really applied, not a misleading "True".
  const inheriting = !hasAny;
  const active = isAll
    ? templatePresetKey(documentStyles || {})
    : (c.preset || (hasAny ? null : templatePreset));
  // I "All pages" visas bara de presets som HAR ett katalogbrett värde; sepia
  // och cool finns inte som mallbehandling och skulle blivit tysta no-ops.
  const presets = isAll
    ? COVER_COLOR_PRESETS.filter((p) => CATALOG_PRESET_KEYS.includes(p.key))
    : COVER_COLOR_PRESETS;

  const openPop = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8)) });
    setOpen(true);
  };
  // Rutan får inte hamna under skärmkanten: står knappen långt ned i
  // Inspektorn (smulorna och Inuti-raden kan skjuta den dit) vänds rutan upp
  // över knappen, och blir den ändå för hög går den att rulla. Förut gick
  // nedre halvan av rutan inte att nå (2026-11-06).
  useLayoutEffect(() => {
    if (!open || !popRef.current || !btnRef.current) return;
    const h = popRef.current.offsetHeight;
    const r = btnRef.current.getBoundingClientRect();
    if (pos.top + h <= window.innerHeight - 8) return;
    const up = Math.max(8, r.top - h - 6);
    if (up !== pos.top) setPos((p) => ({ ...p, top: up }));
  }, [open, pos]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return; setOpen(false); };
    const onEsc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onEsc);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onEsc); };
  }, [open]);

  const setKey = (k, v) => onChange({ ...c, [k]: v });
  const pickPreset = (key) => (isAll
    ? onDocumentStyleChange({ coverImageTreatment: PRESET_TO_TREATMENT[key] })
    : setKey('preset', key));

  return (
    <>
      <button
        ref={btnRef} type="button" onClick={() => (open ? setOpen(false) : openPop())}
        className="pl-mono pl-caps"
        style={{
          fontSize: 9, padding: '5px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
          background: hasAny ? 'var(--accent-tint)' : 'transparent',
          color: hasAny ? 'var(--accent)' : 'var(--fg-2)',
          border: '1px solid ' + (hasAny ? 'var(--accent)' : 'var(--rule-2)'),
        }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" /><path d="M12 3a4 4 0 0 0 0 8 2 2 0 0 1 0 4 4 4 0 0 0 0 6" /><circle cx="8" cy="9" r=".5" /><circle cx="16" cy="9" r=".5" /><circle cx="9" cy="15" r=".5" />
        </svg>
        Color
      </button>
      {open && (
        <div ref={popRef} className="pl-panel-dark"
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: W, maxHeight: 'calc(100vh - 16px)', overflowY: 'auto', zIndex: 9999, background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 20px 44px rgba(0,0,0,0.45)', padding: 12 }}>
          {/* Scope-växeln, samma Alla/Bara detta-mönster som textinspektorn.
              "All pages" skriver katalogens `coverImageTreatment` — alla
              omslags- och specialsidor på en gång i stället för en i taget. */}
          {canScope && (
            <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
              {[{ v: false, l: 'This image' }, { v: true, l: 'All pages' }].map((o) => {
                const on = isAll === o.v;
                return (
                  <button key={o.l} type="button" onClick={() => setAllScope(o.v)} className="pl-mono pl-caps"
                    style={{
                      flex: 1, fontSize: 9, padding: '5px 0', cursor: 'pointer',
                      background: on ? 'var(--accent)' : 'transparent',
                      color: on ? 'var(--bg)' : 'var(--fg-3)',
                      border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
                    }}>{o.l}</button>
                );
              })}
            </div>
          )}
          <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
            <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>Preset</span>
            {isAll
              ? <span className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)' }}>every cover page</span>
              : inheriting && <span className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)' }}>from template</span>}
          </div>
          {/* Filter gallery — when we have the actual image, each preset is a
              live thumbnail of THIS photo under that filter (Instagram-style),
              so the choice is previewed, not guessed. Falls back to text chips
              when no src is available. */}
          {src ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
              {presets.map((p) => {
                const on = active === p.key;
                return (
                  <button key={p.key} type="button" onClick={() => pickPreset(p.key)} title={p.label}
                    style={{ padding: 0, cursor: 'pointer', background: 'transparent', border: 'none', display: 'block' }}>
                    <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', overflow: 'hidden', borderRadius: 3, outline: '2px solid ' + (on ? 'var(--accent)' : 'transparent'), outlineOffset: -1, boxShadow: on ? 'none' : 'inset 0 0 0 1px var(--rule-2)' }}>
                      <img src={src} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: p.filter || undefined, display: 'block' }} />
                    </div>
                    <span className="pl-mono pl-caps" style={{ display: 'block', textAlign: 'center', fontSize: 8, marginTop: 3, color: on ? 'var(--accent)' : 'var(--fg-3)' }}>{p.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBottom: 10 }}>
              {presets.map((p) => {
                const on = active === p.key;
                return (
                  <button key={p.key} type="button" onClick={() => pickPreset(p.key)} className="pl-mono pl-caps"
                    style={{ fontSize: 9, padding: '5px 0', cursor: 'pointer', background: on ? 'var(--accent)' : 'transparent', color: on ? 'var(--bg)' : 'var(--fg-2)', border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)') }}>
                    {p.label}
                  </button>
                );
              })}
            </div>
          )}
          {/* Finreglagen är PER BILD — det finns ingen katalogbred nyckel för
              dem, så de göms i "All pages" i stället för att stå där utan
              verkan. Samma regel som gömmer sepia och cool. */}
          {!isAll && SLIDERS.map((s) => {
            const v = c[s.key] ?? s.def;
            return (
              <div key={s.key} style={{ marginBottom: 8 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 2 }}>
                  <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{s.label}</span>
                  <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-2)' }}>{v}{s.suffix}</span>
                </div>
                <input type="range" min={s.min} max={s.max} value={v}
                  onChange={(e) => setKey(s.key, Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent)' }} />
              </div>
            );
          })}
          {!isAll && (
            <button type="button" onClick={() => onChange(null)} className="pl-mono pl-caps"
              style={{ fontSize: 9, padding: '6px 10px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)', width: '100%', marginTop: 2 }}>
              Reset to template
            </button>
          )}
        </div>
      )}
    </>
  );
}
