// Custom-studio: put a partner's logo, colours and patterns on a product photo.
//
// Goatlane makes ~100 proposal decks per month for golf clubs: the club's
// logo on the shoe, the club's colour on the heel tab, the logo as a pattern
// on a panel. Today that is a designer in Figma per club. Here it is a recipe
// (zones + layers, all data) rendered on the photo in the browser, 0 credits:
// see src/lib/customizer/. The page is additive (skyddsräcke 1): it reads a
// photo and writes a PNG, it never touches the catalog's data model.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '../../i18n/useI18n';
import { STRINGS } from './strings';
import {
  loadImage, imageDataOf, canvasOf, createPhotoCache, renderDesign,
} from '../../lib/customizer/compose';
import { keyOutBackground, trimTransparent, logoPalette } from '../../lib/customizer/logo';
import { LAYOUTS, GENERIC_TILES } from '../../lib/customizer/pattern';
import { EXAMPLE_RECIPE } from './example';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDemoMode } from '../demo/DemoContext';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useCustomStore from '../../store/useCustomStore';
import { applyCustomEdition, skuIndexOf, nameIndexOf } from '../../lib/customizer/edition';
import { liveImagesOf } from '../../lib/imageResolve';
import { trackActivation, FUNNEL } from '../../lib/activation';
import { imageUrlsOf } from '../table/cellDisplay';

/** The row's product photo: first image cell URL, else its library main image. */
function rowPhoto(headers, row, folders) {
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    if (h?.type !== 'image' && h?.type !== 'image-library') continue;
    const url = imageUrlsOf(row.cells[i] ?? '')[0];
    if (url) return url;
  }
  const skuIdx = skuIndexOf(headers);
  const sku = skuIdx >= 0 ? String(row.cells[skuIdx] || '').trim() : '';
  if (!sku) return '';
  const imgs = liveImagesOf(folders).filter((im) => (im.tags?.skus || []).includes(sku));
  const main = imgs.find((im) => (im.tags?.roles || []).includes('main')) || imgs[0];
  return main?.src || '';
}

const STORE_KEY = 'pl-custom-studio-v1';
const MAX_PHOTO = 2048;
const MAX_LOGO = 900;

let idSeq = 0;
const newId = (p) => `${p}-${Date.now().toString(36)}-${(idSeq++).toString(36)}`;

function readStored() {
  try { const r = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); return r && r.zones ? r : null; } catch { return null; }
}
function writeStored(r) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(r)); } catch { /* full or blocked: the design still renders */ }
}

/** File → processed logo { dataUrl, palette, w, h }. */
async function processLogoFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    let w = img.naturalWidth || img.width || 600; let h = img.naturalHeight || img.height || 600;
    // SVGs without intrinsic size report 0 or 150: draw them big so they stay crisp.
    if (/svg/i.test(file.type) && Math.max(w, h) < MAX_LOGO) { const k = MAX_LOGO / Math.max(w, h); w *= k; h *= k; }
    const k = Math.min(1, MAX_LOGO / Math.max(w, h));
    const raw = imageDataOf(img, Math.round(w * k), Math.round(h * k));
    const clean = trimTransparent(keyOutBackground(raw));
    const c = canvasOf(clean);
    const out = c.convertToBlob ? await c.convertToBlob({ type: 'image/png' }) : null;
    const dataUrl = out ? await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(out); }) : c.toDataURL('image/png');
    return { dataUrl, palette: logoPalette(clean).map((p) => p.hex), w: clean.width, h: clean.height };
  } finally { URL.revokeObjectURL(url); }
}

function Section({ title, hint, children, right }) {
  return (
    <section className="border-b border-[var(--line)] py-3">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-2)]">{title}</h3>
        {right}
      </div>
      {hint && <p className="text-[11px] text-[var(--fg-3)] mb-2 leading-snug">{hint}</p>}
      {children}
    </section>
  );
}

function Slider({ label, value, min, max, step = 1, onChange, suffix = '' }) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5">
      <span className="w-24 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1" />
      <span className="w-10 text-right tabular-nums">{Math.round(value * 10) / 10}{suffix}</span>
    </label>
  );
}

function ColorPick({ label, value, onChange, palette }) {
  return (
    <div className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5">
      <span className="w-24 shrink-0">{label}</span>
      <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} className="w-7 h-7 rounded border border-[var(--line)] bg-transparent" />
      <div className="flex gap-1 flex-wrap">
        {(palette || []).map((c) => (
          <button key={c} type="button" title={c} onClick={() => onChange(c)} className="w-5 h-5 rounded-full border border-[var(--line)]" style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}

export default function CustomStudioPage() {
  const lang = useLang();
  const s = STRINGS[lang] || STRINGS.en;
  const [recipe, setRecipe] = useState(() => readStored() || { photo: '', zones: [], layers: [], logos: {} });
  const [selected, setSelected] = useState(null); // { type: 'zone'|'layer', id }
  const [showZones, setShowZones] = useState(true);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const viewRef = useRef(null);
  const overlayRef = useRef(null);
  const cacheRef = useRef(null);
  const photoImgRef = useRef(null);
  const logoCanvases = useRef({});
  const dragRef = useRef(null);

  useEffect(() => { writeStored(recipe); }, [recipe]);

  // ── Opened from a product (?row=<id>): its photo + the zones last drawn on it ──
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const base = isDemo ? '/demo' : '';
  const [searchParams] = useSearchParams();
  const rowParam = searchParams.get('row');
  const viaParam = searchParams.get('via') || 'direct';
  useEffect(() => { trackActivation(FUNNEL.CUSTOM_OPENED, { via: viaParam }); }, [viaParam]);
  const [saved, setSaved] = useState(null); // { name, sku }
  const [customerName, setCustomerName] = useState('');
  useEffect(() => {
    if (!rowParam) return;
    const { headers, rows } = useTableStore.getState();
    const row = rows.find((r) => r.id === rowParam);
    if (!row) { setStatus(s.rowMissing); return; }
    const photo = rowPhoto(headers, row, useImageStore.getState().folders);
    if (!photo) { setStatus(s.rowNoPhoto); return; }
    const nameIdx = nameIndexOf(headers);
    const remembered = useCustomStore.getState().byOrigin[row.id]?.recipe;
    logoCanvases.current = {};
    setRecipe((r) => ({
      zones: [], layers: [],
      ...(remembered || {}),
      logos: { ...(remembered?.logos || {}), ...(r.logos || {}) },
      photo,
      origin: { rowId: row.id, name: nameIdx >= 0 ? String(row.cells[nameIdx] || '') : '' },
    }));
    setSelected(null);
    setSaved(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowParam]);

  // Remember the zones per origin product, so the next customer starts with them.
  useEffect(() => {
    if (!recipe.origin?.rowId || !recipe.zones?.length) return undefined;
    const tm = setTimeout(() => useCustomStore.getState().rememberForOrigin(recipe.origin.rowId, recipe), 800);
    return () => clearTimeout(tm);
  }, [recipe]);

  const patch = useCallback((fn) => setRecipe((r) => fn(structuredClone(r))), []);

  // ── Photo → cache ──
  const [photoReady, setPhotoReady] = useState(0);
  useEffect(() => {
    let alive = true;
    cacheRef.current = null;
    if (!recipe.photo) return undefined;
    setStatus(s.loadingPhoto);
    loadImage(recipe.photo).then((img) => {
      if (!alive) return;
      const k = Math.min(1, MAX_PHOTO / Math.max(img.naturalWidth, img.naturalHeight));
      const base = imageDataOf(img, Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
      photoImgRef.current = img;
      cacheRef.current = createPhotoCache(base);
      setStatus('');
      setPhotoReady((n) => n + 1);
    }).catch((e) => { if (alive) setStatus(e.message + ' ' + s.photoCorsHint); });
    return () => { alive = false; };
  }, [recipe.photo, s]);

  // ── Logos → canvases ──
  const [logosReady, setLogosReady] = useState(0);
  useEffect(() => {
    let alive = true;
    const ids = Object.keys(recipe.logos || {});
    Promise.all(ids.map(async (id) => {
      if (logoCanvases.current[id]) return;
      logoCanvases.current[id] = await loadImage(recipe.logos[id].dataUrl);
    })).then(() => { if (alive) setLogosReady((n) => n + 1); });
    return () => { alive = false; };
  }, [recipe.logos]);

  // ── Render ──
  const renderKey = JSON.stringify([recipe.zones, recipe.layers, photoReady, logosReady, compare]);
  useEffect(() => {
    const cache = cacheRef.current;
    const canvas = viewRef.current;
    if (!cache || !canvas) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      setBusy(true);
      const out = compare ? cache.base : await renderDesign(cache, recipe, logoCanvases.current);
      if (!alive) return;
      canvas.width = out.width; canvas.height = out.height;
      const ctx = canvas.getContext('2d');
      const id = ctx.createImageData(out.width, out.height);
      id.data.set(out.data);
      ctx.putImageData(id, 0, 0);
      setBusy(false);
    }, 60);
    return () => { alive = false; clearTimeout(t); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderKey]);

  // ── Zone overlay ──
  useEffect(() => {
    const cache = cacheRef.current; const ov = overlayRef.current;
    if (!cache || !ov) return;
    const { width: W, height: H } = cache.base;
    ov.width = W; ov.height = H;
    const ctx = ov.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const zone = selected?.type === 'zone' ? recipe.zones.find((z) => z.id === selected.id) : null;
    if (!showZones || !zone) return;
    const { mask } = cache.zone(zone);
    const id = ctx.createImageData(W, H);
    for (let p = 0; p < mask.length; p++) {
      if (!mask[p]) continue;
      id.data[p * 4] = 37; id.data[p * 4 + 1] = 99; id.data[p * 4 + 2] = 235; id.data[p * 4 + 3] = mask[p] * 0.45;
    }
    ctx.putImageData(id, 0, 0);
    if (zone.kind === 'poly' && zone.pts?.length) {
      ctx.beginPath();
      zone.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.lineWidth = Math.max(2, W / 600); ctx.strokeStyle = '#2563eb'; ctx.stroke();
    }
    for (const [x, y] of (zone.kind === 'poly' ? zone.pts : zone.seeds) || []) {
      ctx.beginPath(); ctx.arc(x, y, Math.max(6, W / 160), 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
  }, [selected, recipe.zones, showZones, photoReady]);

  const toPhoto = (e) => {
    const c = viewRef.current; const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height];
  };

  const selLayer = selected?.type === 'layer' ? recipe.layers.find((l) => l.id === selected.id) : null;
  const selZone = selected?.type === 'zone' ? recipe.zones.find((z) => z.id === selected.id) : null;

  const onPointerDown = (e) => {
    if (!cacheRef.current) return;
    const [x, y] = toPhoto(e);
    if (selZone) {
      const key = selZone.kind === 'poly' ? 'pts' : 'seeds';
      patch((r) => { const z = r.zones.find((q) => q.id === selZone.id); z[key] = [...(z[key] || []), [Math.round(x), Math.round(y)]]; return r; });
      return;
    }
    if (selLayer?.kind === 'logo') {
      dragRef.current = { dx: x - selLayer.x, dy: y - selLayer.y };
      e.currentTarget.setPointerCapture(e.pointerId);
      patch((r) => { const l = r.layers.find((q) => q.id === selLayer.id); l.x = Math.round(x - dragRef.current.dx); l.y = Math.round(y - dragRef.current.dy); return r; });
    }
  };
  const onPointerMove = (e) => {
    if (!dragRef.current || selLayer?.kind !== 'logo') return;
    const [x, y] = toPhoto(e);
    patch((r) => { const l = r.layers.find((q) => q.id === selLayer.id); l.x = Math.round(x - dragRef.current.dx); l.y = Math.round(y - dragRef.current.dy); return r; });
  };
  const onPointerUp = () => { dragRef.current = null; };

  // ── Actions ──
  const pickPhoto = async (file) => {
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    const k = Math.min(1, MAX_PHOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvasOf(imageDataOf(img, Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)));
    const blob = c.convertToBlob ? await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 }) : null;
    const dataUrl = blob ? await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }) : c.toDataURL('image/jpeg', 0.92);
    URL.revokeObjectURL(url);
    patch((r) => ({ ...r, photo: dataUrl, zones: [], layers: [], origin: null }));
    setSelected(null);
  };

  const addLogo = async (file) => {
    setStatus(s.cleaningLogo);
    try {
      const logo = await processLogoFile(file);
      const id = newId('logo');
      const cache = cacheRef.current;
      if (!customerName.trim()) setCustomerName(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\b(logo|logga)\b/ig, '').trim());
      patch((r) => {
        r.logos = { ...(r.logos || {}), [id]: { name: file.name, ...logo } };
        const zone = r.zones[0];
        if (zone && cache) {
          const b = cache.zone(zone).bounds || { x: 0, y: 0, w: cache.base.width, h: cache.base.height };
          const layer = { id: newId('layer'), kind: 'logo', zone: zone.id, logo: id, x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h / 2), width: Math.round(Math.min(b.w, b.h) * 0.6), rotation: 0, opacity: 1, contrast: 1.8 };
          r.layers.push(layer);
          setTimeout(() => setSelected({ type: 'layer', id: layer.id }), 0);
        }
        return r;
      });
      setStatus('');
    } catch (e) { setStatus(e.message); }
  };

  const addZone = () => {
    const z = { id: newId('zone'), name: `${s.zone} ${recipe.zones.length + 1}`, kind: 'wand', seeds: [], tolerance: 22, feather: 1 };
    patch((r) => { r.zones.push(z); return r; });
    setSelected({ type: 'zone', id: z.id });
  };

  const addLayer = (kind) => {
    const zone = selZone || recipe.zones.find((z) => z.id === selLayer?.zone) || recipe.zones[0];
    if (!zone) { setStatus(s.needZoneFirst); return; }
    const cache = cacheRef.current;
    const b = cache?.zone(zone).bounds || { x: 0, y: 0, w: 400, h: 400 };
    const firstLogo = Object.keys(recipe.logos || {})[0];
    const pal = firstLogo ? recipe.logos[firstLogo].palette : [];
    const base = { id: newId('layer'), zone: zone.id, opacity: 1 };
    let layer;
    if (kind === 'color') layer = { ...base, kind, color: pal[0] || '#1f3a5f', contrast: 1.4 };
    else if (kind === 'logo') {
      if (!firstLogo) { setStatus(s.needLogoFirst); return; }
      layer = { ...base, kind, logo: firstLogo, x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h / 2), width: Math.round(Math.min(b.w, b.h) * 0.6), rotation: 0, contrast: 1.8 };
    } else {
      layer = { ...base, kind: 'pattern', tile: firstLogo ? 'logo' : 'stripes', logo: firstLogo, size: Math.max(16, Math.round(Math.min(b.w, b.h) / 6)), gap: firstLogo ? Math.round(Math.min(b.w, b.h) / 14) : 0, layout: 'grid', angle: 0, alternate: 0, colorA: pal[0] || '#1f3a5f', colorB: '', contrast: 1.6 };
    }
    patch((r) => { r.layers.push(layer); return r; });
    setSelected({ type: 'layer', id: layer.id });
  };

  const setLayer = (id, fields) => patch((r) => { Object.assign(r.layers.find((l) => l.id === id), fields); return r; });
  const setZone = (id, fields) => patch((r) => { Object.assign(r.zones.find((z) => z.id === id), fields); return r; });
  const removeLayer = (id) => { patch((r) => { r.layers = r.layers.filter((l) => l.id !== id); return r; }); setSelected(null); };
  const removeZone = (id) => { patch((r) => { r.zones = r.zones.filter((z) => z.id !== id); r.layers = r.layers.filter((l) => l.zone !== id); return r; }); setSelected(null); };
  const moveLayer = (id, d) => patch((r) => { const i = r.layers.findIndex((l) => l.id === id); const j = i + d; if (j < 0 || j >= r.layers.length) return r; [r.layers[i], r.layers[j]] = [r.layers[j], r.layers[i]]; return r; });

  const saveAsProduct = async () => {
    const c = viewRef.current;
    if (!c || !recipe.photo) return;
    const name = customerName.trim();
    if (!name) { setStatus(s.needCustomerName); return; }
    // Library images are stored as data URLs: keep it a sensible size.
    const k = Math.min(1, 1600 / Math.max(c.width, c.height));
    const small = document.createElement('canvas');
    small.width = Math.round(c.width * k); small.height = Math.round(c.height * k);
    small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
    const imageDataUrl = small.toDataURL('image/jpeg', 0.9);
    try {
      const res = applyCustomEdition(
        { table: useTableStore, images: useImageStore, prefs: useUiPrefsStore, custom: useCustomStore },
        { originRowId: recipe.origin?.rowId || null, customerName: name, imageDataUrl, recipe },
      );
      setSaved(res);
      trackActivation(FUNNEL.CUSTOM_EDITION_SAVED, { fromRow: !!recipe.origin?.rowId, layers: recipe.layers.length });
      setStatus('');
    } catch { setStatus(s.saveFailed); }
  };

  const download = () => {
    const c = viewRef.current; if (!c) return;
    c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'custom-design.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
  };
  const saveRecipe = () => {
    const b = new Blob([JSON.stringify(recipe)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'custom-design.json'; a.click();
  };
  const openRecipe = async (file) => {
    try { const r = JSON.parse(await file.text()); if (r.zones && r.layers) { logoCanvases.current = {}; setRecipe(r); setSelected(null); } } catch { setStatus(s.badRecipe); }
  };

  const palette = useMemo(() => [...new Set(Object.values(recipe.logos || {}).flatMap((l) => l.palette || []))], [recipe.logos]);
  const logoIds = Object.keys(recipe.logos || {});
  const layerLabel = (l) => `${s.kind[l.kind]} · ${recipe.zones.find((z) => z.id === l.zone)?.name || '?'}`;
  const canvasHint = selZone ? (selZone.kind === 'poly' ? s.polyHint : s.hintZone) : selLayer?.kind === 'logo' ? s.hintDrag : s.hintIdle;

  return (
    <div className="h-full flex flex-col md:flex-row min-h-0" data-custom-studio>
      {/* Stage */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bg-2)]">
        <div className="flex items-center gap-2 px-4 py-2 border-b border-[var(--line)] text-[12px]">
          <span className="font-semibold text-[var(--fg)]">{s.title}</span>
          <span className="text-[var(--fg-3)] truncate">{status || (busy ? s.rendering : canvasHint)}</span>
          <div className="ml-auto flex items-center gap-2">
            {recipe.photo && (
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line" onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerLeave={() => setCompare(false)}>{s.holdToCompare}</button>
            )}
            {recipe.photo && <button type="button" className="pl-btn pl-btn-sm" onClick={download} data-custom-download>{s.download}</button>}
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-4">
          {recipe.photo ? (
            <div className="relative max-w-full max-h-full" style={{ lineHeight: 0 }}>
              <canvas
                ref={viewRef}
                data-custom-canvas
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                className="max-w-full max-h-[calc(100vh-140px)] w-auto h-auto bg-white shadow"
                style={{ cursor: selZone ? 'crosshair' : selLayer?.kind === 'logo' ? 'move' : 'default', touchAction: 'none' }}
              />
              <canvas ref={overlayRef} className="absolute inset-0 w-full h-full pointer-events-none" />
            </div>
          ) : (
            <div className="max-w-sm text-center">
              <p className="text-[15px] font-semibold text-[var(--fg)] mb-2">{s.emptyTitle}</p>
              <p className="text-[12px] text-[var(--fg-3)] mb-4">{s.emptyBody}</p>
              <div className="flex flex-col gap-2 items-center">
                <label className="pl-btn pl-btn-acid cursor-pointer">
                  {s.choosePhoto}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files[0] && pickPhoto(e.target.files[0])} />
                </label>
                <button type="button" className="text-[12px] underline text-[var(--fg-2)]" onClick={() => { logoCanvases.current = {}; setRecipe(structuredClone(EXAMPLE_RECIPE)); setSelected(null); }}>
                  {s.tryExample}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Panel */}
      <aside className="w-full md:w-[320px] shrink-0 border-l border-[var(--line)] overflow-y-auto px-4 bg-[var(--bg)]" data-custom-panel>
        <Section title={s.secPhoto}>
          <div className="flex gap-2 flex-wrap">
            <label className="pl-btn pl-btn-sm pl-btn-line cursor-pointer">
              {recipe.photo ? s.changePhoto : s.choosePhoto}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files[0] && pickPhoto(e.target.files[0])} />
            </label>
            <button type="button" className="pl-btn pl-btn-sm pl-btn-line" onClick={() => { logoCanvases.current = {}; setRecipe(structuredClone(EXAMPLE_RECIPE)); setSelected(null); }}>{s.example}</button>
          </div>
        </Section>

        <Section title={s.secLogo} hint={s.logoHint}>
          <label className="pl-btn pl-btn-sm pl-btn-line cursor-pointer" data-custom-logo-input>
            {s.uploadLogo}
            <input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files[0] && addLogo(e.target.files[0])} />
          </label>
          {logoIds.length > 0 && (
            <div className="mt-2 flex flex-col gap-1.5">
              {logoIds.map((id) => (
                <div key={id} className="flex items-center gap-2 text-[11px]">
                  <img src={recipe.logos[id].dataUrl} alt="" className="w-10 h-10 object-contain rounded border border-[var(--line)] bg-[repeating-conic-gradient(#ddd_0_25%,#fff_0_50%)] bg-[length:10px_10px]" />
                  <span className="truncate flex-1 text-[var(--fg-2)]">{recipe.logos[id].name}</span>
                  <div className="flex gap-1">{(recipe.logos[id].palette || []).map((c) => <span key={c} className="w-3.5 h-3.5 rounded-full border border-[var(--line)]" style={{ background: c }} />)}</div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title={s.secZones} hint={s.zonesHint} right={<button type="button" className="text-[11px] underline text-[var(--fg-2)]" onClick={addZone} disabled={!recipe.photo}>{s.addZone}</button>}>
          <div className="flex flex-col gap-1">
            {recipe.zones.map((z) => (
              <button key={z.id} type="button" onClick={() => setSelected({ type: 'zone', id: z.id })}
                className={`text-left text-[12px] px-2 py-1.5 rounded ${selZone?.id === z.id ? 'bg-[var(--bg-3)] text-[var(--fg)]' : 'text-[var(--fg-2)] hover:bg-[var(--bg-2)]'}`}>
                {z.name} <span className="text-[var(--fg-4)]">· {z.kind === 'poly' ? s.outline : s.wandShort} · {((z.kind === 'poly' ? z.pts : z.seeds) || []).length} {s.clicks}</span>
              </button>
            ))}
          </div>
          {selZone && (
            <div className="mt-2 p-2 rounded bg-[var(--bg-2)]">
              <input value={selZone.name} onChange={(e) => setZone(selZone.id, { name: e.target.value })} className="w-full text-[12px] mb-2 px-2 py-1 rounded border border-[var(--line)] bg-[var(--bg)]" />
              <div className="pl-segmented mb-2 w-full" data-custom-zone-kind>
                <button type="button" className={selZone.kind !== 'poly' ? 'active' : ''} onClick={() => setZone(selZone.id, { kind: 'wand' })}>{s.wandMode}</button>
                <button type="button" className={selZone.kind === 'poly' ? 'active' : ''} onClick={() => setZone(selZone.id, { kind: 'poly' })}>{s.polyMode}</button>
              </div>
              <p className="text-[11px] text-[var(--fg-3)] mb-2 leading-snug">{selZone.kind === 'poly' ? s.polyHint : s.wandHint}</p>
              {selZone.kind !== 'poly' && <Slider label={s.tolerance} value={selZone.tolerance ?? 22} min={4} max={80} onChange={(v) => setZone(selZone.id, { tolerance: v })} />}
              <Slider label={s.softEdge} value={selZone.feather ?? 1} min={0} max={4} onChange={(v) => setZone(selZone.id, { feather: v })} suffix=" px" />
              <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-2"><input type="checkbox" checked={showZones} onChange={(e) => setShowZones(e.target.checked)} />{s.showZone}</label>
              <div className="flex gap-3 text-[11px]">
                <button type="button" className="underline text-[var(--fg-2)]" onClick={() => { const k = selZone.kind === 'poly' ? 'pts' : 'seeds'; setZone(selZone.id, { [k]: (selZone[k] || []).slice(0, -1) }); }}>{s.undoClick}</button>
                <button type="button" className="underline text-[var(--fg-2)]" onClick={() => setSelected(null)}>{s.doneZone}</button>
                <button type="button" className="underline text-red-500 ml-auto" onClick={() => removeZone(selZone.id)}>{s.remove}</button>
              </div>
            </div>
          )}
        </Section>

        <Section title={s.secLayers} hint={recipe.zones.length ? s.layersHint : s.needZoneFirst}>
          <div className="flex gap-1.5 flex-wrap mb-2">
            <button type="button" className="pl-btn pl-btn-sm pl-btn-line" disabled={!recipe.zones.length} onClick={() => addLayer('color')}>{s.addColor}</button>
            <button type="button" className="pl-btn pl-btn-sm pl-btn-line" disabled={!recipe.zones.length || !logoIds.length} onClick={() => addLayer('logo')}>{s.addLogo}</button>
            <button type="button" className="pl-btn pl-btn-sm pl-btn-line" disabled={!recipe.zones.length} onClick={() => addLayer('pattern')}>{s.addPattern}</button>
          </div>
          <div className="flex flex-col gap-1">
            {recipe.layers.map((l, i) => (
              <div key={l.id} className={`flex items-center gap-1 rounded ${selLayer?.id === l.id ? 'bg-[var(--bg-3)]' : ''}`}>
                <button type="button" onClick={() => setSelected({ type: 'layer', id: l.id })} className="flex-1 text-left text-[12px] px-2 py-1.5 text-[var(--fg-2)]">
                  {l.kind === 'color' && <span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-[var(--line)]" style={{ background: l.color }} />}
                  {layerLabel(l)}
                </button>
                <button type="button" title={s.up} className="text-[11px] px-1 text-[var(--fg-3)]" disabled={i === 0} onClick={() => moveLayer(l.id, -1)}>↑</button>
                <button type="button" title={s.down} className="text-[11px] px-1 text-[var(--fg-3)]" disabled={i === recipe.layers.length - 1} onClick={() => moveLayer(l.id, 1)}>↓</button>
                <button type="button" title={s.hide} className="text-[11px] px-1 text-[var(--fg-3)]" onClick={() => setLayer(l.id, { hidden: !l.hidden })}>{l.hidden ? '○' : '●'}</button>
              </div>
            ))}
          </div>

          {selLayer && (
            <div className="mt-2 p-2 rounded bg-[var(--bg-2)]" data-custom-layer-editor>
              <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5">
                <span className="w-24 shrink-0">{s.zone}</span>
                <select value={selLayer.zone} onChange={(e) => setLayer(selLayer.id, { zone: e.target.value })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                  {recipe.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </label>

              {selLayer.kind === 'color' && (
                <>
                  <ColorPick label={s.color} value={selLayer.color} onChange={(v) => setLayer(selLayer.id, { color: v })} palette={palette} />
                  <Slider label={s.shine} value={selLayer.gloss ?? 0.6} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { gloss: v })} />
                  <Slider label={s.texture} value={selLayer.contrast ?? 1} min={0} max={3} step={0.05} onChange={(v) => setLayer(selLayer.id, { contrast: v })} />
                </>
              )}

              {selLayer.kind === 'logo' && (
                <>
                  {logoIds.length > 1 && (
                    <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><span className="w-24 shrink-0">{s.logo}</span>
                      <select value={selLayer.logo} onChange={(e) => setLayer(selLayer.id, { logo: e.target.value })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                        {logoIds.map((id) => <option key={id} value={id}>{recipe.logos[id].name}</option>)}
                      </select>
                    </label>
                  )}
                  <Slider label={s.size} value={selLayer.width} min={10} max={1600} onChange={(v) => setLayer(selLayer.id, { width: v })} suffix=" px" />
                  <Slider label={s.rotation} value={selLayer.rotation || 0} min={-180} max={180} onChange={(v) => setLayer(selLayer.id, { rotation: v })} suffix="°" />
                  <ColorPick label={s.oneColor} value={selLayer.tint || '#ffffff'} onChange={(v) => setLayer(selLayer.id, { tint: v })} palette={['#ffffff', '#1d1d1f', ...palette]} />
                  {selLayer.tint && <button type="button" className="text-[11px] underline text-[var(--fg-3)] mb-1.5" onClick={() => setLayer(selLayer.id, { tint: '' })}>{s.ownColors}</button>}
                  <Slider label={s.texture} value={selLayer.contrast ?? 1} min={0} max={3} step={0.05} onChange={(v) => setLayer(selLayer.id, { contrast: v })} />
                  <Slider label={s.opacity} value={selLayer.opacity ?? 1} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { opacity: v })} />
                </>
              )}

              {selLayer.kind === 'pattern' && (
                <>
                  <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><span className="w-24 shrink-0">{s.motif}</span>
                    <select value={selLayer.tile} onChange={(e) => setLayer(selLayer.id, { tile: e.target.value, gap: e.target.value === 'logo' ? (selLayer.gap || 10) : 0 })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                      {logoIds.map((id) => <option key={id} value="logo">{s.tileLogo}</option>).slice(0, 1)}
                      {GENERIC_TILES.map((k) => <option key={k} value={k}>{s.tiles[k]}</option>)}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><span className="w-24 shrink-0">{s.layout}</span>
                    <select value={selLayer.layout} onChange={(e) => setLayer(selLayer.id, { layout: e.target.value })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                      {LAYOUTS.map((k) => <option key={k} value={k}>{s.layouts[k]}</option>)}
                    </select>
                  </label>
                  <Slider label={s.size} value={selLayer.size} min={6} max={400} onChange={(v) => setLayer(selLayer.id, { size: v })} suffix=" px" />
                  <Slider label={s.spacing} value={selLayer.gap} min={0} max={300} onChange={(v) => setLayer(selLayer.id, { gap: v })} suffix=" px" />
                  <Slider label={s.rotation} value={selLayer.angle || 0} min={-90} max={90} onChange={(v) => setLayer(selLayer.id, { angle: v })} suffix="°" />
                  <Slider label={s.alternate} value={selLayer.alternate || 0} min={0} max={180} step={15} onChange={(v) => setLayer(selLayer.id, { alternate: v })} suffix="°" />
                  {selLayer.tile === 'logo'
                    ? <ColorPick label={s.oneColor} value={selLayer.tint || '#ffffff'} onChange={(v) => setLayer(selLayer.id, { tint: v })} palette={['#ffffff', '#1d1d1f', ...palette]} />
                    : <ColorPick label={s.color} value={selLayer.colorA} onChange={(v) => setLayer(selLayer.id, { colorA: v })} palette={palette} />}
                  {selLayer.tile !== 'logo' && <ColorPick label={s.ground} value={selLayer.colorB || '#ffffff'} onChange={(v) => setLayer(selLayer.id, { colorB: v })} palette={palette} />}
                  <Slider label={s.opacity} value={selLayer.opacity ?? 1} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { opacity: v })} />
                </>
              )}
              <div className="flex text-[11px] mt-1"><button type="button" className="underline text-red-500 ml-auto" onClick={() => removeLayer(selLayer.id)}>{s.remove}</button></div>
            </div>
          )}
        </Section>

        <Section title={s.secProduct} hint={recipe.origin?.name ? s.productHintFrom.replace('{0}', recipe.origin.name) : s.productHint}>
          <div data-custom-save-product>
            <input
              value={customerName}
              onChange={(e) => { setCustomerName(e.target.value); setSaved(null); }}
              placeholder={s.customerNamePh}
              aria-label={s.customerName}
              className="w-full text-[12px] mb-2 px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)]"
            />
            <button type="button" className="pl-btn pl-btn-sm pl-btn-acid" disabled={!recipe.photo || !customerName.trim()} onClick={saveAsProduct}>{s.saveAsProduct}</button>
            {saved && (
              <div className="mt-2 text-[11px] text-[var(--fg-2)] leading-snug" data-custom-saved>
                <p className="mb-1">{s.savedAs.replace('{0}', saved.name).replace('{1}', saved.sku)}</p>
                <div className="flex gap-3">
                  <button type="button" className="underline" onClick={() => navigate(`${base}/`)}>{s.showInTable}</button>
                  <button type="button" className="underline" onClick={() => navigate(`${base}/catalog`)}>{s.showInCatalog}</button>
                </div>
              </div>
            )}
          </div>
        </Section>

        <Section title={s.secSave} hint={s.saveHint}>
          <div className="flex gap-2 flex-wrap pb-4">
            <button type="button" className="pl-btn pl-btn-sm pl-btn-line" onClick={saveRecipe} disabled={!recipe.photo}>{s.saveRecipe}</button>
            <label className="pl-btn pl-btn-sm pl-btn-line cursor-pointer">{s.openRecipe}<input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files[0] && openRecipe(e.target.files[0])} /></label>
          </div>
        </Section>
      </aside>
    </div>
  );
}
