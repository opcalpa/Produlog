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
import { getGuestWorkspaceId } from '../../lib/workspaceKey';
import { customerFromDesign, matchCustomers, applyCustomer, hasWork } from '../../lib/customizer/customers';
import {
  loadImage, imageDataOf, canvasOf, createPhotoCache, renderDesign,
  layersInDrawOrder, PRODUCT_ZONE, allZones, zoneById, productZoneOf, editableZone, defaultGloss, FINISH_GLOSS, FINISH_GROUPS,
} from '../../lib/customizer/compose';
import { keyOutBackground, trimTransparent, logoPalette } from '../../lib/customizer/logo';
import { LAYOUTS, GENERIC_TILES, LINE_TILES, genericTileSvg } from '../../lib/customizer/pattern';
import { instructedPatterns, patternEntries } from '../../lib/customizer/patternInstruction';
import { exampleRecipe, EXAMPLE_RECIPE } from './example';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDemoMode } from '../demo/DemoContext';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useCustomStore from '../../store/useCustomStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { getActiveWorkspaceId } from '../../lib/workspaceKey';
import { applyCustomEdition, updateCustomEdition, skuIndexOf, nameIndexOf } from '../../lib/customizer/edition';
import { newDraftId, draftToContinue, draftForEdition, blankFromDesign, allDesigns } from '../../lib/customizer/drafts';
import { emptyHistory, record, undo as undoStep, redo as redoStep } from '../../lib/customizer/history';
import { handlesOf, handleAt, scaleFromCorner, rotateFromKnob, cursorFor } from '../../lib/transformGesture';
import { hitNodes, zoneAtPoint, growMask, featherMask, snapPrompt, colourAgreement, chooseTool, zoneParts, maskArea, fitToNeighbours, outlineOf, gridOutline } from '../../lib/customizer/mask';
import { maskToPolygon, pickParts, smoothContour, simplifyClosed, partPrompts, partChoices } from '../../lib/customizer/contour';
import { logosInUse, swapLogo, clubColours } from '../../lib/customizer/club';
import { kitGroups } from '../../lib/customizer/kitColours';
import useProfileStore from '../../store/useProfileStore';
import TryLinkQr from './TryLinkQr';
import { depthFromGray, normalsFromDepth } from '../../lib/customizer/surface';
import { webAddress } from '../../lib/customizer/address';
import { savePolishes, loadPolishes, KEEP_POLISHES, polishOwnerKey, polishScope } from '../../lib/customizer/polishStore';
import { requestPolish, logoDrift, inkAlpha, inventedMarks, recolouredMask, markAgreement, meanColour, requestParts, productBox, registerBoxes, panelColourMatch, instructedSpill } from '../../lib/customizer/polish';
import { nearestAspect, padToAspect, hexToRgb, restoreMark, markSurface } from '../../lib/customizer/paint';
import { importStoreAsTable } from '../../lib/feedImport';
import { liveImagesOf } from '../../lib/imageResolve';
import { trackActivation, FUNNEL } from '../../lib/activation';
import { publishTryLink, publishPresentation, getShareStats } from '../../lib/shareCatalog';
import PresentationView from '../share/PresentationView';
import useGuestModal from '../../store/useGuestModal';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogsStore from '../../store/useCatalogsStore';
import { findCustomLine, customHeaderId, customLineDocument, CUSTOM_LINE_KIND, PROPOSAL_KIND, findProposal, proposalStyles } from '../../lib/customizer/customLine';
import { proposalDocument, withProposalPage } from '../../lib/customizer/proposal';
import { supabase } from '../../lib/supabase';
import { customTitle, pageLook, mailtoHref, parseDetails, swatchChoices, pageSwatches } from '../../lib/customizer/presentation';
import { replyAddress, contactOf, withContact } from '../../lib/brandContacts';
import { imageUrlsOf } from '../table/cellDisplay';

/** The row's product photo: first image cell URL, else its library main image. */
function rowPhoto(headers, row, folders, liveImages = null) {
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    if (h?.type !== 'image' && h?.type !== 'image-library') continue;
    const url = imageUrlsOf(row.cells[i] ?? '')[0];
    if (url) return url;
  }
  const skuIdx = skuIndexOf(headers);
  const sku = skuIdx >= 0 ? String(row.cells[skuIdx] || '').trim() : '';
  if (!sku) return '';
  const imgs = (liveImages || liveImagesOf(folders)).filter((im) => (im.tags?.skus || []).includes(sku));
  const main = imgs.find((im) => (im.tags?.roles || []).includes('main')) || imgs[0];
  return main?.src || '';
}

const STORE_KEY = 'pl-custom-studio-v1';
const MAX_PHOTO = 2048;
const MAX_LOGO = 900;

let idSeq = 0;
const newId = (p) => `${p}-${Date.now().toString(36)}-${(idSeq++).toString(36)}`;

// The open design belongs to ONE brand (mätt 2026-11-06: one key for the whole
// browser carried a club's logo from a demo into a real account, and "Spara som
// produkt" then wrote it into whichever brand was active). Same scope as every
// other store: the workspace, and in the demo the chosen demo brand.
function studioKey() {
  const ws = getActiveWorkspaceId();
  if (ws) return `ws-${ws}-${STORE_KEY}`;
  let demo = '';
  try { if (window.location.pathname.startsWith('/demo')) demo = sessionStorage.getItem('produlog-demo-brand') || ''; } catch { /* blocked */ }
  return demo ? `demo-${demo}-${STORE_KEY}` : `${STORE_KEY}-unscoped`;
}
// The old browser-wide key is never read again (it is the leak); it goes.
try { localStorage.removeItem(STORE_KEY); } catch { /* blocked */ }

function readStored(key = studioKey()) {
  try { const r = JSON.parse(localStorage.getItem(key) || 'null'); return r && r.zones ? r : null; } catch { return null; }
}
function writeStored(r, key = studioKey()) {
  try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* full or blocked: the design still renders */ }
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

/** While an AI step runs: a spinner and the seconds so far, so it never looks stuck
 *  (Calle 2026-11-06: "en tydligare mus tänkare medan AI jobbar"). */
function Working({ label }) {
  const [sec, setSec] = useState(0);
  useEffect(() => { const t0 = Date.now(); const id = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 500); return () => clearInterval(id); }, []);
  return (
    <span className="inline-flex items-center gap-1.5" data-custom-working>
      <span className="inline-block w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden />
      <span>{label}</span>
      <span className="tabular-nums opacity-70">{sec} s</span>
    </span>
  );
}

function Chevron({ open }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0 text-[var(--fg-3)] transition-transform" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>
      <path d="M3.5 1.5 L7 5 L3.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Kort custom-panel-collapse: every section folds; the title is the button.
/**
 * ⓘ: the how and the why behind a control (kort custom-help-behind-info). Hover
 * shows it as a tooltip, a click or Enter opens it, Esc or a click elsewhere closes.
 * The panel shows tools; the manual lives here.
 */
function Info({ text, align = 'left' }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    const away = () => setOpen(false);
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', away);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', away); };
  }, [open]);
  if (!text) return null;
  return (
    <span className="relative inline-flex shrink-0">
      <button type="button" title={open ? undefined : text} aria-label={text} aria-expanded={open} data-custom-info
        onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        className="w-5 h-5 inline-flex items-center justify-center rounded-full text-[12px] text-[var(--fg-3)] hover:text-[var(--fg)] hover:bg-[var(--bg-2)]">ⓘ</button>
      {open && (
        <span role="tooltip" onPointerDown={(e) => e.stopPropagation()}
          className={`absolute z-30 top-6 ${align === 'right' ? 'right-0' : 'left-0'} w-60 p-2.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[11px] leading-snug text-[var(--fg-2)] shadow-lg normal-case font-normal tracking-normal`}>
          {text}
        </span>
      )}
    </span>
  );
}

/**
 * How a logo is coloured (kort custom-logo-recolour-by-colour): its own colours,
 * the outline kept with a new fill, or one colour. All three visible, so going
 * back to the logo's own colours is one click in the same row.
 */
function RecolourRow({ layer, setLayer, palette, s }) {
  const mode = !layer.tint ? 'own' : layer.tintMode === 'keepInk' ? 'keepInk' : 'one';
  const pick = (m) => {
    if (m === 'own') setLayer(layer.id, { tint: '', tintMode: undefined });
    else setLayer(layer.id, { tint: layer.tint || '#ffffff', tintMode: m });
  };
  return (
    <div className="mb-1.5" data-custom-recolour={mode}>
      <div className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5">
        <span className="w-24 shrink-0">{s.colours}</span>
        <div className="pl-segmented flex-1">
          {['own', 'one', 'keepInk'].map((m) => (
            <button key={m} type="button" title={s.recolourHints[m]} className={mode === m ? 'active' : ''} onClick={() => pick(m)}>{s.recolourModes[m]}</button>
          ))}
        </div>
      </div>
      {mode !== 'own' && <ColorPick label={s.color} value={layer.tint} onChange={(v) => setLayer(layer.id, { tint: v })} palette={['#ffffff', '#1d1d1f', ...palette]} />}
    </div>
  );
}

/**
 * Kort custom-studio-shell: one "+ Lägg till" per area instead of three buttons, and
 * the line says WHERE it lands ("Lägg till på hela produkten"), so a colour meant for
 * the logo is never added to the whole shoe by mistake (Calle 2026-11-09).
 */
function AddMenu({ label, items, onPick, s, bare = false, button = null }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    const away = () => setOpen(false);
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', away);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', away); };
  }, [open]);
  return (
    <div className={`relative flex items-center gap-2 ${bare ? '' : 'mt-1.5'}`} data-custom-area-add={bare ? undefined : ''} data-custom-new-area={bare ? '' : undefined} onPointerDown={(e) => e.stopPropagation()}>
      {!bare && <span className="text-[11px] text-[var(--fg-3)] truncate">{label}</span>}
      <button type="button" className={bare ? 'pl-btn pl-btn-sm pl-btn-line shrink-0' : 'pl-btn pl-btn-sm pl-btn-line ml-auto shrink-0'} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-custom-add-menu={bare ? undefined : ''}>{button || s.addMenu}</button>
      {open && (
        <div role="menu" ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className={`absolute right-0 top-full mt-1 z-30 flex flex-col ${bare ? 'w-[230px]' : 'min-w-[140px] whitespace-nowrap'} py-1 rounded border border-[var(--line)] bg-[var(--bg)] shadow-lg`}>
          {items.map(([kind, text, tip]) => (
            <button key={kind} type="button" role="menuitem" title={tip || undefined} data-custom-menu-item={kind} className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]"
              onClick={() => { setOpen(false); onPick(kind); }}>{text}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The eye: one look for "hide" on a layer and on what lies on it (UX-rond 2026-11-12). */
function Eye({ off, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      <path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" /><circle cx="10" cy="10" r="2.4" />
      {off && <path d="M3.5 3.5l13 13" />}
    </svg>
  );
}

const TOOL_ICONS = {
  select: <path d="M5 3l11 7-5 1.2L9 17z" fill="currentColor" />,
  // "Klicka på ytan": a sight on a spot (UX-rond 2026-11-12: the slanted wand read as "draw").
  wand: <><circle cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="10" cy="10" r="1.7" fill="currentColor" /><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></>,
  poly: <><path d="M3.5 15.5L6 7l8-3.5L16.5 12 9 16.5z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><circle cx="6" cy="7" r="1.6" fill="currentColor" /><circle cx="14" cy="3.5" r="1.6" fill="currentColor" /><circle cx="16.5" cy="12" r="1.6" fill="currentColor" /></>,
  paint: <><path d="M15.5 2.5l2 2-8 8-2-2z" fill="currentColor" /><path d="M7 11.5c-2 0-3.5 1.5-3.5 3.5 0 .8-.5 1.5-1.5 1.5 3 1.5 7 .5 7-3z" fill="currentColor" /></>,
  parts: <><path d="M10 2l1.6 3.9L15.5 7.5l-3.9 1.6L10 13l-1.6-3.9L4.5 7.5l3.9-1.6z" fill="currentColor" /><path d="M15.5 12.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" fill="currentColor" /></>,
};

/**
 * Kort custom-canvas-toolbar: the tools live by the picture, not three levels down
 * in the panel (Photoshop, Procreate, Canva). The verb is the button; the tooltip
 * says the key. The palette floats on the stage's left edge, so the picture keeps
 * its width and the top bar keeps its one line.
 */
function ToolPalette({ s, tool, onPick, onFindParts, findBusy, partsOpen }) {
  const btn = (id, label, key, onClick, active, extra = {}) => (
    <button key={id} type="button" onClick={onClick} aria-label={label} aria-pressed={active}
      title={key ? `${label} (${key})` : label} data-custom-tool={id} {...extra}
      className={`w-9 h-9 inline-flex items-center justify-center rounded-md ${active ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--fg-2)] hover:bg-[var(--bg-2)] hover:text-[var(--fg)]'} disabled:opacity-40`}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>{TOOL_ICONS[id]}</svg>
    </button>
  );
  return (
    <div className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] shadow-md"
      role="toolbar" aria-label={s.toolsLabel} data-custom-toolbar data-tour="studio-tools" onPointerDown={(e) => e.stopPropagation()}>
      {btn('select', s.toolSelect, 'V', () => onPick('select'), tool === 'select')}
      {btn('wand', s.wandMode, 'W', () => onPick('wand'), tool === 'wand')}
      {btn('poly', s.polyMode, 'P', () => onPick('poly'), tool === 'poly')}
      {btn('paint', s.paintMode, 'B', () => onPick('paint'), tool === 'paint', { 'data-custom-zone-paint': '' })}
      <span className="h-px my-0.5 bg-[var(--line)]" />
      {btn('parts', s.partsBtn, null, onFindParts, partsOpen, { disabled: findBusy || partsOpen, 'data-custom-find-parts': '' })}
    </div>
  );
}

/** Kort custom-one-primary-action: the less used file actions, one click away. */
function MoreMenu({ label, children, text = null, data = null }) {
  const [open, setOpen] = useState(null); // the button's rect while open (the top bar clips, so the menu is fixed)
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => { if (e.key === 'Escape') setOpen(null); };
    const away = () => setOpen(null);
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', away);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', away); };
  }, [open]);
  return (
    <div className="relative" onPointerDown={(e) => e.stopPropagation()} data-custom-more>
      <button type="button" className={`pl-btn pl-btn-sm pl-btn-line ${text ? '' : 'px-2'}`} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={!!open} {...(data ? { [data]: '' } : {})}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOpen((v) => (v ? null : { top: r.bottom + 4, right: window.innerWidth - r.right })); }}>{text || '⋯'}</button>
      {open && (
        <div role="menu" className="fixed z-50 flex flex-col min-w-[200px] w-max max-w-[320px] py-1 rounded border border-[var(--line)] bg-[var(--bg)] shadow-lg" style={{ top: open.top, right: open.right }}
          onClick={(e) => { if (e.target.closest('button')) setOpen(null); }}>
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Kort custom-share-dialog-shows-the-whole-page: the child drawn at the page's real width (1100 px) and
 * scaled down to the box, both ways when it fits at 0.55 or more; under that the box scrolls.
 */
function ScaledPreview({ children, width = 1100, bg }) {
  const boxRef = useRef(null); const innerRef = useRef(null);
  const [fit, setFit] = useState({ k: 1, h: 0 });
  useEffect(() => {
    const box = boxRef.current; const inner = innerRef.current; if (!box || !inner) return undefined;
    const measure = () => {
      const bw = box.clientWidth; const bh = box.clientHeight; const ih = inner.scrollHeight;
      if (!bw || !ih) return;
      const kw = bw / width; const kh = bh / ih;
      const k = Math.min(1, Math.max(0.55, Math.min(kw, kh)), kw);
      setFit((f) => (Math.abs(f.k - k) > 0.005 || f.h !== ih ? { k, h: ih } : f));
    };
    const ro = new ResizeObserver(measure); ro.observe(box); ro.observe(inner); measure();
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={boxRef} className="w-full h-full overflow-auto" style={{ background: bg }} data-custom-send-scale={fit.k.toFixed(2)}>
      <div style={{ width: width * fit.k, height: fit.h * fit.k, margin: '0 auto' }}>
        <div ref={innerRef} style={{ width, transform: `scale(${fit.k})`, transformOrigin: 'top left' }}>{children}</div>
      </div>
    </div>
  );
}

/** An icon button whose tooltip says what it does (Calle 2026-11-12: icons, not sentences). */
function IconBtn({ label, onClick, data, children }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className="p-1.5 rounded hover:bg-[var(--bg-2)] hover:text-[var(--fg)]" {...(data ? { [data]: '' } : {})}>
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
    </button>
  );
}

/** Kort custom-stale-ai-picture-says-so: an AI picture made before the latest change, marked where it is chosen. */
function OlderBadge({ label }) {
  return <span className="absolute left-0.5 top-0.5 text-[9px] leading-none px-1 py-0.5 rounded bg-[var(--bg)] text-[var(--fg-2)]" data-custom-polish-older>{label}</span>;
}

/**
 * Kort custom-selected-object-bar: what you can do to the selected thing, right above
 * it on the picture (Canva's context bar, Photoshop's Color Overlay one click away).
 * A logo: As the file · swatches (= one colour) · keep the outline. A colour or a
 * pattern: swatches. An area: its edge. ⋯ opens everything in the panel.
 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Kort custom-area-shape-sliders: Rundare as a share, Större / mindre around "as drawn". */
const pct = (v) => `${Math.round(v * 100)}%`;
const signedPct = (v) => (Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}`);

/**
 * Kort custom-curve-nodes: a smoothed edge as the few nodes worth dragging. The
 * tolerance grows until at most `max` are left; the edge between them is drawn as a
 * curve (outlineOf), so fewer nodes do not mean a jagged edge.
 */
const fewNodes = (pts, w, h, max) => {
  let eps = Math.max(1.5, Math.hypot(w, h) * 0.002);
  let out = simplifyClosed(pts, eps);
  while (out.length > max) { eps *= 1.3; out = simplifyClosed(pts, eps); }
  return out.map(([x, y]) => [Math.round(x), Math.round(y)]);
};
const BAR_DOCK = { left: 12, top: 12 };
const BAR_POS_KEY = 'produlog_custom_bar_pos';

function SelectedBar({ s, at, layer, zone, swatches, setLayer, setZone, onMore, onShapeCommit, onMove, onHand, alt }) {
  const sw = (c, active, onClick) => (
    <button key={c} type="button" title={c} onClick={onClick} aria-pressed={active}
      className={`w-5 h-5 rounded-full border ${active ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg)]' : ''} border-[var(--line)]`} style={{ background: c }} />
  );
  const picker = (value, onChange) => (
    <label className="relative w-5 h-5 rounded-full border border-[var(--line)] overflow-hidden cursor-pointer" title={s.barOwnColour}
      style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
      <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
    </label>
  );
  const seg = 'text-[11px] px-2 py-1 rounded';
  const mini = (label, value, onChange, id, { min = 0, format = pct, onReset, onCommit, title } = {}) => (
    <label key={id} className="flex items-center gap-1 text-[11px] text-[var(--fg-3)] pl-1" title={title || `${label} ${format(value)}`} data-custom-bar-slider={id}>
      <span>{label}</span>
      <input type="range" min={min} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} onDoubleClick={onReset} onPointerUp={onCommit} className={min < 0 ? "w-28" : "w-20"} />
      <span className="tabular-nums w-8 text-right text-[var(--fg-2)]">{format(value)}</span>
    </label>
  );
  let body = null;
  if (layer?.kind === 'logo') {
    const mode = !layer.tint ? 'own' : layer.tintMode === 'keepInk' ? 'keepInk' : 'one';
    const tint = (c) => setLayer(layer.id, { tint: c, tintMode: mode === 'keepInk' ? 'keepInk' : 'one' });
    body = (
      <>
        <span className="text-[11px] text-[var(--fg-3)] pl-1">{s.colours}</span>
        <button type="button" className={`${seg} ${mode === 'own' ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--fg-2)] hover:bg-[var(--bg-2)]'}`} onClick={() => setLayer(layer.id, { tint: '', tintMode: undefined })} title={s.recolourHints.own}>{s.recolourModes.own}</button>
        {swatches.map((c) => sw(c, mode !== 'own' && layer.tint === c, () => tint(c)))}
        {picker(layer.tint, tint)}
        <label className="flex items-center gap-1 text-[11px] text-[var(--fg-2)] pl-1" title={s.recolourHints.keepInk}>
          <input type="checkbox" checked={mode === 'keepInk'} disabled={mode === 'own'} onChange={(e) => setLayer(layer.id, { tintMode: e.target.checked ? 'keepInk' : 'one' })} />{s.recolourModes.keepInk}
        </label>
      </>
    );
  } else if (layer?.kind === 'color') {
    body = <>{swatches.map((c) => sw(c, layer.color === c, () => setLayer(layer.id, { color: c })))}{picker(layer.color, (c) => setLayer(layer.id, { color: c }))}{mini(s.shine, layer.gloss ?? 0.6, (v) => setLayer(layer.id, { gloss: v }), 'gloss')}</>;
  } else if (layer?.kind === 'pattern') {
    body = <>{swatches.map((c) => sw(c, layer.colorA === c, () => setLayer(layer.id, { colorA: c })))}{picker(layer.colorA, (c) => setLayer(layer.id, { colorA: c }))}</>;
  }
  // Kort custom-fill-opacity: every fill's coverage, right where the hand is.
  if (layer && body) body = <>{body}{mini(s.opacity, layer.opacity ?? 1, (v) => setLayer(layer.id, { opacity: v }), 'opacity')}</>; else if (zone) {
    // Kort custom-area-shape-sliders: the two things one tunes by eye, where the hand is.
    body = (
      <>
        {mini(s.round, zone.round || 0, (v) => setZone(zone.id, { round: v }), 'round', { title: s.roundTip, onReset: () => setZone(zone.id, { round: 0 }), onCommit: () => onShapeCommit('round') })}
        {mini(s.grow, zone.grow || 0, (v) => setZone(zone.id, { grow: v }), 'grow', { min: -1, format: signedPct, title: s.growTip, onReset: () => setZone(zone.id, { grow: 0 }), onCommit: () => onShapeCommit('grow') })}
      </>
    );
  }
  if (!body) return null;
  return (
    <div className="absolute z-20 flex items-center gap-1.5 px-1.5 py-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] shadow-md whitespace-nowrap"
      style={{ left: at.left, top: at.top }} onPointerDown={(e) => e.stopPropagation()} data-custom-selected-bar
      onPointerEnter={() => onHand?.(true, false)} onPointerLeave={() => onHand?.(false, false)}
      onInput={(e) => { if (zone && e.target?.type === 'range') onHand?.(true, true); }}>
      {/* Kort custom-bar-dock: the bar sits in the canvas corner, off the product; the grip
          moves it anywhere, a double-click sends it home (Calle 2026-11-09). */}
      <span role="button" tabIndex={-1} title={s.barMove} aria-label={s.barMove} data-custom-bar-grip
        className="cursor-grab active:cursor-grabbing select-none text-[12px] leading-none px-0.5 text-[var(--fg-3)] hover:text-[var(--fg)] touch-none"
        onDoubleClick={() => onMove(null)}
        onPointerDown={(e) => {
          e.preventDefault(); e.stopPropagation();
          const bar = e.currentTarget.parentElement; const stage = bar.parentElement;
          const sr = stage.getBoundingClientRect(); const br = bar.getBoundingClientRect();
          const dx = e.clientX - br.left; const dy = e.clientY - br.top;
          const at = (ev) => ({
            left: Math.round(clamp(ev.clientX - sr.left - dx, 0, sr.width - br.width)),
            top: Math.round(clamp(ev.clientY - sr.top - dy, 0, sr.height - br.height)),
          });
          const move = (ev) => onMove(at(ev), false);
          const up = (ev) => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); onMove(at(ev), true); };
          window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
        }}>⠿</span>
      {alt && (
        <span className="flex items-center gap-0.5" title={s.partAltTip} data-custom-part-alt>
          <button type="button" className={`${seg} border border-[var(--line)] text-[var(--fg-2)] hover:bg-[var(--bg-2)] disabled:opacity-35`} disabled={!alt.smaller} onClick={() => alt.step(-1)} data-custom-part-smaller>{s.partSmaller}</button>
          <button type="button" className={`${seg} border border-[var(--line)] text-[var(--fg-2)] hover:bg-[var(--bg-2)] disabled:opacity-35`} disabled={!alt.larger} onClick={() => alt.step(1)} data-custom-part-larger>{s.partLarger}</button>
          <span className="w-px h-4 bg-[var(--line)]" />
        </span>
      )}
      {body}
      <span className="w-px h-4 bg-[var(--line)]" />
      <button type="button" className="text-[13px] px-1.5 text-[var(--fg-2)] hover:text-[var(--fg)]" title={s.barMore} aria-label={s.barMore} onClick={onMore}>⋯</button>
    </div>
  );
}

function Section({ id, tour, title, hint, info, note, children, right, open = true, onToggle, summary }) {
  return (
    <section className="border-b border-[var(--line)] py-3" data-custom-section={id} data-tour={tour} data-open={open ? 'true' : 'false'}>
      <div className={`flex items-center justify-between ${open ? 'mb-2' : ''}`}>
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex items-center gap-1.5 text-left min-w-0">
          <Chevron open={open} />
          <h3 className="text-[12px] font-medium text-[var(--fg)] truncate">{title}</h3>
          {!open && summary ? <span className="text-[11px] text-[var(--fg-3)] truncate">· {summary}</span> : null}
        </button>
        {/* Kort custom-studio-shell: a closed section is quiet, its ⓘ shows once it is open. */}
        {open && (info || hint) ? <span className="ml-1 mr-auto"><Info text={[info, hint].filter(Boolean).join(' ')} /></span> : <span className="mr-auto" />}
        {right}
      </div>
      {open && note && <p className="text-[11px] text-[var(--fg-3)] mb-2 leading-snug">{note}</p>}
      {open && children}
    </section>
  );
}

/** What a polish was made from: a newer design makes the AI version stale. */
/**
 * Kort custom-polish-colour-as-instruction: the visible colour layers as { part, hex } for the
 * AI. The area's own name is the part ("Sidan", "Heel tab"); a numbered default name or the
 * whole product says where on the map instead. The topmost colour on an area wins. An area whose
 * Kant is Tryckt goes as edge 'exact' (only that shape); everything else as 'part'.
 */
/** The server's cleanNote rule (custom-polish/index.ts): would a sentence of the note be taken out? */
const NOTE_GUARDED = /\b(crop(s|ped)?|reframe|frame|background|backdrop|logos?|emblems?|crests?|texts?|letters?|words?|remove|delete|replace|ignore|instead|beskär\w*|bakgrund\w*|logg\w*|logotyp\w*|texten|ta bort|ersätt\w*|ignorera)\b/i;
export const noteDropped = (note) => String(note || '').split(/(?<=[.!?])\s+/).some((x) => NOTE_GUARDED.test(x));
/** The map-only colour of an unnamed area that changes material and has no colour of its own. */
export const MATERIAL_MARK = '#ff00ff';
/** Kort custom-ai-colours-only-what-was-drawn: the asked colour outside every drawn area, as a multiple of the part's area. */
export const OVERFLOW_LIMIT = 3; // mätt 2026-11-12: bra svar 0,2–0,6, påhittad panel 8,9 (grannen 2,9)
export function recolourList(recipe, colours) {
  const byZone = new Map();
  for (const l of colours) byZone.set(l.zone, l);
  const isGeneric = (name) => !name || /^(yta|area|del|part)\s*\d+$/i.test(name);
  const out = [...byZone.values()].map((l) => {
    const hex = String(l.color || '').toLowerCase();
    if (l.zone === PRODUCT_ZONE.id) return { part: 'the whole product', hex, edge: 'part' };
    const zone = zoneById(recipe, l.zone);
    const name = String(zone?.name || '').trim();
    // Kort custom-recolour-edge-to-prompt: Kant = Tryckt means exactly this shape, not the part.
    // Kort custom-material-row-on-the-area: a new material is a panel, never a print, so the whole part.
    return { part: isGeneric(name) ? `the part painted ${hex} in image 2` : name, hex, edge: zone?.edge === 'print' && !zone?.finish ? 'exact' : 'part', ...(zone?.finish ? { material: zone.finish } : {}) };
  }).filter((r) => /^#[0-9a-f]{6}$/.test(r.hex));
  // Kort custom-area-material: an area with a new material and no colour of its own still goes,
  // "keep its colour". A numbered name is marked on the map in MATERIAL_MARK (map only).
  for (const zone of recipe.zones || []) {
    if (!zone.finish || byZone.has(zone.id)) continue;
    const name = String(zone.name || '').trim();
    out.push({ part: isGeneric(name) ? `the part marked ${MATERIAL_MARK} in image 2` : name, edge: 'part', material: zone.finish, mark: isGeneric(name) ? zone.id : undefined });
  }
  return out;
}

// productZone only when corrected, so a finish made before the correction existed stays current.
const designKeyOf = (r) => JSON.stringify([r.zones, r.layers, r.material || '', (r.photo || '').length, (r.surface?.depth || '').length, ...(r.productZone?.strokes?.length || r.productZone?.aiPts ? [r.productZone] : [])]);

function Slider({ label, value, min, max, step = 1, onChange, suffix = '', title, format, onReset, onCommit, data, disabled }) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5" title={title} {...(data ? { [data]: '' } : {})}>
      <span className="w-24 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={onReset} onPointerUp={onCommit} onKeyUp={onCommit} className="flex-1" />
      <span className="w-10 text-right tabular-nums">{format ? format(value) : `${Math.round(value * 10) / 10}${suffix}`}</span>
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

/** The imported row whose product link points at the pasted page, or null. */
function rowForProductPage(headers, rows, pageUrl) {
  const handleOf = (u) => {
    try { return decodeURIComponent(new URL(/^[a-z]+:\/\//i.test(u) ? u : `https://${u}`).pathname).replace(/\/+$/, '').split('/').pop().toLowerCase(); } catch { return ''; }
  };
  const want = handleOf(pageUrl);
  if (!want) return null;
  const linkCols = headers.map((h, i) => (/länk|link|url/i.test(h?.name || '') && h?.type !== 'image' && h?.type !== 'image-library' ? i : -1)).filter((i) => i >= 0);
  return rows.find((r) => linkCols.some((i) => handleOf(String(r.cells[i] || '')) === want)) || null;
}

const HIT_PX = 9; // node hit radius in SCREEN px (converted to photo px per zoom)
const KNOB_PX = 22; // the turn knob sits this many SCREEN px above the logo
// A slider, checkbox or colour well takes no typing: ⌘Z after dragging one undoes the drag
// (kort custom-area-shape-sliders: focus stayed on the slider and ⌘Z did nothing).
const NO_TYPING = /^(range|checkbox|radio|color|button)$/;
const isField = (t) => !!t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !NO_TYPING.test(t.type)));

/**
 * Calle 2026-11-18: a guest with no brand (the blank sandbox a landing link opens) has only the
 * sandbox's hidden sample table, products without a photo, so every pick was a dead end. They get
 * the two examples instead, each a working design.
 */
function ExamplePicker({ s, onPick }) {
  const items = [
    { id: 'apron', name: s.exampleApron, photo: '/demo-assets/maja/custom/apron-base.jpg' },
    { id: 'shoe', name: s.exampleShoe, photo: EXAMPLE_RECIPE.photo },
  ];
  return (
    <div className="w-full flex flex-col text-left" data-custom-example-picker>
      {items.map((it) => (
        <button key={it.id} type="button" onClick={() => onPick(it.id)} data-custom-example={it.id}
          className="flex items-center gap-2 px-2 py-1.5 rounded text-left hover:bg-[var(--bg-3)]">
          <img src={it.photo} alt="" className="w-9 h-9 object-cover rounded bg-white border border-[var(--line)] shrink-0" />
          <span className="flex-1 min-w-0 text-[12px] text-[var(--fg)] truncate">{it.name}</span>
        </button>
      ))}
    </div>
  );
}

/** Search the table's products; a click opens that product in the studio. */
function ProductPicker({ s, onPick, autoFocus = false }) {
  const headers = useTableStore((st) => st.headers);
  const rows = useTableStore((st) => st.rows);
  const folders = useImageStore((st) => st.folders);
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const nameIdx = nameIndexOf(headers); const skuIdx = skuIndexOf(headers);
    const needle = q.trim().toLowerCase();
    const live = liveImagesOf(folders);
    return rows
      .filter((r) => !r._groupHeader)
      .filter((r) => !needle || [nameIdx, skuIdx].some((i) => i >= 0 && String(r.cells[i] || '').toLowerCase().includes(needle)))
      .slice(0, 8)
      .map((r) => ({
        id: r.id,
        name: nameIdx >= 0 ? String(r.cells[nameIdx] || '') : r.id,
        sku: skuIdx >= 0 ? String(r.cells[skuIdx] || '') : '',
        photo: rowPhoto(headers, r, folders, live),
      }));
  }, [headers, rows, folders, q]);
  if (!rows.length) return <p className="text-[12px] text-[var(--fg-3)]">{s.pickNoRows}</p>;
  return (
    <div className="w-full text-left" data-custom-picker>
      <input
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        placeholder={s.pickPh}
        aria-label={s.pickPh}
        className="w-full text-[13px] px-3 py-2 rounded border border-[var(--line)] bg-[var(--bg)] mb-1"
      />
      <div className="flex flex-col max-h-[300px] overflow-y-auto">
        {items.map((it) => (
          <button key={it.id} type="button" onClick={() => onPick(it.id)} data-custom-pick-row={it.id}
            className="flex items-center gap-2 px-2 py-1.5 rounded text-left hover:bg-[var(--bg-3)]">
            {it.photo
              ? <img src={it.photo} alt="" className="w-9 h-9 object-cover rounded bg-white border border-[var(--line)] shrink-0" />
              : <span className="w-9 h-9 rounded border border-dashed border-[var(--line)] text-[9px] text-[var(--fg-4)] flex items-center justify-center shrink-0">{s.pickNoPhoto}</span>}
            <span className="flex-1 min-w-0">
              <span className="block text-[12px] text-[var(--fg)] truncate">{it.name}</span>
              {it.sku && <span className="block text-[10px] text-[var(--fg-3)] truncate">{it.sku}</span>}
            </span>
          </button>
        ))}
        {!items.length && <p className="text-[11px] text-[var(--fg-3)] px-2 py-1.5">{s.pickNone}</p>}
      </div>
    </div>
  );
}

export default function CustomStudioPage() {
  const lang = useLang();
  const s = STRINGS[lang] || STRINGS.en;
  const storeKeyRef = useRef(studioKey());
  const [recipe, setRecipeState] = useState(() => readStored(storeKeyRef.current) || { photo: '', zones: [], layers: [], logos: {} });
  // History (kort custom-undo-redo-keys): whole recipes, local to the studio.
  const recipeRef = useRef(recipe);
  const historyRef = useRef(emptyHistory());
  const [, setHistTick] = useState(0);
  const [node, setNode] = useState(null); // { zoneId, index } — the point last touched
  const [hover, setHover] = useState(null); // 'node' | 'edge' | null under the pointer
  const [brush, setBrush] = useState({ size: 60, softness: 0.5, erase: false });
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const viewRendered = useRef(view); viewRendered.current = view;
  const autoFit = useRef(true); // until the hand zooms or pans, the view follows the layout
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [picking, setPicking] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  // Kort custom-ai-find-all-areas: the AI's proposals, waiting for a yes or no.
  // { list: [{ mask (grid), poly (photo px), share, point }], gw, gh, cell, chosen: Set<index>, hover }
  const [parts, setParts] = useState(null);
  const [shapeBusy, setShapeBusy] = useState(false);
  const surfaceRef = useRef(null);
  const [surfaceReady, setSurfaceReady] = useState(0);
  // AI finish (kort custom-ai-polish): { key, recipe, img, warn, frame } for the design it was made from.
  // Kort custom-polish-keep-history skiva 2: the last three proposals, newest first, so "Prova
  // igen" never overwrites one (each cost ≈25 s); `pickId` is the one shown. Memory only.
  const [polishes, setPolishes] = useState([]);
  const [pickId, setPickId] = useState(null);
  const polishSeq = useRef(0);
  const polish = polishes.find((p) => p.id === pickId) || polishes[0] || null;
  const [polishBusy, setPolishBusy] = useState(false);
  const [showAi, setShowAi] = useState(true);
  const [urlOpen, setUrlOpen] = useState(false);
  const [url, setUrl] = useState('');
  const stageRef = useRef(null);
  const wrapRef = useRef(null);
  const liveRef = useRef(null);
  const cursorRef = useRef(null);
  const strokeRef = useRef(null);
  const nodeDragRef = useRef(null);
  const panRef = useRef(null);
  const spaceRef = useRef(false);
  const maskImgRef = useRef(null);
  const outlineRef = useRef(null);
  const [selected, setSelected] = useState(null); // { type: 'zone'|'layer', id }
  const [showZones, setShowZones] = useState(true);
  const [renamingZone, setRenamingZone] = useState(null);
  // Calle 2026-11-11: "svårt att dra baren och granska hur snyggt det blir om hela ytan blir
  // blå och full av noder". The hand in the panel (or on the bar) = you are LOOKING at the
  // result: a thin outline says which area; once a shape slider is touched, nothing at all.
  // The hand on the picture = you are editing: the blue area and its points, as before.
  const [handOff, setHandOff] = useState(false);
  // Kort custom-shape-open-keeps-tool: an area opened from its Shape row is LOOKED at, with
  // Markera still in hand. Its points can be dragged; a click beside them does not add one
  // and the brush does not paint until a drawing tool is picked.
  const [shapeOnly, setShapeOnly] = useState(null);
  // Kort custom-kit-drag-to-part: where a dragged colour would land, and the AI's other
  // parts at the last drop ("Mindre del · Större del").
  const [dropHint, setDropHint] = useState(null);
  const [partAlt, setPartAlt] = useState(null); // { zoneId, polys, index }
  const wandClickRef = useRef(null);
  const [tuning, setTuning] = useState(false);
  // Kort custom-customer-kit-from-url: what the customer's site gave, until Fabian picks.
  const [addrError, setAddrError] = useState(''); // kort custom-kit-address-without-https
  // Kort custom-messages-where-the-hand-is (UX-rond 2026-11-12): what a drop or a drag says is
  // shown on the picture, and what the AI picture says in its own section; the row at the top
  // is the tool's hint.
  const [canvasNote, setCanvasNote] = useState('');
  // Kort custom-colour-in-hand (Calle 2026-11-12): a colour or pattern clicked with nothing
  // selected is held, not laid on the whole product. The next click on the picture puts it down.
  const [inHand, setInHand] = useState(null); // { kind: 'color'|'pattern', color, tile?, colorB? }
  const inHandRef = useRef(null);
  inHandRef.current = inHand;
  const dropFillRef = useRef(null);
  const removeZoneRef = useRef(null);
  // A short answer with one action (Ångra), at the bottom of the picture.
  const [toast, setToast] = useState(null); // { text, label, run }
  const toastTimer = useRef(null);
  const showToast = useCallback((t) => { clearTimeout(toastTimer.current); setToast(t); if (t) toastTimer.current = setTimeout(() => setToast(null), 5000); }, []);
  const [polishMsg, setPolishMsg] = useState('');
  const noteTimer = useRef(null);
  const noteOnPicture = useCallback((text, ms = 5000) => {
    clearTimeout(noteTimer.current);
    setCanvasNote(text || '');
    if (text && ms) noteTimer.current = setTimeout(() => setCanvasNote(''), ms);
  }, []);
  const [kit, setKit] = useState(null); // { host, state: 'busy'|'done'|'failed', candidates: [{dataUrl, from}], used: [] }
  // Kort custom-bar-dock: where the user dragged the bar (stage px), remembered per browser; null = the corner.
  const [barPos, setBarPos] = useState(() => { try { return JSON.parse(localStorage.getItem(BAR_POS_KEY)) || null; } catch { return null; } });
  const moveBar = (pos, done) => {
    setBarPos(pos);
    if (done !== false) { try { if (pos) localStorage.setItem(BAR_POS_KEY, JSON.stringify(pos)); else localStorage.removeItem(BAR_POS_KEY); } catch { /* private window */ } }
  };
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const viewRef = useRef(null);
  const overlayRef = useRef(null);
  const cacheRef = useRef(null);
  const photoImgRef = useRef(null);
  const logoCanvases = useRef({});
  const dragRef = useRef(null);
  const transformRef = useRef(null); // a corner or the knob of the selected logo, mid-drag

  useEffect(() => { writeStored(recipe, storeKeyRef.current); }, [recipe]);
  // A member switching brand: the studio shows that brand's design, never the last one's.
  const activeWorkspace = useWorkspaceStore((st) => st.activeId);
  useEffect(() => {
    const key = studioKey();
    if (key === storeKeyRef.current) return;
    storeKeyRef.current = key;
    logoCanvases.current = {};
    historyRef.current = emptyHistory();
    setSelected(null);
    const fresh = readStored(key) || { photo: '', zones: [], layers: [], logos: {} };
    recipeRef.current = fresh; // the next change builds on THIS brand's design
    setRecipeState(fresh);
  }, [activeWorkspace]);

  /** Replace the recipe outside the history (or as a fresh start). */
  const setRecipe = useCallback((next, { fresh = false } = {}) => {
    const value = typeof next === 'function' ? next(recipeRef.current) : next;
    if (fresh) historyRef.current = emptyHistory();
    recipeRef.current = value;
    setRecipeState(value);
    setHistTick((n) => n + 1);
  }, []);
  /** Change the recipe as ONE undoable step (same `key` within a moment = same step). */
  const patch = useCallback((fn, opts = {}) => {
    const prev = recipeRef.current;
    const next = fn(structuredClone(prev));
    historyRef.current = record(historyRef.current, prev, opts);
    recipeRef.current = next;
    setRecipeState(next);
    setHistTick((n) => n + 1);
  }, []);
  const stepHistory = useCallback((dir) => {
    const res = (dir < 0 ? undoStep : redoStep)(historyRef.current, recipeRef.current);
    if (!res) return;
    setStatus(''); setCanvasNote('');
    historyRef.current = res.history;
    // Kort custom-send-dialog-holds: the message to the customer is not part of the drawing; ⌘Z never takes it.
    const cur = recipeRef.current;
    const kept = { ...res.recipe, sendMessage: cur.sendMessage, sendTo: cur.sendTo, sendTitle: cur.sendTitle, sendDetails: cur.sendDetails, sendHide: cur.sendHide };
    recipeRef.current = kept;
    setRecipeState(kept);
    setHistTick((n) => n + 1);
    setNode(null);
  }, []);
  const canUndo = historyRef.current.past.length > 0;
  const canRedo = historyRef.current.future.length > 0;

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
  // Kort custom-many-designs-per-product: WHICH design on this product is open
  // ({ id, originRowId, editionRowId }), and what was loaded, so opening a product
  // writes nothing until the user changes something.
  const draftParam = searchParams.get('draft');
  const [draft, setDraft] = useState({ id: null, originRowId: null, editionRowId: null });
  const draftRef = useRef(draft);
  const loadedRef = useRef({ recipe: null, name: '' });
  const drafts = useCustomStore((st) => st.drafts);
  const tableRows = useTableStore((st) => st.rows);
  const openDraft = (meta, rec, name) => {
    draftRef.current = meta;
    setDraft(meta);
    logoCanvases.current = {};
    setRecipe(rec, { fresh: true });
    setCustomerName(name || '');
    loadedRef.current = { recipe: recipeRef.current, name: name || '' };
    setSelected(null);
    setSaved(null);
    setPicking(false);
  };
  const goToDraft = (originRowId, id) => navigate(`${base}/custom?row=${encodeURIComponent(originRowId)}&draft=${encodeURIComponent(id)}&via=${encodeURIComponent(viaParam)}`, { replace: true });
  useEffect(() => {
    if (!rowParam) return;
    const { headers, rows } = useTableStore.getState();
    const store = useCustomStore.getState();
    const nameIdx = nameIndexOf(headers);
    const originOf = (row) => ({ rowId: row.id, name: nameIdx >= 0 ? String(row.cells[nameIdx] || '') : '' });

    // A saved edition opened from its row: its own design, on the original photo.
    const linked = draftForEdition(store, rowParam);
    if (linked) {
      if (!store.drafts[linked.id]) store.saveDraft(linked.id, linked);
      const origin = linked.originRowId && rows.find((r) => r.id === linked.originRowId);
      if (origin) { goToDraft(origin.id, linked.id); return; }
      const photoUrl = linked.recipe?.photoUrl;
      if (photoUrl) {
        const { photoUrl: _u, ...rec } = linked.recipe;  
        openDraft({ id: linked.id, originRowId: null, editionRowId: rowParam }, { zones: [], layers: [], logos: {}, ...structuredClone(rec), photo: photoUrl }, linked.customerName);
        return;
      }
      // The original photo is gone: open the saved picture as a new design, as before.
    }

    const row = rows.find((r) => r.id === rowParam);
    if (!row) { setStatus(s.rowMissing); return; }
    const photo = rowPhoto(headers, row, useImageStore.getState().folders);
    if (!photo) { setStatus(s.rowNoPhoto); return; }
    const live = new Set(rows.map((r) => r.id));
    const named = draftParam && store.drafts[draftParam]?.originRowId === row.id ? store.drafts[draftParam] : null;
    const pick = named || (draftParam ? null : draftToContinue(store.drafts, row.id, live));
    if (pick) {
      openDraft(
        { id: pick.id, originRowId: row.id, editionRowId: pick.editionRowId && live.has(pick.editionRowId) ? pick.editionRowId : null },
        { zones: [], layers: [], logos: {}, ...structuredClone(pick.recipe || {}), photo, origin: originOf(row) },
        pick.customerName,
      );
      return;
    }
    // A new design on this product starts from the last one drawn on it (the areas
    // are the one-off work per photo; a try link's recipient gets the whole design).
    const remembered = store.byOrigin[row.id]?.recipe;
    openDraft(
      { id: draftParam || newDraftId(), originRowId: row.id, editionRowId: null },
      { zones: [], layers: [], ...(remembered || {}), logos: { ...(remembered?.logos || {}) }, photo, origin: originOf(row) },
      '',
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowParam, draftParam]);

  // Remember the zones per origin product, so the next customer starts with them.
  useEffect(() => {
    if (!recipe.origin?.rowId || !recipe.zones?.length) return undefined;
    const tm = setTimeout(() => useCustomStore.getState().rememberForOrigin(recipe.origin.rowId, recipe), 800);
    return () => clearTimeout(tm);
  }, [recipe]);

  // Keep the open design, once the user has changed something in it.
  useEffect(() => {
    const meta = draftRef.current;
    if (!meta.id) return undefined;
    const same = (recipe.origin?.rowId || null) === meta.originRowId;
    if (!same || (!meta.originRowId && !meta.editionRowId)) return undefined;
    if (recipe === loadedRef.current.recipe && customerName === loadedRef.current.name) return undefined;
    const tm = setTimeout(() => useCustomStore.getState().saveDraft(meta.id, {
      originRowId: meta.originRowId, customerName: customerName.trim(), recipe, editionRowId: meta.editionRowId || null,
    }), 800);
    return () => clearTimeout(tm);
  }, [recipe, customerName]);

  const liveRows = useMemo(() => new Set(tableRows.map((r) => r.id)), [tableRows]);
  // Kort custom-designs-named-and-findable: every design, for "Mina skisser".
  const everyDesign = useMemo(() => allDesigns(drafts, liveRows), [drafts, liveRows]);
  // The open sketch's name on the menu button: the list's (numbered) title once saved, else
  // the customer or product being worked on.
  const currentTitle = everyDesign.find((d) => d.id === draft.id)?.title || customerName.trim() || recipe.origin?.name || s.designUntitled;
  const [renamingDesign, setRenamingDesign] = useState(false);
  const renameDesign = (name) => {
    setRenamingDesign(false);
    if (!draft.id) return;
    useCustomStore.getState().saveDraft(draft.id, { name: String(name || '').trim(), originRowId: draft.originRowId || recipe.origin?.rowId || null });
  };
  const editingEdition = !!draft.editionRowId && liveRows.has(draft.editionRowId) && (recipe.origin?.rowId || null) === draft.originRowId;
  // Kort custom-customers-are-saved (Calle 2026-11-13): every customer read in is kept per brand,
  // by itself (no Save button), and comes back from the list under the name field.
  const customers = useCustomStore((st) => st.customers);
  const [custOpen, setCustOpen] = useState(false);
  const removedCustRef = useRef(new Set());
  const custKey = (c) => String(c?.site || c?.name || '').toLowerCase();
  useEffect(() => {
    const t = setTimeout(() => {
      const entry = customerFromDesign(customerName, recipeRef.current);
      if (!entry || removedCustRef.current.has(custKey(entry))) return;
      useCustomStore.getState().saveCustomer(entry);
    }, 800);
    return () => clearTimeout(t);
  }, [customerName, recipe.logos, recipe.kit]);
  const pickCustomer = (c) => {
    setCustOpen(false);
    removedCustRef.current.delete(custKey(c));
    const cur = recipeRef.current;
    const other = customerName.trim() && customerName.trim().toLowerCase() !== c.name.toLowerCase();
    // A design with work for ANOTHER customer is that customer's: the new one gets a copy, the old stays.
    if (hasWork(cur) && other && cur.origin?.rowId) {
      const id = newDraftId();
      const { recipe: rec, swapped } = applyCustomer(cur, c);
      useCustomStore.getState().saveDraft(id, { originRowId: cur.origin.rowId, customerName: c.name, recipe: rec, editionRowId: null });
      trackActivation(FUNNEL.CUSTOM_CUSTOMER_PICKED, { how: 'copy', swapped });
      goToDraft(cur.origin.rowId, id);
      showToast({ text: s.customerCopied.replace('{0}', c.name) });
      return;
    }
    let swapped = 0;
    patch((r) => { const res = applyCustomer(r, c); swapped = res.swapped; return res.recipe; });
    setCustomerName(c.name);
    setSaved(null);
    trackActivation(FUNNEL.CUSTOM_CUSTOMER_PICKED, { how: 'apply', swapped });
    setStatus(s.customerApplied.replace('{0}', c.name));
  };
  // Kort custom-sketch-delete (Calle 2026-11-13: "måste vara enklare att radera skapade skisser"):
  // one way to delete, reached from Mina skisser, the ⋯ menu and the design chips. Ångra in the
  // toast, as for layers and customers (ui-proffs: undo instead of "are you sure?"). Deleting the
  // open sketch moves to the next one, or to an empty studio.
  const deleteSketch = (d) => {
    const store = useCustomStore.getState();
    const entry = store.drafts[d.id];
    if (!entry) return;
    const wasOpen = d.id === draft.id;
    store.removeDraft(d.id);
    if (wasOpen) {
      const next = allDesigns(useCustomStore.getState().drafts, liveRows)[0];
      if (next) goToDraft(next.originRowId, next.id);
      else navigate(`${base}/custom?via=${encodeURIComponent(viaParam)}`, { replace: true });
    }
    const name = d.name || d.customerName || s.designUntitled;
    showToast({
      text: (d.inCatalog ? s.sketchDeletedKept : s.sketchDeleted).replace('{0}', `"${name}"`),
      label: s.undoWord,
      run: () => { useCustomStore.getState().restoreDraft(entry); if (wasOpen) goToDraft(d.originRowId || entry.originRowId, entry.id); },
    });
  };
  const removeCustomer = (c) => {
    const gone = useCustomStore.getState().removeCustomer(c.id);
    if (!gone) return;
    removedCustRef.current.add(custKey(gone));
    showToast({ text: s.customerRemoved.replace('{0}', gone.name), label: s.undoWord, run: () => { removedCustRef.current.delete(custKey(gone)); useCustomStore.getState().restoreCustomer(gone); setToast(null); } });
  };

  const newDesign = (copy) => {
    const originRowId = recipe.origin?.rowId; if (!originRowId) return;
    const id = newDraftId();
    const rec = copy ? recipe : blankFromDesign(recipe);
    useCustomStore.getState().saveDraft(id, { originRowId, customerName: copy ? customerName.trim() : '', recipe: rec, editionRowId: null });
    goToDraft(originRowId, id);
  };

  // ── Photo → cache ──
  const [photoReady, setPhotoReady] = useState(0);
  const noteAfterPhotoRef = useRef('');
  useEffect(() => {
    let alive = true;
    cacheRef.current = null;
    setView({ z: 1, x: 0, y: 0 });
    if (!recipe.photo) return undefined;
    setStatus(s.loadingPhoto);
    loadImage(recipe.photo).then((img) => {
      if (!alive) return;
      const k = Math.min(1, MAX_PHOTO / Math.max(img.naturalWidth, img.naturalHeight));
      const base = imageDataOf(img, Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
      photoImgRef.current = img;
      cacheRef.current = createPhotoCache(base);
      setStatus(noteAfterPhotoRef.current || '');
      noteAfterPhotoRef.current = '';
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

  // ── The product's shape → normals at photo size (kort custom-surface-maps) ──
  useEffect(() => {
    let alive = true;
    surfaceRef.current = null;
    const depth = recipe.surface?.depth;
    const cache = cacheRef.current;
    if (!depth || !cache) { setSurfaceReady((n) => n + 1); return undefined; }
    loadImage(depth).then((img) => {
      if (!alive) return;
      const { width: W, height: H } = cache.base;
      const D = depthFromGray(imageDataOf(img, W, H));
      surfaceRef.current = { normals: normalsFromDepth(D, W, H) };
      setSurfaceReady((n) => n + 1);
    }).catch(() => { if (alive) setSurfaceReady((n) => n + 1); });
    return () => { alive = false; };
  }, [recipe.surface?.depth, photoReady]);

  // ── Render ──
  // The finish's own line lives in the recipe: saved with the design, never an undo step.
  // Kort custom-make-real-box-earns-every-word: no "the product is made of" any more (a product has
  // many materials; the material is the part's); recipe.material only seeds the shine of old sketches.
  const polishNote = recipe.polishNote || '';
  const setPolishNote = (v) => setRecipe((r) => ({ ...r, polishNote: v.slice(0, 200) || undefined }));
  const [noteOpen, setNoteOpen] = useState(false);
  const designKey = designKeyOf(recipe);
  // Kort custom-ai-picture-never-replaces-the-design (Calle 2026-11-12): an AI picture is a
  // picture. A click on an older one SHOWS it (viewOld); it never changes the design, and the
  // next edit shows the design again.
  const [viewOld, setViewOld] = useState(null);
  const polishOk = !!polish && !polish.frame;
  const aiVisible = !!polish && showAi && (polishOk || polish.forced) && (polish.key === designKey || viewOld === polish.id);
  // The shown proposal's id too: "Prova igen" while the AI picture was visible never redrew (mätt 2026-11-10).
  // The next edit shows the design again (an older AI picture is only looked at).
  const lastKeyRef = useRef(designKey);
  useEffect(() => { if (lastKeyRef.current !== designKey) { lastKeyRef.current = designKey; setViewOld(null); } }, [designKey]);
  // The AI pictures belong to the open design and survive a reload (IndexedDB).
  // Kort custom-ai-pictures-belong-to-the-brand (Calle 2026-11-13: a guest saw a picture made while
  // signed in): the pictures are kept per brand like the designs, never in one shared drawer.
  const polishLocal = draft.id || (recipe.origin?.rowId ? `row:${recipe.origin.rowId}` : 'studio');
  const polishOwner = polishOwnerKey(polishScope(isDemo), polishLocal);
  const polishLoadedFor = useRef(null);
  const polishesRef = useRef(polishes);
  polishesRef.current = polishes;
  useEffect(() => {
    let alive = true;
    const prev = polishLoadedFor.current;
    polishLoadedFor.current = null;
    const local = polishLocal;
    loadPolishes(polishOwner).then(async (found) => {
      let list = found;
      // Pictures saved before they were kept per brand: a signed-in user's move over once (a guest
      // never reads the old shared drawer).
      if (!list.length && !isDemo) {
        const old = await loadPolishes(local);
        if (old.length) { list = old; savePolishes(polishOwner, old); savePolishes(local, []); }
      }
      if (!alive) return;
      polishLoadedFor.current = polishOwner;
      // A design that just got its id (first edit) keeps the pictures made before it had one.
      const prevLocal = prev ? prev.slice(prev.lastIndexOf('|') + 1) : '';
      const provisional = !prev || prevLocal === 'studio' || prevLocal.startsWith('row:');
      if (!list.length && provisional && polishesRef.current.length) { savePolishes(polishOwner, polishesRef.current); return; }
      setPolishes(list);
      setPickId(list[0]?.id ?? null);
      polishSeq.current = Math.max(0, ...list.map((p) => p.n || 0));
    });
    return () => { alive = false; };
  }, [polishOwner]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (polishLoadedFor.current !== polishOwner) return;
    savePolishes(polishOwner, polishes);
  }, [polishes]); // eslint-disable-line react-hooks/exhaustive-deps
  const renderKey = JSON.stringify([recipe.zones, recipe.productZone || null, recipe.layers, recipe.material || '', photoReady, logosReady, compare, surfaceReady, aiVisible, aiVisible ? polish?.id : 0]);
  useEffect(() => {
    const cache = cacheRef.current;
    const canvas = viewRef.current;
    if (!cache || !canvas) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      setBusy(true);
      const out = compare ? cache.base : await renderDesign(cache, recipe, logoCanvases.current, surfaceRef.current);
      if (!alive) return;
      canvas.width = out.width; canvas.height = out.height;
      const ctx = canvas.getContext('2d');
      const id = ctx.createImageData(out.width, out.height);
      id.data.set(out.data);
      ctx.putImageData(id, 0, 0);
      // The AI version sits on top of ours, same size, only while it matches the design.
      if (!compare && aiVisible && polish?.img) ctx.drawImage(polish.img, 0, 0, out.width, out.height);
      setBusy(false);
    }, 60);
    return () => { alive = false; clearTimeout(t); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderKey]);

  // Sections start folded; the one the work is in opens (no photo → Produktfoto;
  // a selected zone or layer → its section). A click on the title wins.
  // The picture fits the stage it is in (100vh − a guess cut it off under the
  // demo banner and stretched the overlays, which follow the box, not the photo).
  const [stageH, setStageH] = useState(0);
  useEffect(() => {
    const el = stageRef.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setStageH(Math.floor(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [openSecs, setOpenSecs] = useState({});
  const [bodyOpen, setBodyOpen] = useState(true);
  // A row picked in the panel opens its settings; a click on the picture only marks.
  const openOnSelect = useRef(true);
  const nextStep = !recipe.photo ? 'photo' : !recipe.layers.length ? 'zones' : null;
  // A visitor from a try link came to play: the areas are open, not the save form.
  const cameToPlay = viaParam === 'try';
  const secOpen = (id) => openSecs[id] ?? (id === nextStep || (cameToPlay ? id === 'zones' : (id === 'save' && !!recipe.origin?.rowId)));
  const sec = (id) => ({ id, open: secOpen(id), onToggle: () => setOpenSecs((o) => ({ ...o, [id]: !secOpen(id) })) });
  useEffect(() => {
    if (!selected) return;
    setBodyOpen(openOnSelect.current);
    openOnSelect.current = true;
    const id = 'zones';
    setOpenSecs((o) => (o[id] ? o : { ...o, [id]: true }));
  }, [selected?.type, selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A click on the selected row folds its settings; on another row it selects. */
  const pickListRow = (type, id) => {
    if (selected?.type === type && selected.id === id) setBodyOpen((v) => !v);
    else setSelected({ type, id });
  };
  const selLayer = selected?.type === 'layer' ? recipe.layers.find((l) => l.id === selected.id) : null;
  const selZone = selected?.type === 'zone' ? zoneById(recipe, selected.id) : null;
  const toolHeld = !!selZone && shapeOnly !== selZone.id;
  const brushOn = toolHeld && (selZone.kind === 'paint' || selZone.kind === 'product');
  const [openArea, setOpenArea] = useState(null);
  const activeArea = selZone?.id || selLayer?.zone || openArea;
  const logoInputRef = useRef(null);
  const nodeKey = (z) => (z.kind === 'poly' ? 'pts' : 'seeds');

  /** Photo pixels per screen pixel at the current zoom. */
  const photoPerScreen = () => {
    const c = viewRef.current; if (!c) return 1;
    const r = c.getBoundingClientRect();
    return r.width ? c.width / r.width : 1;
  };

  // ── Zone overlay ──
  useEffect(() => {
    const cache = cacheRef.current; const ov = overlayRef.current;
    if (!cache || !ov) return;
    const { width: W, height: H } = cache.base;
    ov.width = W; ov.height = H;
    const ctx = ov.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    if (parts) {
      const k = photoPerScreen();
      parts.list.forEach((p, i) => {
        const on = parts.chosen.has(i); const hov = parts.hover === i;
        const hue = (i * 137) % 360;
        ctx.beginPath(); p.poly.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
        if (on || hov) { ctx.fillStyle = on ? (hov ? 'rgba(22,163,74,0.5)' : 'rgba(22,163,74,0.4)') : `hsla(${hue},80%,50%,0.22)`; ctx.fill(); }
        ctx.setLineDash(on ? [] : [6 * k, 4 * k]);
        ctx.lineWidth = (on || hov ? 3 : 1.5) * k; ctx.strokeStyle = on ? '#16a34a' : `hsl(${hue},80%,45%)`; ctx.stroke();
      });
      ctx.setLineDash([]);
      // Kort custom-find-parts-clear-and-findable: a chosen part wears a tick, a part under
      // the hand a ring with + (chosen: −), so one click visibly does one thing.
      parts.list.forEach((p, i) => {
        const on = parts.chosen.has(i); const hov = parts.hover === i;
        if ((!on && !hov) || !p.point) return;
        const [cx, cy] = p.point; const r = 11 * k;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = on ? '#16a34a' : '#fff'; ctx.fill();
        ctx.lineWidth = 2 * k; ctx.strokeStyle = on ? '#fff' : '#16a34a'; ctx.stroke();
        ctx.beginPath(); ctx.lineWidth = 2.5 * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (on && !hov) { ctx.moveTo(cx - 5 * k, cy); ctx.lineTo(cx - 1.5 * k, cy + 4 * k); ctx.lineTo(cx + 5 * k, cy - 4 * k); ctx.strokeStyle = '#fff'; }
        else if (on) { ctx.moveTo(cx - 5 * k, cy); ctx.lineTo(cx + 5 * k, cy); ctx.strokeStyle = '#fff'; }
        else { ctx.moveTo(cx - 5 * k, cy); ctx.lineTo(cx + 5 * k, cy); ctx.moveTo(cx, cy - 5 * k); ctx.lineTo(cx, cy + 5 * k); ctx.strokeStyle = '#16a34a'; }
        ctx.stroke(); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      });
      return;
    }
    // A selected logo always shows its frame, also where its zone clips it away.
    const lg = selLayer?.kind === 'logo' ? logoCanvases.current[selLayer.logo] : null;
    if (lg && !selLayer.hidden) {
      const k = photoPerScreen();
      const lw = selLayer.width; const lh = (lw * (lg.naturalHeight || lg.height)) / (lg.naturalWidth || lg.width);
      ctx.save();
      ctx.translate(selLayer.x, selLayer.y); ctx.rotate(((selLayer.rotation || 0) * Math.PI) / 180);
      ctx.setLineDash([6 * k, 4 * k]); ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#2563eb';
      ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);
      ctx.restore();
      // Kort custom-logo-transform-handles: corners resize, the knob turns. Screen-sized at every zoom.
      if (!selZone) {
        const hs = handlesOf({ cx: selLayer.x, cy: selLayer.y, w: lw, h: lh, rotation: selLayer.rotation || 0 }, KNOB_PX * k);
        const knob = hs.find((p) => p.id === 'rot');
        const top = handlesOf({ cx: selLayer.x, cy: selLayer.y, w: lw, h: lh, rotation: selLayer.rotation || 0 }, 0).find((p) => p.id === 'rot');
        ctx.setLineDash([]); ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#2563eb';
        ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(knob.x, knob.y); ctx.stroke();
        for (const hp of hs) {
          ctx.beginPath();
          if (hp.id === 'rot') ctx.arc(hp.x, hp.y, 5.5 * k, 0, Math.PI * 2);
          else ctx.rect(hp.x - 4.5 * k, hp.y - 4.5 * k, 9 * k, 9 * k);
          ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.5 * k; ctx.stroke();
        }
      }
    }
    // A marked colour or pattern shows WHICH area it is: its outline, not the filled mask.
    // Kort custom-whole-product-draws-first: so does an area opened in the panel with
    // nothing marked. Kort custom-menu-selects-on-canvas: the whole product too, so
    // opening it in the menu shows where it is (it used to draw nothing at all).
    const looking = handOff && !!selZone && selZone.kind !== 'product';
    const dropZone = dropHint && dropHint !== 'part' && dropHint !== 'off' ? dropHint : null;
    const outlined = dropZone || (looking ? (tuning ? null : selZone.id)
      : selLayer && selLayer.kind !== 'logo' && !selZone ? selLayer.zone
        : (!selLayer && !selZone && openArea ? openArea : null));
    ov.dataset.outlined = outlined || '';
    ov.dataset.looking = looking ? (tuning ? 'clean' : 'outline') : '';
    if (outlined) {
      const z = zoneById(recipeRef.current, outlined);
      if (z) {
        const { mask } = cache.zone(z);
        const t = Math.max(2, Math.round(2 * photoPerScreen()));
        const memo = outlineRef.current;
        if (memo?.mask !== mask || memo.t !== t) {
          const grown = growMask(mask, W, H, t);
          const id = ctx.createImageData(W, H);
          for (let p = 0; p < mask.length; p++) {
            if (!(grown[p] > 127) || mask[p] > 127) continue;
            id.data[p * 4] = 37; id.data[p * 4 + 1] = 99; id.data[p * 4 + 2] = 235; id.data[p * 4 + 3] = 230;
          }
          outlineRef.current = { mask, t, id };
        }
        ctx.putImageData(outlineRef.current.id, 0, 0);
      }
    }
    const zone = selZone;
    if (!showZones || !zone || looking) return;
    const { mask } = cache.zone(zone);
    // Zooming redraws the points only: the blue mask is built once per mask.
    if (maskImgRef.current?.mask !== mask) {
      const id = ctx.createImageData(W, H);
      for (let p = 0; p < mask.length; p++) {
        if (!mask[p]) continue;
        id.data[p * 4] = 37; id.data[p * 4 + 1] = 99; id.data[p * 4 + 2] = 235; id.data[p * 4 + 3] = mask[p] * 0.45;
      }
      maskImgRef.current = { mask, id };
    }
    ctx.putImageData(maskImgRef.current.id, 0, 0);
    if (zone.kind === 'paint') return;
    // Points keep their SCREEN size at every zoom level.
    const k = photoPerScreen();
    const pts = zone[nodeKey(zone)] || [];
    if (zone.kind === 'poly' && pts.length) {
      ctx.beginPath();
      outlineOf(zone).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.lineWidth = 2 * k; ctx.strokeStyle = '#2563eb'; ctx.stroke();
    }
    pts.forEach(([x, y], i) => {
      const active = node?.zoneId === zone.id && node.index === i;
      ctx.beginPath(); ctx.arc(x, y, (active ? 7 : 5.5) * k, 0, Math.PI * 2);
      ctx.fillStyle = active ? '#ffffff' : '#2563eb'; ctx.fill();
      ctx.lineWidth = 2 * k; ctx.strokeStyle = active ? '#2563eb' : '#ffffff'; ctx.stroke();
    });
  }, [selZone, selLayer, openArea, showZones, photoReady, node, view, logosReady, parts, handOff, tuning, dropHint]);

  const toPhoto = (e) => {
    const c = viewRef.current; const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height];
  };

  // ── Brush: the stroke being drawn lives on its own canvas until pointerup ──
  const drawLiveStroke = () => {
    const lc = liveRef.current; const c = viewRef.current; const st = strokeRef.current;
    if (!lc || !c) return;
    if (lc.width !== c.width || lc.height !== c.height) { lc.width = c.width; lc.height = c.height; }
    const ctx = lc.getContext('2d');
    ctx.clearRect(0, 0, lc.width, lc.height);
    if (!st) return;
    const { pts, size, mode } = st.stroke;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = mode === 'erase' ? '#ef4444' : '#2563eb';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], size / 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    ctx.restore();
  };
  const moveBrushCursor = (e, erase) => {
    const el = cursorRef.current; const stage = stageRef.current;
    if (!el || !stage) return;
    if (!brushOn || !e) { el.style.display = 'none'; return; }
    const sr = stage.getBoundingClientRect();
    const d = brush.size / photoPerScreen();
    el.style.display = 'block';
    el.style.width = `${d}px`; el.style.height = `${d}px`;
    el.style.left = `${e.clientX - sr.left - d / 2}px`; el.style.top = `${e.clientY - sr.top - d / 2}px`;
    el.style.borderColor = erase ? '#ef4444' : '#2563eb';
  };

  // Kort custom-layer-copy: a copy sits right above the original, a logo a step aside.
  const clipLayerRef = useRef(null);
  const insertCopy = (src, afterId) => {
    const cache = cacheRef.current;
    const step = Math.round((cache?.base.width || 1000) * 0.04);
    const copy = { ...JSON.parse(JSON.stringify(src)), id: newId('layer'), hidden: false };
    if (copy.kind === 'logo') { copy.x += step; copy.y += step; }
    patch((r) => {
      const i = r.layers.findIndex((l) => l.id === afterId);
      r.layers.splice(i < 0 ? r.layers.length : i + 1, 0, copy);
      return r;
    });
    setSelected({ type: 'layer', id: copy.id });
  };
  const duplicateLayer = (id) => { const l = recipe.layers.find((q) => q.id === id); if (l) insertCopy(l, id); };
  const removeLayer = (id) => { patch((r) => { r.layers = r.layers.filter((l) => l.id !== id); return r; }); setSelected(null); };
  const removeNode = (zoneId, key, index) => {
    patch((r) => { const z = r.zones.find((q) => q.id === zoneId); if (z) z[key] = (z[key] || []).filter((_, i) => i !== index); return r; });
    setNode(null);
  };

  /** Kort custom-logo-follows-drop: the logo moves to the zone its centre is dropped in. */
  const dropLogo = (layerId, zoneId, x, y, session, origin = null) => {
    const cache = cacheRef.current; if (!cache) return;
    const { width: W, height: H } = cache.base;
    // Drawn areas win (smallest first); anywhere else on the product = the product
    // itself. Only a drop on the background is refused, and the logo goes back.
    const at = zoneAtPoint(allZones(recipe).map((z) => ({ id: z.id, mask: cache.zone(z).mask })), W, H, x, y);
    if (!at) {
      const d = origin || {};
      noteOnPicture(s.logoOffProduct);
      patch((r) => { const l = r.layers.find((q) => q.id === layerId); if (l && d.x != null) { l.x = d.x; l.y = d.y; l.zone = d.zone || zoneId; } return r; }, { key: session, windowMs: Infinity });
      return;
    }
    setStatus('');
    // The release point is the truth (the last render may lag a fast drag).
    patch((r) => { const l = r.layers.find((q) => q.id === layerId); if (l) { l.x = x; l.y = y; l.zone = at; } return r; }, { key: session, windowMs: Infinity });
  };
  /** The visible logo under (x, y) in photo px, topmost first (Calle 2026-11-06:
   *  "varför kan jag inte klicka på loggan och flytta runt den?!"). */
  const logoAt = (x, y) => {
    const order = layersInDrawOrder(recipeRef.current);
    for (let i = order.length - 1; i >= 0; i--) {
      const l = order[i];
      if (l.kind !== 'logo' || l.hidden) continue;
      const lg = logoCanvases.current[l.logo]; if (!lg) continue;
      const w = l.width; const h = (w * (lg.naturalHeight || lg.height)) / (lg.naturalWidth || lg.width);
      const r = (-(l.rotation || 0) * Math.PI) / 180;
      const dx = x - l.x; const dy = y - l.y;
      const u = dx * Math.cos(r) - dy * Math.sin(r); const v = dx * Math.sin(r) + dy * Math.cos(r);
      if (Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2) return l;
    }
    return null;
  };
  /**
   * What the customer sees under (x, y), kort custom-select-on-canvas: the logo on
   * top, else the colour or pattern of the most specific area that has one, else
   * the smallest area. Background = null.
   */
  const areaMemo = useRef(new WeakMap());
  // The marked row comes into view in the panel (a click on the picture can mark
  // something far down the list).
  useEffect(() => {
    if (selected?.type !== 'layer') return undefined;
    const t = setTimeout(() => document.querySelector(`[data-custom-layer-row="${selected.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    return () => clearTimeout(t);
  }, [selected]);
  const fillAt = (x, y) => {
    const logo = logoAt(x, y); if (logo) return { zoneId: logo.zone, layer: logo };
    const cache = cacheRef.current; if (!cache) return null;
    const { width: W, height: H } = cache.base;
    const xi = Math.round(x); const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return null;
    const r = recipeRef.current;
    const under = [];
    for (const z of allZones(r)) {
      const m = cache.zone(z).mask;
      if (!(m[yi * W + xi] > 127)) continue;
      let a = areaMemo.current.get(m); if (a == null) { a = maskArea(m); areaMemo.current.set(m, a); }
      under.push({ z, a });
    }
    if (!under.length) return null;
    under.sort((p, q) => p.a - q.a);
    const order = layersInDrawOrder(r);
    for (const { z } of under) {
      const top = [...order].reverse().find((l) => l.zone === z.id && !l.hidden && l.kind !== 'logo');
      if (top) return { zoneId: z.id, layer: top };
    }
    return { zoneId: under[0].z.id, layer: null };
  };
  /** The selected logo's box and its handle under (x, y), if any. */
  const logoBox = (l) => {
    const lg = l && l.kind === 'logo' && !l.hidden ? logoCanvases.current[l.logo] : null;
    if (!lg) return null;
    return { cx: l.x, cy: l.y, w: l.width, h: (l.width * (lg.naturalHeight || lg.height)) / (lg.naturalWidth || lg.width), rotation: l.rotation || 0 };
  };
  const handleUnder = (x, y) => {
    if (selZone) return null;
    const b = logoBox(selLayer); if (!b) return null;
    const k = photoPerScreen();
    return handleAt(handlesOf(b, KNOB_PX * k), x, y, HIT_PX * k);
  };
  /** One click marks (never changes anything), a double click opens the settings. */
  const selectFromCanvas = (hit, open) => {
    if (!hit) { setSelected(null); setOpenArea(null); return; }
    setOpenArea(hit.zoneId);
    if (hit.layer) {
      if (selected?.id !== hit.layer.id) { openOnSelect.current = !!open; setSelected({ type: 'layer', id: hit.layer.id }); } else setBodyOpen(!!open || bodyOpen);
    }
    else setSelected(null);
  };
  const onDoubleClick = (e) => {
    if (selZone || !cacheRef.current) return;
    const [x, y] = toPhoto(e);
    selectFromCanvas(fillAt(x, y), true);
  };
  /** The smallest proposal under a photo point (a part inside a larger part wins). */
  const partAt = (x, y) => {
    if (!parts) return -1;
    const gx = Math.floor(x / parts.cell); const gy = Math.floor(y / parts.cell);
    if (gx < 0 || gy < 0 || gx >= parts.gw || gy >= parts.gh) return -1;
    let best = -1;
    parts.list.forEach((p, i) => { if (p.mask[gy * parts.gw + gx] && (best < 0 || p.share < parts.list[best].share)) best = i; });
    return best;
  };
  const onPointerDown = (e) => {
    if (!cacheRef.current || e.button !== 0) return;
    const [x, y] = toPhoto(e);
    const k = photoPerScreen();
    if (inHandRef.current && !parts) {
      const fill = inHandRef.current;
      setInHand(null);
      dropFillRef.current?.(fill, x, y);
      return;
    }
    if (parts) {
      const i = partAt(x, y);
      if (i >= 0) setParts((p) => { const chosen = new Set(p.chosen); if (chosen.has(i)) chosen.delete(i); else chosen.add(i); return { ...p, chosen }; });
      return;
    }
    if (selZone && brushOn) {
      const mode = brush.erase !== e.altKey ? 'erase' : 'add';
      strokeRef.current = { zoneId: selZone.id, stroke: { mode, size: Math.round(brush.size), softness: brush.softness, pts: [[Math.round(x), Math.round(y)]] } };
      e.currentTarget.setPointerCapture(e.pointerId);
      drawLiveStroke();
      return;
    }
    if (selZone) {
      const key = nodeKey(selZone);
      const list = selZone[key] || [];
      let hit = hitNodes(list, x, y, HIT_PX * k, selZone.kind === 'poly');
      if (hit?.type === 'edge' && selZone.kind !== 'poly') hit = null;
      const session = `node:${selZone.id}:${e.timeStamp}`;
      e.currentTarget.setPointerCapture(e.pointerId);
      if (hit?.type === 'node') {
        // Logic-gesten: a click removes the point (on pointerup), a drag moves it.
        nodeDragRef.current = { zoneId: selZone.id, key, index: hit.index, start: [x, y], moved: false, existed: true, session, slop: 3 * k };
        setNode({ zoneId: selZone.id, index: hit.index });
        return;
      }
      if (!toolHeld) { e.currentTarget.releasePointerCapture(e.pointerId); selectFromCanvas(fillAt(x, y), false); return; }
      // Kort custom-click-finds-part: "Klicka på ytan" asks the AI for the part first.
      if (selZone.kind === 'wand') { e.currentTarget.releasePointerCapture(e.pointerId); wandClickRef.current?.(selZone, x, y, k); return; }
      const pt = [Math.round(x), Math.round(y)];
      const index = hit?.type === 'edge' ? hit.index : list.length;
      patch((r) => { const z = r.zones.find((q) => q.id === selZone.id); const arr = [...(z[key] || [])]; arr.splice(index, 0, pt); z[key] = arr; return r; }, { key: session, windowMs: Infinity });
      nodeDragRef.current = { zoneId: selZone.id, key, index, start: [x, y], moved: true, existed: false, session, slop: 0 };
      setNode({ zoneId: selZone.id, index });
      return;
    }
    // A logo under the pointer is grabbed directly: click selects it, drag moves it.
    const hd = handleUnder(x, y);
    if (hd) {
      transformRef.current = { layerId: selLayer.id, id: hd.id, start: [x, y], box: logoBox(selLayer), session: `transform:${selLayer.id}:${e.timeStamp}` };
      e.currentTarget.setPointerCapture(e.pointerId);
      setHover(hd.id === 'rot' ? 'turning' : `h:${hd.id}`);
      return;
    }
    const grab = logoAt(x, y);
    if (!grab) { selectFromCanvas(fillAt(x, y), false); return; }
    if (grab) {
      if (selLayer?.id !== grab.id) { openOnSelect.current = false; setSelected({ type: 'layer', id: grab.id }); }
      setOpenArea(grab.zone);
      dragRef.current = { layerId: grab.id, dx: x - grab.x, dy: y - grab.y, session: `drag:${grab.id}:${e.timeStamp}`, origin: { x: grab.x, y: grab.y, zone: grab.zone } };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };
  const onPointerMove = (e) => {
    moveBrushCursor(e, brush.erase !== e.altKey);
    if (!cacheRef.current || panRef.current) return;
    const [x, y] = toPhoto(e);
    if (parts) { const i = partAt(x, y); if (i !== parts.hover) setParts((p) => ({ ...p, hover: i })); return; }
    const st = strokeRef.current;
    if (st) {
      const last = st.stroke.pts[st.stroke.pts.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) >= Math.max(1, st.stroke.size / 8)) { st.stroke.pts.push([Math.round(x), Math.round(y)]); drawLiveStroke(); }
      return;
    }
    const tf = transformRef.current;
    if (tf) {
      const fields = tf.id === 'rot'
        ? { rotation: rotateFromKnob(tf.box, tf.start, [x, y], e.shiftKey ? 15 : 0) }
        : { width: Math.round(scaleFromCorner(tf.box, tf.start, [x, y])) };
      patch((r) => { const l = r.layers.find((q) => q.id === tf.layerId); if (l) Object.assign(l, fields); return r; }, { key: tf.session, windowMs: Infinity });
      return;
    }
    const nd = nodeDragRef.current;
    if (nd) {
      if (!nd.moved && Math.hypot(x - nd.start[0], y - nd.start[1]) < nd.slop) return;
      nd.moved = true;
      patch((r) => { const z = r.zones.find((q) => q.id === nd.zoneId); const arr = [...(z[nd.key] || [])]; arr[nd.index] = [Math.round(x), Math.round(y)]; z[nd.key] = arr; return r; }, { key: nd.session, windowMs: Infinity });
      return;
    }
    if (dragRef.current) {
      const d = dragRef.current;
      // While dragging the logo lies on the whole product, so it never vanishes under the hand.
      patch((r) => { const l = r.layers.find((q) => q.id === d.layerId); if (l) { l.x = Math.round(x - d.dx); l.y = Math.round(y - d.dy); l.zone = PRODUCT_ZONE.id; } return r; }, { key: d.session, windowMs: Infinity });
      return;
    }
    if (selZone && !brushOn) {
      const hit = hitNodes(selZone[nodeKey(selZone)] || [], x, y, HIT_PX * photoPerScreen(), selZone.kind === 'poly');
      setHover(hit && (hit.type === 'node' || selZone.kind === 'poly') ? hit.type : null);
    } else {
      const hd = handleUnder(x, y);
      const hit = hd ? null : fillAt(x, y);
      const over = hd ? `h:${hd.id}` : hit?.layer?.kind === 'logo' ? 'logo' : hit?.layer ? 'fill' : null;
      if (over !== hover) setHover(over);
    }
  };
  const onPointerUp = (e) => {
    if (transformRef.current) { transformRef.current = null; setHover(null); return; }
    const st = strokeRef.current; strokeRef.current = null;
    if (st) {
      patch((r) => { const z = editableZone(r, st.zoneId); if (z) z.strokes = [...(z.strokes || []), st.stroke]; return r; });
      // The live stroke stays until the zone overlay has the new mask.
      setTimeout(drawLiveStroke, 120);
      return;
    }
    const nd = nodeDragRef.current; nodeDragRef.current = null;
    if (nd && nd.existed && !nd.moved) removeNode(nd.zoneId, nd.key, nd.index);
    const d = dragRef.current; dragRef.current = null;
    const dragged = d && recipeRef.current.layers.find((l) => l.id === d.layerId);
    if (dragged && e) {
      const [x, y] = toPhoto(e);
      dropLogo(dragged.id, dragged.zone, Math.round(x - d.dx), Math.round(y - d.dy), d.session, d.origin);
    }
  };
  const onPointerLeave = () => { moveBrushCursor(null); setHover(null); };

  // ── Zoom & pan (kort custom-canvas-zoom): a transform on the picture's own box ──
  const zoomAt = useCallback((cx, cy, factor) => {
    const w = wrapRef.current; if (!w) return;
    const r = w.getBoundingClientRect();
    const rv = viewRendered.current;
    // Layout origin of the box (without our transform), from the rendered state.
    const ox = r.left - rv.x; const oy = r.top - rv.y;
    autoFit.current = false;
    setView((v) => {
      const z = clamp(v.z * factor, 0.5, 16);
      const ux = (cx - ox - v.x) / v.z; const uy = (cy - oy - v.y) / v.z;
      return { z, x: cx - ox - z * ux, y: cy - oy - z * uy };
    });
  }, []);
  const zoomCenter = (factor) => {
    const st = stageRef.current; if (!st) return;
    const r = st.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, factor);
  };
  /**
   * Kort custom-studio-shell: fit the PRODUCT, not the file. A packshot is mostly
   * white air (the shoe was 17 % of the canvas, mätt 2026-11-09), so the view starts
   * on the product's box + 8 % and ⌘0 / the percentage come back to it. A photo where
   * the product already fills half of it stays at the whole photo.
   */
  const zoomFit = useCallback(() => {
    autoFit.current = true;
    const cache = cacheRef.current; const c = viewRef.current; const st = stageRef.current;
    if (!cache || !c || !st || !c.offsetWidth) { setView({ z: 1, x: 0, y: 0 }); return; }
    const W = cache.base.width; const H = cache.base.height;
    if (c.width !== W) return; // the canvas is not drawn at the photo's size yet
    const b = cache.zone(productZoneOf(recipeRef.current)).bounds;
    if (!b || b.w * b.h > 0.5 * W * H) { setView({ z: 1, x: 0, y: 0 }); return; }
    const k = c.offsetWidth / W; // layout px per photo px
    const m = 0.08 * Math.max(b.w, b.h);
    const bw = (b.w + 2 * m) * k; const bh = (b.h + 2 * m) * k;
    const sr = st.getBoundingClientRect();
    const z = clamp(Math.min((sr.width - 32) / bw, (sr.height - 32) / bh), 1, 4);
    if (z < 1.05) { setView({ z: 1, x: 0, y: 0 }); return; }
    const cx = (b.x + b.w / 2) * k; const cy = (b.y + b.h / 2) * k;
    setView({ z, x: c.offsetWidth / 2 - z * cx, y: c.offsetHeight / 2 - z * cy });
  }, []);
  // A new photo opens on the product, and keeps fitting while the canvas gets its
  // layout size (the first draw, the stage height), until the hand zooms or pans.
  useEffect(() => {
    if (!photoReady) return undefined;
    autoFit.current = true;
    const c = viewRef.current; if (!c) return undefined;
    const ro = new ResizeObserver(() => { if (autoFit.current) zoomFit(); });
    ro.observe(c);
    const id = requestAnimationFrame(() => { if (autoFit.current) zoomFit(); });
    return () => { ro.disconnect(); cancelAnimationFrame(id); };
  }, [photoReady, zoomFit]);
  useEffect(() => {
    const el = stageRef.current; if (!el) return undefined;
    const onWheel = (e) => {
      if (!recipeRef.current.photo) return;
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01)); }
      else if (viewRendered.current.z > 1.01) { e.preventDefault(); autoFit.current = false; setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY })); }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);
  const onStagePointerDownCapture = (e) => {
    if (!(spaceRef.current || e.button === 1) || !recipe.photo) return;
    e.stopPropagation(); e.preventDefault();
    panRef.current = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onStagePointerMove = (e) => {
    const p = panRef.current; if (!p) return;
    autoFit.current = false;
    setView((v) => ({ ...v, x: p.vx + e.clientX - p.sx, y: p.vy + e.clientY - p.sy }));
  };
  const onStagePointerUp = () => { panRef.current = null; };

  // ── Keys (kort custom-undo-redo-keys) ──
  const keyHandler = useRef(null);
  const pickToolRef = useRef(null);
  keyHandler.current = (e) => {
    if (e.type === 'keyup') {
      if (e.key === ' ') { spaceRef.current = false; setSpaceHeld(false); }
      return;
    }
    if (isField(e.target)) return;
    // On a focused slider the arrows and Delete belong to the slider; only ⌘-shortcuts pass.
    if (e.target?.tagName === 'INPUT' && !(e.metaKey || e.ctrlKey)) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (mod && k === 'z') { e.preventDefault(); stepHistory(e.shiftKey ? 1 : -1); return; }
    if (mod && k === 'y') { e.preventDefault(); stepHistory(1); return; }
    if (mod && k === '0') { e.preventDefault(); zoomFit(); return; }
    if (mod && (k === '=' || k === '+')) { e.preventDefault(); zoomCenter(1.25); return; }
    if (mod && k === '-') { e.preventDefault(); zoomCenter(0.8); return; }
    if (mod && k === 'd' && selLayer) { e.preventDefault(); duplicateLayer(selLayer.id); return; }
    if (mod && k === 'c' && selLayer && !window.getSelection()?.toString()) { clipLayerRef.current = JSON.parse(JSON.stringify(selLayer)); setStatus(s.layerCopied); return; }
    if (mod) return;
    // Kort custom-canvas-toolbar: one key per tool, as in every drawing program.
    const toolKeys = { v: 'select', w: 'wand', p: 'poly', b: 'paint' };
    if (toolKeys[k] && recipe.photo && !parts && !e.altKey && !e.shiftKey) { e.preventDefault(); pickToolRef.current?.(toolKeys[k]); return; }
    if (k === ' ' && recipe.photo) { e.preventDefault(); if (!spaceRef.current) { spaceRef.current = true; setSpaceHeld(true); } return; }
    if (k === 'Escape') {
      if (inHandRef.current) { setInHand(null); return; }
      if (strokeRef.current) { strokeRef.current = null; drawLiveStroke(); return; }
      if (node) { setNode(null); return; }
      if (selLayer) { setOpenArea(selLayer.zone); setSelected(null); return; }
      if (selZone) { setOpenArea(selZone.id); setSelected(null); return; }
      setSelected(null); setOpenArea(null); return;
    }
    if (k === 'Delete' || k === 'Backspace') {
      if (selZone && node?.zoneId === selZone.id && selZone.kind !== 'paint') { e.preventDefault(); removeNode(selZone.id, nodeKey(selZone), node.index); return; }
      if (selLayer) { e.preventDefault(); removeLayer(selLayer.id); return; }
      // Kort custom-layer-delete-and-redraw: a layer marked (no point chosen) goes, with Ångra.
      if (selZone && selZone.kind !== 'product') { e.preventDefault(); removeZoneRef.current?.(selZone.id); }
      return;
    }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (arrows[k]) {
      const step = e.shiftKey ? 10 : 1;
      const [dx, dy] = arrows[k];
      if (selZone && node?.zoneId === selZone.id && selZone.kind !== 'paint') {
        e.preventDefault();
        const key = nodeKey(selZone);
        patch((r) => { const z = r.zones.find((q) => q.id === selZone.id); const p = z[key]?.[node.index]; if (p) z[key][node.index] = [p[0] + dx * step, p[1] + dy * step]; return r; }, { key: `nudge-node:${selZone.id}:${node.index}` });
      } else if (selLayer?.kind === 'logo') {
        e.preventDefault();
        patch((r) => { const l = r.layers.find((q) => q.id === selLayer.id); l.x += dx * step; l.y += dy * step; return r; }, { key: `nudge:${selLayer.id}` });
      }
    }
  };
  const pasteHandler = useRef(null);
  useEffect(() => {
    const on = (e) => keyHandler.current?.(e);
    const paste = (e) => pasteHandler.current?.(e);
    const blur = () => { spaceRef.current = false; setSpaceHeld(false); clipLayerRef.current = null; };
    document.addEventListener('paste', paste);
    window.addEventListener('keydown', on);
    window.addEventListener('keyup', on);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', blur); document.removeEventListener('paste', paste); };
  }, []);
  useEffect(() => { setNode(null); setHover(null); }, [selected]);

  // ── Actions ──
  const pickPhoto = async (file) => {
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    const k = Math.min(1, MAX_PHOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvasOf(imageDataOf(img, Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)));
    const blob = c.convertToBlob ? await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 }) : null;
    const dataUrl = blob ? await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }) : c.toDataURL('image/jpeg', 0.92);
    URL.revokeObjectURL(url);
    patch((r) => ({ ...r, photo: dataUrl, zones: [], layers: [], origin: null, productZone: null }));
    setSelected(null);
  };

  const addLogo = async (file, { customer = null } = {}) => {
    setStatus(s.cleaningLogo);
    try {
      const logo = await processLogoFile(file);
      const id = newId('logo');
      const cache = cacheRef.current;
      const nameFromFile = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\b(logo|logga)\b/ig, '').trim();
      // Kort custom-fair-next-club-swap: ONE logo on the product already = the next
      // club. The new logo takes its place everywhere (position, size, turn, colour).
      const inUse = [...logosInUse(recipeRef.current)];
      if (inUse.length === 1) {
        let count = 0; let first = null;
        patch((r) => {
          r.logos = { ...(r.logos || {}), [id]: { name: file.name, ...logo } };
          const out = swapLogo(r, inUse[0], id); count = out.count;
          first = out.recipe.layers.find((l) => l.kind === 'logo' && l.logo === id) || null;
          return out.recipe;
        });
        // The row that got the new logo lights up, as when a logo is added.
        if (first) setTimeout(() => setSelected({ type: 'layer', id: first.id }), 0);
        setCustomerName(customer || nameFromFile);
        setSaved(null);
        trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: 'logo', swap: true, places: count });
        setStatus(s.logoSwapped);
        return;
      }
      if (!customerName.trim()) setCustomerName(customer || nameFromFile);
      patch((r) => {
        r.logos = { ...(r.logos || {}), [id]: { name: file.name, ...logo } };
        // Kort custom-logo-follows-drop: the selected zone, else the LARGEST one
        // (the first was the tiny heel tab, and a logo dragged out of it vanished).
        // The open area, else the whole product (kort custom-product-is-default-area).
        const zone = (activeArea && zoneById(r, activeArea)) || PRODUCT_ZONE;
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

  /**
   * Kort custom-customer-kit-from-url: an address that is not a picture is the customer's
   * site. The site reader returns up to four logo suggestions and the site's name;
   * nothing lands on the product until one is clicked (Calle: approve each part).
   */
  const r0Kit = () => recipeRef.current?.kit;
  const readCustomerSite = async (url) => {
    let host = url;
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep the text */ }
    setKit({ host, state: 'busy', candidates: [], used: [] });
    setStatus('');
    try {
      const res = await fetch('/api/capture-site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, kit: true }) });
      const data = await res.json().catch(() => ({}));
      const candidates = (res.ok && data?.domStyles?.logoCandidates) || [];
      const siteName = data?.domStyles?.siteName || '';
      setKit({ host, siteName, state: res.ok ? 'done' : 'failed', candidates, used: [] });
      const siteColours = (res.ok && data?.domStyles?.siteColours) || [];
      // UX-rond 2026-11-12: a new club's site does not mix with the last one. Its colours replace
      // the site group, and a logo group edited for the last club goes back to the logo's own.
      if (siteColours.length || (r0Kit()?.from && r0Kit().from !== host)) {
        patch((r) => { const was = r.kit?.from; r.kit = { ...(r.kit || {}), from: host, siteColours }; delete r.kit.siteEdited; if (was !== host) delete r.kit.colours; return r; });
      }
      trackActivation(FUNNEL.CUSTOM_KIT_READ, { host, logos: candidates.length, ok: res.ok });
    } catch {
      setKit({ host, state: 'failed', candidates: [], used: [] });
      trackActivation(FUNNEL.CUSTOM_KIT_READ, { host, logos: 0, ok: false });
    }
  };
  const pickKitLogo = async (c, index) => {
    const blob = await (await fetch(c.dataUrl)).blob();
    const ext = (blob.type.split('/')[1] || 'png').replace('svg+xml', 'svg');
    const name = kit?.siteName || kit?.host || 'logga';
    await addLogo(new File([blob], `${name}.${ext}`, { type: blob.type }), { customer: kit?.siteName || null });
    setKit((k) => (k ? { ...k, used: [...(k.used || []), index] } : k));
    trackActivation(FUNNEL.CUSTOM_KIT_CHOICE, { host: kit?.host, part: 'logo', from: c.from, index });
  };

  /**
   * A picture from the web (kort custom-paste-image): its own server first, our
   * /api/fetch-image when that server forbids it (CORS). Then the same road as an upload.
   */
  const addLogoFromUrl = async (raw) => {
    // Kort custom-kit-address-without-https: "dgk.nu" is an address too. The answer to text
    // that is not one stands under the field (addrError), never in the row at the top.
    const url = webAddress(raw);
    if (!url) { setAddrError(s.addrInvalid); return false; }
    setAddrError('');
    setStatus(s.fetchingImage);
    const asImage = async (res) => { if (!res.ok) throw new Error(String(res.status)); const b = await res.blob(); if (!/^image\//.test(b.type)) throw new Error('not-image'); return b; };
    let blob = null;
    try { blob = await asImage(await fetch(url, { mode: 'cors', credentials: 'omit' })); } catch { /* the picture's server said no: our proxy */ }
    if (!blob) {
      try { blob = await asImage(await fetch(`/api/fetch-image?url=${encodeURIComponent(url)}`)); } catch { readCustomerSite(url); return; }
    }
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'bild') || 'bild';
    await addLogo(new File([blob], name, { type: blob.type }));
    return true;
  };

  // ⌘V (kort custom-paste-image): a picture or a picture address from the web becomes a
  // logo on the open area; a layer copied in the studio comes back as before, as long
  // as the window was not left (leaving it to copy on the web = the web's clipboard wins).
  pasteHandler.current = (e) => {
    if (isField(e.target) || !recipe.photo) return;
    const items = [...(e.clipboardData?.items || [])];
    const file = items.find((it) => it.kind === 'file' && /^image\//.test(it.type))?.getAsFile();
    if (file) { e.preventDefault(); addLogo(file); return; }
    const text = (e.clipboardData?.getData('text/plain') || '').trim();
    if (/^https?:\/\/\S+$/i.test(text) && !clipLayerRef.current) { e.preventDefault(); addLogoFromUrl(text); return; }
    if (clipLayerRef.current) { e.preventDefault(); insertCopy(clipLayerRef.current, selLayer?.id); }
  };
  /** Kort custom-fair-colours-from-logo: the logo's colours on the drawn areas, one undo step. */
  /** The colours of the logo on the product (the one in use), else of every logo. */
  /** The logo's own colours (the one in use, else every logo), as read from the file. */
  const logoColoursOf = (r) => {
    const used = [...logosInUse(r)];
    const from = used.length === 1 ? [r.logos?.[used[0]]] : Object.values(r.logos || {});
    return [...new Set(from.flatMap((l) => l?.palette || []))];
  };
  /**
   * Kort custom-kit-site-colours: two groups, the logo's colours and the site's, with
   * black, white and grey left out (always offered by the bar anyway). A group the
   * person edited is kept as edited (`kit.colours`, `kit.siteColours`).
   */
  const kitGroupsOf = (r) => {
    const g = kitGroups({ logoColours: logoColoursOf(r), siteColours: r.kit?.siteColours || [] });
    return { logo: Array.isArray(r.kit?.colours) ? r.kit.colours : g.logo, site: Array.isArray(r.kit?.siteEdited) ? r.kit.siteEdited : g.site };
  };
  const clubPalette = (r) => { const g = kitGroupsOf(r); return [...g.logo, ...g.site]; };
  const giveClubColours = () => {
    const cache = cacheRef.current;
    const pal = clubPalette(recipeRef.current);
    if (!cache || !pal.length) return;
    const areaOf = (zid) => { const z = zoneById(recipeRef.current, zid); return z ? maskArea(cache.zone(z).mask) : 0; };
    let res = null;
    patch((r) => { res = clubColours(r, pal, areaOf, () => newId('layer')); return res.recipe; });
    trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: 'color', clubColours: true, areas: res?.count || 0 });
    setStatus(res?.count ? s.clubColoursDone.replace('{0}', res.count) : s.clubColoursNone);
  };
  const addZone = (from = 'brush') => {
    // Kort custom-area-brush-first: a rough brush cannot go wrong; the wand took the
    // whole white Tour shoe (mocka L≈205 vs läder L≈225, Calle 2026-11-06).
    // Kort custom-zone-from-product: or start as the whole product and erase what is not in it
    // (Photoshop's Select Subject + Alt-brush; Calle 2026-11-09).
    const whole = from === 'product';
    const z = { id: newId('zone'), name: `${s.zone} ${recipe.zones.length + 1}`, kind: 'paint', combine: true, strokes: [], tolerance: 22, feather: 1, edge: 'print', ...(whole ? { base: 'product' } : {}) };
    patch((r) => { r.zones.push(z); return r; });
    setSelected({ type: 'zone', id: z.id });
    setBrush((b) => ({ ...b, erase: whole }));
    if (whole) setStatus(s.fromProductHint);
  };

  /** The fill a click or a drop makes, for `zone` (its box gives the logo's and the pattern's size). */
  const buildFill = (kind, zone, { logoId = null, at = null, color = null, tile = null, colorB = '' } = {}) => {
    const logosNow = recipeRef.current.logos || {};
    const cache = cacheRef.current;
    const b = cache?.zone(zone).bounds || { x: 0, y: 0, w: 400, h: 400 };
    const firstLogo = (logoId && logosNow[logoId]) ? logoId : Object.keys(logosNow)[0];
    const pal = firstLogo ? logosNow[firstLogo].palette : [];
    const base = { id: newId('layer'), zone: zone.id, opacity: 1 };
    if (kind === 'color') return { ...base, kind, color: color || pal[0] || '#1f3a5f', contrast: 1.4 };
    if (kind === 'logo') {
      if (!firstLogo) return null;
      return { ...base, kind, logo: firstLogo, x: Math.round(at ? at[0] : b.x + b.w / 2), y: Math.round(at ? at[1] : b.y + b.h / 2), width: Math.round(Math.min(b.w, b.h, at ? 400 : Infinity) * 0.6), rotation: 0, contrast: 1.8 };
    }
    const t0 = tile || (firstLogo ? 'logo' : 'stripes');
    const isLogo = t0 === 'logo' && !!firstLogo;
    return { ...base, kind: 'pattern', tile: isLogo ? 'logo' : (t0 === 'logo' ? 'stripes' : t0), logo: firstLogo, size: Math.max(16, Math.round(Math.min(b.w, b.h) / 6)), gap: isLogo ? Math.round(Math.min(b.w, b.h) / 14) : 0, layout: 'grid', angle: 0, alternate: 0, whole: isLogo, colorA: color || pal[0] || '#1f3a5f', colorB: colorB || '', contrast: 1.6 };
  };
  const addLayer = (kind, zoneId, opts = {}) => {
    const zone = zoneById(recipe, zoneId) || selZone || zoneById(recipe, selLayer?.zone) || PRODUCT_ZONE;
    // "+ Logga" without a logo yet: the upload is the next step, open it.
    if (kind === 'logo' && !Object.keys(recipe.logos || {}).length) { setOpenArea(zone?.id || null); logoInputRef.current?.click(); return; }
    if (!zone) { setStatus(s.needZoneFirst); return; }
    const layer = buildFill(kind, zone, opts);
    if (!layer) { setStatus(s.needLogoFirst); return; }
    patch((r) => { r.layers.push(layer); return r; });
    setSelected({ type: 'layer', id: layer.id });
    trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind });
  };

  /** The drawn area under a photo point (the most specific one), or null. Not the whole product. */
  const drawnZoneAt = (x, y) => {
    const cache = cacheRef.current; if (!cache) return null;
    const { width: W, height: H } = cache.base;
    const p = Math.round(y) * W + Math.round(x);
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    let best = null; let bestSize = Infinity;
    for (const z of recipeRef.current.zones || []) {
      const hit = cache.zone(z);
      if (!(hit.mask[p] > 127) || !hit.bounds) continue;
      const size = hit.bounds.w * hit.bounds.h;
      if (size < bestSize) { best = z; bestSize = size; }
    }
    return best;
  };
  const onProduct = (x, y) => {
    const cache = cacheRef.current; if (!cache) return false;
    const { width: W, height: H } = cache.base;
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    return cache.zone(productZoneOf(recipeRef.current)).mask[Math.round(y) * W + Math.round(x)] > 127;
  };
  /**
   * Kort custom-kit-drag-to-part: the AI's parts at a point, smallest first, as outlines.
   * `window.__produlogSegmentAt(point, w, h)` answers in its place when set (tests).
   */
  const partsAtPoint = async (pt) => {
    const cache = cacheRef.current;
    const { width: W, height: H } = cache.base;
    let out;
    if (typeof window.__produlogSegmentAt === 'function') out = await window.__produlogSegmentAt(pt, W, H);
    else {
      const { segmentAt } = await import('../../lib/customizer/segment');
      const photo = recipeRef.current.photo || '';
      const key = `${photo.length}:${photo.slice(0, 120)}:${photo.slice(-60)}`;
      out = await segmentAt(cache.base, key, [pt], (p) => setStatus(
        p.phase === 'download' ? s.aiDownloading.replace('{0}', Math.round(p.fraction * 100)) : p.phase === 'encode' ? s.aiEncoding : s.dropFinding,
      ));
    }
    const productArea = maskArea(cache.zone(productZoneOf(recipeRef.current)).mask);
    return partChoices(out.candidates || [{ mask: out.mask, area: maskArea(out.mask), score: 1 }], out.best || 0, W, H, pt, { productArea });
  };
  /**
   * A colour or a pattern dropped on the picture. On a drawn area it lands there. On a part
   * nobody drew, the AI finds the part and the area + the fill are ONE undo step; the AI's
   * other answers stay at hand as "Mindre del · Större del".
   */
  const dropFill = async (fill, x, y) => {
    const opts = { color: fill.color, tile: fill.tile, colorB: fill.colorB };
    const hit = drawnZoneAt(x, y);
    if (hit) {
      // UX-rond 2026-11-12: a drop means "this colour here". The area's top colour (or pattern)
      // takes it, one undo step; "+ Lägg till" is the way to stack a second one.
      const top = [...recipeRef.current.layers].reverse().find((l) => l.zone === hit.id && !l.hidden && l.kind === (fill.kind === 'color' ? 'color' : 'pattern'));
      if (top) {
        const fresh = buildFill(fill.kind, hit, opts);
        const fields = fill.kind === 'color' ? { color: fresh.color } : { tile: fresh.tile, colorA: fresh.colorA, colorB: fresh.colorB, logo: fresh.logo, whole: fresh.whole, gap: fresh.gap };
        patch((r) => { Object.assign(r.layers.find((l) => l.id === top.id), fields); return r; });
        setOpenArea(hit.id); setSelected({ type: 'layer', id: top.id });
        noteOnPicture('');
        trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: fill.kind, drop: 'area', replaced: true });
        return;
      }
      const layer = buildFill(fill.kind, hit, opts);
      patch((r) => { r.layers.push(layer); return r; });
      setOpenArea(hit.id); setSelected({ type: 'layer', id: layer.id });
      noteOnPicture('');
      trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: fill.kind, drop: 'area' });
      return;
    }
    if (!onProduct(x, y)) { noteOnPicture(s.dropOffProduct); return; }
    if (aiBusy) return;
    setAiBusy(true); setStatus(s.dropFinding);
    const t0 = performance.now();
    try {
      const { polys, index } = await partsAtPoint([Math.round(x), Math.round(y)]);
      if (!polys.length) { setStatus(''); noteOnPicture(s.noPartHere); trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'drop', none: true }); return; }
      const zone = { id: newId('zone'), name: `${s.zone} ${recipeRef.current.zones.length + 1}`, kind: 'poly', combine: true, pts: polys[index], strokes: [], seeds: [], tolerance: 22, feather: 1, edge: 'seam', aiFrom: 'drop' };
      const step = { key: `drop:${zone.id}`, windowMs: Infinity };
      patch((r) => { r.zones.push(zone); return r; }, step);
      const layer = buildFill(fill.kind, zone, opts);
      patch((r) => { r.layers.push(layer); return r; }, step);
      // Always shown after an AI answer, also with one: two grey buttons say there is no other.
      setPartAlt({ zoneId: zone.id, polys, index });
      setOpenArea(zone.id); setSelected({ type: 'layer', id: layer.id });
      setOpenSecs((o) => ({ ...o, zones: true }));
      setStatus('');
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: true, kind: 'drop', choices: polys.length, ms: Math.round(performance.now() - t0) });
      trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: fill.kind, drop: 'part' });
    } catch (e) {
      console.warn('[custom] drop on a part failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'drop', error: String(e?.message || e).slice(0, 80) });
      setStatus(s.aiFailed);
    } finally { setAiBusy(false); }
  };
  dropFillRef.current = dropFill;
  /**
   * Kort custom-drag-fill-between-layers (Calle 2026-11-12): a fill dragged from one layer to
   * another moves there (⌥ copies), one undo step. On the picture it goes to the area under the
   * pointer, or to the part the AI finds there, the same way as a drop from Kunden.
   */
  const [layerDragOver, setLayerDragOver] = useState(null);
  const moveFill = (layerId, zoneId, copy = false, step = undefined) => {
    patch((r) => {
      const l = r.layers.find((q) => q.id === layerId); if (!l || l.zone === zoneId) return r;
      if (copy) r.layers.push({ ...structuredClone(l), id: newId('layer'), zone: zoneId });
      else l.zone = zoneId;
      return r;
    }, step);
    setOpenArea(zoneId);
    trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: 'move', copy });
  };
  const dropLayerOnPicture = async (layerId, x, y, copy) => {
    const hit = drawnZoneAt(x, y);
    if (hit) { moveFill(layerId, hit.id, copy); noteOnPicture(''); return; }
    if (!onProduct(x, y)) { noteOnPicture(s.dropOffProduct); return; }
    if (aiBusy) return;
    setAiBusy(true); setStatus(s.dropFinding);
    try {
      const { polys, index } = await partsAtPoint([Math.round(x), Math.round(y)]);
      if (!polys.length) { setStatus(''); noteOnPicture(s.noPartHere); return; }
      const zone = { id: newId('zone'), name: `${s.zone} ${recipeRef.current.zones.length + 1}`, kind: 'poly', combine: true, pts: polys[index], strokes: [], seeds: [], tolerance: 22, feather: 1, edge: 'seam', aiFrom: 'drop' };
      const step = { key: `move:${zone.id}`, windowMs: Infinity };
      patch((r) => { r.zones.push(zone); return r; }, step);
      moveFill(layerId, zone.id, copy, step);
      setPartAlt({ zoneId: zone.id, polys, index });
      setStatus('');
    } catch (e) {
      console.warn('[custom] moving a fill to a part failed', e);
      setStatus(s.aiFailed);
    } finally { setAiBusy(false); }
  };
  /**
   * Kort custom-click-finds-part: the tool "Klicka på ytan". The first click on a new area
   * asks the AI for the part there (≈1 s); a click on the same spot again takes the AI's
   * next answer (smaller, middle, larger, round again). Anywhere else, and whenever the AI
   * has no answer, the click adds what has the same colour, as before.
   */
  const wandClick = async (z, x, y, k) => {
    const pt = [Math.round(x), Math.round(y)];
    const addSeed = () => patch((r) => { const q = r.zones.find((t) => t.id === z.id); if (q) q.seeds = [...(q.seeds || []), pt]; return r; });
    if (partAlt?.zoneId === z.id && partAlt.at && Math.hypot(x - partAlt.at[0], y - partAlt.at[1]) < 14 * k) {
      const index = (partAlt.index + 1) % partAlt.polys.length;
      patch((r) => { const q = r.zones.find((t) => t.id === z.id); if (q) q.pts = partAlt.polys[index]; return r; }, { key: `part:${z.id}`, windowMs: Infinity });
      setPartAlt({ ...partAlt, index });
      return;
    }
    const fresh = !(z.pts?.length) && !(z.seeds?.length) && !(z.strokes?.length);
    if (!fresh || aiBusy || !onProduct(x, y)) { addSeed(); return; }
    setAiBusy(true); setStatus(s.dropFinding);
    const t0 = performance.now();
    try {
      const { polys, index } = await partsAtPoint(pt);
      if (!polys.length) { setStatus(''); noteOnPicture(s.noPartHere); trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'click', none: true }); return; }
      patch((r) => { const q = r.zones.find((t) => t.id === z.id); if (q) { q.pts = polys[index]; q.aiSeeds = [pt]; q.aiFrom = 'click'; } return r; });
      setPartAlt({ zoneId: z.id, polys, index, at: pt });
      setStatus(polys.length > 1 ? s.clickAgain : '');
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: true, kind: 'click', choices: polys.length, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      console.warn('[custom] click on a part failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'click', error: String(e?.message || e).slice(0, 80) });
      addSeed(); setStatus('');
    } finally { setAiBusy(false); }
  };
  wandClickRef.current = wandClick;
  /** "Mindre del · Större del": the area takes the AI's next answer; what lies on it follows. */
  const stepPart = (dir) => {
    if (!partAlt) return;
    const index = Math.max(0, Math.min(partAlt.polys.length - 1, partAlt.index + dir));
    if (index === partAlt.index) return;
    patch((r) => { const z = r.zones.find((q) => q.id === partAlt.zoneId); if (z) z.pts = partAlt.polys[index]; return r; }, { key: `part:${partAlt.zoneId}`, windowMs: Infinity });
    setPartAlt({ ...partAlt, index });
    trackActivation(FUNNEL.CUSTOM_KIT_CHOICE, { part: 'area', index, of: partAlt.polys.length });
  };

  /** Kort custom-images-library: a picture dragged out of Bilder lands where it is dropped. */
  const onLibraryDrop = (e) => {
    const cache = cacheRef.current;
    setDropHint(null);
    const movedLayer = e.dataTransfer.getData('application/x-produlog-layer');
    if (movedLayer && cache) { e.preventDefault(); const [lx, ly] = toPhoto(e); dropLayerOnPicture(movedLayer, lx, ly, e.altKey); return; }
    const rawFill = e.dataTransfer.getData('application/x-produlog-fill');
    if (rawFill && cache) {
      e.preventDefault();
      let fill = null; try { fill = JSON.parse(rawFill); } catch { /* not ours */ }
      if (fill?.kind) { const [fx, fy] = toPhoto(e); dropFill(fill, fx, fy); }
      return;
    }
    const id = e.dataTransfer.getData('application/x-produlog-logo');
    if (!id || !cache) return;
    e.preventDefault();
    const [x, y] = toPhoto(e);
    const { width: W, height: H } = cache.base;
    const at = zoneAtPoint(allZones(recipe).map((z) => ({ id: z.id, mask: cache.zone(z).mask })), W, H, x, y);
    if (!at) { noteOnPicture(s.logoOffProduct); return; }
    addLayer('logo', at, { logoId: id, at: [x, y] });
  };
  // A slider drag sends many changes: one undo step per control (same key).
  const setLayer = (id, fields) => patch((r) => { Object.assign(r.layers.find((l) => l.id === id), fields); return r; }, { key: `layer:${id}:${Object.keys(fields).join(',')}` });
  const setZone = (id, fields) => patch((r) => { const z = editableZone(r, id); if (z) Object.assign(z, fields); return r; }, { key: `zone:${id}:${Object.keys(fields).join(',')}` });
  /** Kort custom-area-shape-sliders: a slider let go (the value it landed on = what helped). */
  const shapeCommit = (slider) => {
    const z = recipeRef.current.zones.find((q) => q.id === selected?.id);
    if (z) trackActivation(FUNNEL.CUSTOM_SHAPE_SLIDER, { slider, value: Math.round((z[slider] || 0) * 100) / 100 });
  };
  /**
   * Kort custom-brush-smooth-edge, "Jämna till kanten": the area as drawn → its outline
   * → gentle bends rounded, sharp corners kept → an outline with points one can drag.
   * One undo step; the strokes and clicks are folded into the points.
   */
  const smoothEdge = (zoneId) => {
    const cache = cacheRef.current; const z = recipe.zones.find((q) => q.id === zoneId);
    if (!cache || !z) return;
    const { width: W, height: H } = cache.base;
    const poly = maskToPolygon(cache.zone(z).mask, W, H, [], { maxPts: 80 });
    if (poly.length < 3) return;
    const pts = fewNodes(smoothContour(poly, { corner: 60, passes: 2 }), W, H, 28);
    patch((r) => { const q = r.zones.find((t) => t.id === zoneId); Object.assign(q, { kind: 'poly', combine: true, curve: true, pts, strokes: [], seeds: [], subtract: [], edge: q.edge || 'seam' }); delete q.base; delete q.round; delete q.grow; return r; });
    setSelected({ type: 'zone', id: zoneId });
    setStatus(s.smoothEdgeDone);
  };
  /** Kort custom-auto-zones: the clicks → SAM in the browser → an editable outline. */
  /**
   * Kort custom-ai-snap-edge: the rough painting is the prompt, and the answer is
   * cut to the painting grown a little, so the AI can refine but never run off
   * over the whole (one-coloured) shoe.
   */
  /**
   * The sketch → the edge the AI sees (no save): { poly } or { poly: [], reason }.
   * Shared by "Låt AI dra kanten" and "Gör den till en riktig produkt".
   */
  const snapPolyOf = async (z, { quiet = false } = {}) => {
    const cache = cacheRef.current; const { width: W, height: H } = cache.base;
    const brushMask = cache.zone(z).mask;
    const product = cache.zone(productZoneOf(recipeRef.current)).mask;
    const { pos, neg, limit } = snapPrompt(brushMask, W, H, product);
    if (!pos.length) return { poly: [], reason: 'empty' };
    const t0 = performance.now();
    const { segmentAt } = await import('../../lib/customizer/segment');
    const photo = recipeRef.current.photo || '';
    const key = `${photo.length}:${photo.slice(0, 120)}:${photo.slice(-60)}`;
    const { mask, width, height } = await segmentAt(cache.base, key, [...pos, ...neg], (p) => { if (!quiet) setStatus(
      p.phase === 'download' ? s.aiDownloading.replace('{0}', Math.round(p.fraction * 100))
        : p.phase === 'encode' ? s.aiEncoding : s.aiFinding,
    ); }, [...pos.map(() => 1), ...neg.map(() => 0)], brushMask);
    for (let p = 0; p < mask.length; p++) if (!(limit[p] > 127)) mask[p] = 0;
    const agree = colourAgreement(cache.base, mask, brushMask);
    if (agree.applied) mask.set(agree.mask);
    const r = Math.max(2, Math.round(Math.min(W, H) * 0.005));
    const inv = new Uint8Array(mask.length); for (let p = 0; p < mask.length; p++) inv[p] = mask[p] ? 0 : 255;
    const eroded = growMask(inv, W, H, r); for (let p = 0; p < eroded.length; p++) eroded[p] = eroded[p] ? 0 : 255;
    const opened = growMask(eroded, W, H, r);
    for (let p = 0; p < mask.length; p++) mask[p] = mask[p] && opened[p] ? 255 : 0;
    let got = 0; let painted = 0;
    for (let p = 0; p < mask.length; p++) { if (mask[p]) got++; if (brushMask[p] > 127) painted++; }
    const poly = got > painted * 0.1 ? maskToPolygon(mask, width, height, pos) : [];
    trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: poly.length >= 3, prompt: quiet ? 'make-real' : 'brush', colourKept: +agree.kept.toFixed(2), colourCut: agree.applied, points: poly.length, ratio: painted ? +(got / painted).toFixed(2) : 0, ms: Math.round(performance.now() - t0) });
    return { poly };
  };
  const snapEdge = async (z) => {
    const cache = cacheRef.current; const { width: W, height: H } = cache.base;
    const brushMask = cache.zone(z).mask;
    const product = cache.zone(productZoneOf(recipeRef.current)).mask;
    const { pos, neg, limit } = snapPrompt(brushMask, W, H, product);
    if (!pos.length) { setStatus(s.aiNeedPaint); return; }
    setAiBusy(true);
    const t0 = performance.now();
    try {
      const { segmentAt } = await import('../../lib/customizer/segment');
      const photo = recipe.photo || '';
      const key = `${photo.length}:${photo.slice(0, 120)}:${photo.slice(-60)}`;
      const { mask, width, height } = await segmentAt(cache.base, key, [...pos, ...neg], (p) => setStatus(
        p.phase === 'download' ? s.aiDownloading.replace('{0}', Math.round(p.fraction * 100))
          : p.phase === 'encode' ? s.aiEncoding : s.aiFinding,
      ), [...pos.map(() => 1), ...neg.map(() => 0)], brushMask);
      for (let p = 0; p < mask.length; p++) if (!(limit[p] > 127)) mask[p] = 0;
      // Same material only: a neighbouring part in another colour (the beige
      // collar next to the white heel tab) goes, unless the painting itself is
      // several colours (then the cut is called off).
      const agree = colourAgreement(cache.base, mask, brushMask);
      if (agree.applied) mask.set(agree.mask);
      // Thin spurs (the padded collar strip next to the heel tab, mätt 2026-11-06)
      // go: shrink and grow back by ~0.5 % of the short side.
      const r = Math.max(2, Math.round(Math.min(W, H) * 0.005));
      const inv = new Uint8Array(mask.length); for (let p = 0; p < mask.length; p++) inv[p] = mask[p] ? 0 : 255;
      const eroded = growMask(inv, W, H, r); for (let p = 0; p < eroded.length; p++) eroded[p] = eroded[p] ? 0 : 255;
      const opened = growMask(eroded, W, H, r);
      for (let p = 0; p < mask.length; p++) mask[p] = mask[p] && opened[p] ? 255 : 0;
      // Almost nothing left of what was painted = the AI found no part there;
      // keep the painting. 10 %, not 40 %: a rough painting with the default
      // brush is ~3× the part it covers (heel tab 10.5k px under 34k painted,
      // mätt 2026-11-07), and 40 % threw away exactly that case.
      let got = 0; let painted = 0;
      for (let p = 0; p < mask.length; p++) { if (mask[p]) got++; if (brushMask[p] > 127) painted++; }
      const poly = got > painted * 0.1 ? maskToPolygon(mask, width, height, pos) : [];
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: poly.length >= 3, prompt: 'brush', colourKept: +agree.kept.toFixed(2), colourCut: agree.applied, points: poly.length, ratio: painted ? +(got / painted).toFixed(2) : 0, ms: Math.round(performance.now() - t0) });
      if (poly.length < 3) { setStatus(s.aiKeptPaint); return; }
      patch((r) => { const q = r.zones.find((x) => x.id === z.id); if (q) { q.kind = 'poly'; q.pts = poly; q.strokes = []; delete q.base; if (q.combine) q.seeds = []; q.aiFrom = 'brush'; } return r; });
      setStatus(s.aiDone);
    } catch (e) {
      console.warn('[custom] AI snap failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, prompt: 'brush', error: String(e?.message || e).slice(0, 80) });
      setStatus(s.aiFailed);
    } finally { setAiBusy(false); }
  };

  const aiSnaps = (z) => { const p = zoneParts(z); return z.kind === 'paint' || (!!z.combine && (!!p.strokes || (!!p.pts && !!p.seeds))); };
  const aiZone = async () => {
    const z = selZone; const cache = cacheRef.current;
    if (!z || !cache || aiBusy) return;
    // A painted zone, or one built with several tools, is its own prompt: the AI
    // draws the edge of everything there is (kort custom-tools-add-up).
    const parts = zoneParts(z);
    if (aiSnaps(z)) { snapEdge(z); return; }
    const pts = parts.pts
      ? (z.pts?.length ? [[z.pts.reduce((a, p) => a + p[0], 0) / z.pts.length, z.pts.reduce((a, p) => a + p[1], 0) / z.pts.length]] : [])
      : (z.seeds || []);
    if (!pts.length) { setStatus(s.aiNeedClick); return; }
    setAiBusy(true);
    const t0 = performance.now();
    try {
      const { segmentAt } = await import('../../lib/customizer/segment');
      const photo = recipe.photo || '';
      const key = `${photo.length}:${photo.slice(0, 120)}:${photo.slice(-60)}`;
      const { mask, width, height } = await segmentAt(cache.base, key, pts, (p) => setStatus(
        p.phase === 'download' ? s.aiDownloading.replace('{0}', Math.round(p.fraction * 100))
          : p.phase === 'encode' ? s.aiEncoding : s.aiFinding,
      ));
      const poly = maskToPolygon(mask, width, height, pts);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: poly.length >= 3, points: poly.length, ms: Math.round(performance.now() - t0) });
      if (poly.length < 3) { setStatus(s.aiNothing); return; }
      patch((r) => { const q = r.zones.find((x) => x.id === z.id); if (q) { q.kind = 'poly'; q.pts = poly; q.aiSeeds = pts.map(([x, y]) => [Math.round(x), Math.round(y)]); if (q.combine) q.seeds = []; } return r; });
      setStatus(s.aiDone);
    } catch (e) {
      console.warn('[custom] AI zone failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, error: String(e?.message || e).slice(0, 80) });
      setStatus(s.aiFailed);
    } finally { setAiBusy(false); }
  };
  /**
   * Kort custom-ai-find-all-areas: SAM over a grid of points on the product → every
   * part with its own edge (seams, material changes), as proposals to click yes to.
   */
  /** An English part name from the AI → the studio's word for it (unknown = as said, capitalised). */
  const partLabel = (name) => { const n = String(name || '').toLowerCase(); const t = s.partNames?.[n]; return t || (n ? n[0].toUpperCase() + n.slice(1) : ''); };
  const findParts = async () => {
    const cache = cacheRef.current;
    if (!cache || aiBusy) return;
    setAiBusy(true); setSelected(null); setOpenArea(null);
    const t0 = performance.now();
    try {
      const { segmentAll, segmentAt } = await import('../../lib/customizer/segment');
      const photo = recipe.photo || '';
      const key = `${photo.length}:${photo.slice(0, 120)}:${photo.slice(-60)}`;
      const { width: W, height: H } = cache.base;
      const product = cache.zone(productZoneOf(recipeRef.current)).mask;
      // Kort custom-parts-understand-product, step 0: understand the product first. The
      // AI names the parts and says roughly where they are; SAM draws each edge from
      // there. No answer (offline, quota) = the grid below, as before.
      setStatus(s.partsLooking);
      const k = Math.min(1, 768 / Math.max(W, H));
      const small = document.createElement('canvas'); small.width = Math.round(W * k); small.height = Math.round(H * k);
      small.getContext('2d').drawImage(canvasOf(cache.base), 0, 0, small.width, small.height);
      const answer = await requestParts(small.toDataURL('image/jpeg', 0.85));
      const prompts = answer ? partPrompts(answer, product, W, H) : [];
      if (prompts.length) {
        const cell = Math.max(W, H) / 256;
        const gw = Math.ceil(W / cell); const gh = Math.ceil(H / cell);
        const list = [];
        let prodN = 0; for (let p = 0; p < product.length; p++) if (product[p] > 127) prodN++;
        for (const [i, pr] of prompts.entries()) {
          setStatus(s.partsDrawing.replace('{0}', i + 1).replace('{1}', prompts.length));
          const prefer = new Uint8Array(W * H);
          for (let y = pr.box.y; y < pr.box.y + pr.box.h; y++) prefer.fill(255, y * W + pr.box.x, y * W + pr.box.x + pr.box.w);
          let mask;
          try { ({ mask } = await segmentAt(cache.base, key, [pr.point], null, null, prefer)); } catch { continue; }
          let n = 0; for (let p = 0; p < mask.length; p++) { if (!(product[p] > 127)) mask[p] = 0; else if (mask[p]) n++; }
          // Too small is noise; most of the product is the whole thing, not a part (as pickParts).
          if (n < W * H * 0.002 || n > prodN * 0.6) continue;
          const grid = new Uint8Array(gw * gh);
          for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
            const px = Math.min(W - 1, Math.round((x + 0.5) * cell)); const py = Math.min(H - 1, Math.round((y + 0.5) * cell));
            if (mask[py * W + px]) grid[y * gw + x] = 1;
          }
          // One area per part: a mask that mostly repeats an earlier one is the same part.
          const dup = list.some((q) => { let a = 0; let b = 0; for (let j = 0; j < grid.length; j++) { if (grid[j] && q.mask[j]) a++; if (grid[j] || q.mask[j]) b++; } return b && a / b > 0.7; });
          if (dup) continue;
          const full = maskToPolygon(mask, W, H, [pr.point]);
          if (full.length < 3) continue;
          list.push({ mask: grid, share: n / (W * H), point: pr.point, poly: full, full, name: pr.name, edge: pr.edge });
        }
        trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: list.length > 0, prompt: 'understand', product: answer.product, named: prompts.length, proposed: list.length, ms: Math.round(performance.now() - t0) });
        if (list.length) {
          // The AI already knows what is worth colouring: all of it is proposed, chosen.
          setParts({ list, gw, gh, cell, chosen: new Set(list.map((_, i) => i)), hover: -1, product: answer.product });
          setOpenSecs((o) => ({ ...o, zones: true }));
          setStatus(s.partsPickNamed.replace('{0}', answer.product || s.partsProduct));
          return;
        }
      }
      const res = await segmentAll(cache.base, key, product, (p) => setStatus(
        p.phase === 'download' ? s.aiDownloading.replace('{0}', Math.round(p.fraction * 100))
          : p.phase === 'encode' ? s.aiEncoding : s.partsFinding.replace('{0}', Math.round((p.fraction || 0) * 100)),
      ), { grid: 8, batch: 16 });
      const { gw, gh, cell } = res;
      const pg = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const px = Math.min(W - 1, Math.round((x + 0.5) * cell)); const py = Math.min(H - 1, Math.round((y + 0.5) * cell));
          if (product[py * W + px] > 127) pg[y * gw + x] = 1;
        }
      }
      // Mätt 2026-11-08 på Maja-skon: 0,85 tappade sidopanelen i var annan körning (den
      // låg på 0,85); 0,8 ger ~10 förslag med sidan kvar. Överlapp är ok: minsta delen
      // under pekaren vinner, så den tvetydiga mindre ligger "överst".
      const picked = pickParts(res.cands.filter((c) => c.score >= 0.8), pg, { iou: 0.7, min: 0.01, max: 0.6 });
      const list = picked.map((p) => ({
        mask: p.mask, share: p.share, point: p.point,
        // Kort custom-find-parts-clear-and-findable: the preview looks like the area it saves.
        poly: gridOutline(p.mask, gw, gh, cell),
      })).filter((p) => p.poly.length >= 3);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: list.length > 0, prompt: 'all', points: res.points, candidates: res.cands.length, proposed: list.length, ms: Math.round(performance.now() - t0) });
      if (!list.length) { setStatus(s.partsNone); return; }
      setParts({ list, gw, gh, cell, chosen: new Set(), hover: -1 });
      setOpenSecs((o) => ({ ...o, zones: true }));
      setStatus(s.partsPick);
    } catch (e) {
      console.warn('[custom] find parts failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, prompt: 'all', error: String(e?.message || e).slice(0, 80) });
      setStatus(s.aiFailed);
    } finally { setAiBusy(false); }
  };
  /** "Klar": each chosen part is drawn again at the photo's full size, then saved as an area. */
  const keepParts = async () => {
    const cache = cacheRef.current; const pr = parts;
    if (!cache || !pr) return;
    const picks = [...pr.chosen].sort((a, b) => a - b).map((i) => pr.list[i]);
    if (!picks.length) { setParts(null); setStatus(''); return; }
    setAiBusy(true); setStatus(s.partsSaving);
    const zones = [];
    try {
      const { segmentAt } = await import('../../lib/customizer/segment');
      const photo = recipe.photo || '';
      const key = `${photo.length}:${photo.slice(0, 120)}:${photo.slice(-60)}`;
      const { width: W, height: H } = cache.base;
      const product = cache.zone(productZoneOf(recipeRef.current)).mask;
      for (const p of picks) {
        if (p.full) {
          zones.push({ id: newId('zone'), kind: 'poly', combine: true, pts: p.full, tolerance: 22, feather: 1, edge: p.edge || 'seam', aiFrom: 'understand', partName: partLabel(p.name) });
          continue;
        }
        const up = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) {
          const gy = Math.min(pr.gh - 1, Math.floor(y / pr.cell));
          for (let x = 0; x < W; x++) if (p.mask[gy * pr.gw + Math.min(pr.gw - 1, Math.floor(x / pr.cell))]) up[y * W + x] = 255;
        }
        let poly = [];
        try {
          const { mask } = await segmentAt(cache.base, key, [p.point], null, null, up);
          for (let i = 0; i < mask.length; i++) if (!(product[i] > 127)) mask[i] = 0;
          poly = maskToPolygon(mask, W, H, [p.point]);
        } catch { /* keep the coarse outline */ }
        if (poly.length < 3) poly = p.poly.map(([x, y]) => [Math.round(x), Math.round(y)]);
        zones.push({ id: newId('zone'), kind: 'poly', combine: true, pts: poly, tolerance: 22, feather: 1, edge: 'print', aiFrom: 'all' });
      }
    } finally { setAiBusy(false); }
    patch((r) => { zones.forEach(({ partName, ...z }) => r.zones.push({ ...z, name: partName || `${s.part} ${r.zones.length + 1}` })); return r; });
    trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: true, prompt: 'all', kept: zones.length, proposed: pr.list.length });
    setParts(null); setStatus(s.partsSaved.replace('{0}', zones.length));
  };
  const readShape = async () => {
    const cache = cacheRef.current;
    if (!cache || shapeBusy) return;
    setShapeBusy(true);
    const t0 = performance.now();
    try {
      const { estimateDepth } = await import('../../lib/customizer/segment');
      const depth = await estimateDepth(cache.base, (p) => setStatus(
        p.phase === 'download' ? s.aiDownloading.replace('{0}', Math.round(p.fraction * 100)) : s.shapeBusy,
      ));
      patch((r) => ({ ...r, surface: { depth } }));
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: true, kind: 'shape', ms: Math.round(performance.now() - t0) });
      setStatus(s.shapeDone);
    } catch (e) {
      console.warn('[custom] shape failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'shape', error: String(e?.message || e).slice(0, 80) });
      setStatus(s.shapeFailed);
    } finally { setShapeBusy(false); }
  };

  const polishNow = async () => {
    const c = viewRef.current; const cache = cacheRef.current;
    if (!c || !cache || polishBusy) return;
    // The latest recipe, not this render's: "Gör den till en riktig produkt" changes it just before.
    const recipe = recipeRef.current;
    setPolishBusy(true); setStatus(s.polishBusy); setPolishMsg('');
    const t0 = performance.now();
    const key = designKeyOf(recipe);
    try {
      // Our version, exactly as rendered (the canvas may show an older AI version).
      const ours = await renderDesign(cache, recipe, logoCanvases.current, surfaceRef.current);
      const W = ours.width; const H = ours.height;
      // Pad to the model's nearest ratio (filled with the photo's corner colour),
      // so the answer can be cropped back and lie exactly on ours.
      const aspect = nearestAspect(W, H);
      const pad = padToAspect(W, H, aspect);
      // Kort custom-polish-sharp-and-legible-mark: the photo's own size goes out (MAX_PHOTO),
      // and the answer is asked for in 2K; 1536 px in and 1K back was a blurrier shoe than ours.
      const k = Math.min(1, MAX_PHOTO / Math.max(pad.W, pad.H));
      const send = document.createElement('canvas');
      send.width = Math.round(pad.W * k); send.height = Math.round(pad.H * k);
      const sctx = send.getContext('2d');
      const corner = ours.data.slice(0, 3);
      sctx.fillStyle = `rgb(${corner[0]},${corner[1]},${corner[2]})`;
      sctx.fillRect(0, 0, send.width, send.height);
      sctx.drawImage(canvasOf(ours), pad.x * k, pad.y * k, W * k, H * k);
      const designUrl = send.toDataURL('image/jpeg', 0.9);
      // Kort custom-polish-colour-as-instruction (mätt 2026-11-10, ex-colour): a colour area
      // goes as an INSTRUCTION on the real photo, our render is only the map of where. Asked
      // to retouch our flat colour the model returns a painted plate; asked to recolour the
      // photo it returns dyed leather. Marks and patterns stay pixels in image 1.
      const colours = recipe.layers.filter((l) => l.kind === 'color' && !l.hidden);
      const recolourAll = recolourList(recipe, colours);
      // `mark` is ours (which area the map marks), never sent.
      // Kort custom-pattern-as-instruction: a pattern on an area with Kant Söm/Mjuk goes as words too.
      const worded = new Set(instructedPatterns(recipe).map((l) => l.id));
      const recolour = [...recolourAll.map(({ mark, ...r }) => r), ...patternEntries(recipe)]; // eslint-disable-line no-unused-vars
      const marked = recolourAll.filter((r) => r.mark).map((r) => r.mark);
      let first = designUrl; let second;
      if (recolour.length) {
        const marksOnly = await renderDesign(cache, { ...recipe, layers: recipe.layers.filter((l) => l.kind !== 'color' && !worded.has(l.id)) }, logoCanvases.current, surfaceRef.current);
        sctx.fillRect(0, 0, send.width, send.height);
        sctx.drawImage(canvasOf(marksOnly), pad.x * k, pad.y * k, W * k, H * k);
        first = send.toDataURL('image/jpeg', 0.9);
        second = designUrl;
        if (marked.length) {
          // The map shows an unnamed material-only area in MATERIAL_MARK so the prompt can point at it.
          const map = await renderDesign(cache, { ...recipe, layers: [...recipe.layers, ...marked.map((z) => ({ id: `mark-${z}`, kind: 'color', zone: z, color: MATERIAL_MARK }))] }, logoCanvases.current, surfaceRef.current);
          sctx.fillRect(0, 0, send.width, send.height);
          sctx.drawImage(canvasOf(map), pad.x * k, pad.y * k, W * k, H * k);
          second = send.toDataURL('image/jpeg', 0.9);
        }
      } else {
        // Kort custom-polish-relight-not-replace: the photo before the design, padded the
        // same way, so the AI sees the real material and carries it across the print.
        sctx.fillRect(0, 0, send.width, send.height);
        sctx.drawImage(canvasOf(cache.base), pad.x * k, pad.y * k, W * k, H * k);
        second = send.toDataURL('image/jpeg', 0.9);
      }
      const res = await requestPolish(first, {
        aspectRatio: aspect, size: '2K',
        originalDataUrl: second, note: polishNote.trim() || undefined,
        recolour: recolour.length ? recolour : undefined,
        marks: recolour.length ? recipe.layers.some((l) => l.kind !== 'color' && !l.hidden && !worded.has(l.id)) : undefined,
      });
      if (res.error) {
        trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'polish', billing: !!res.billing, ms: Math.round(performance.now() - t0) });
        setStatus(''); setPolishMsg(res.error === 'offline' ? s.polishOffline : res.signup ? res.error : res.billing ? s.polishUnavailable : s.polishFailed);
        return;
      }
      const answer = await loadImage(res.image);
      // Crop the padding back off: the AI picture at exactly our size.
      const sx = answer.naturalWidth / pad.W; const sy = answer.naturalHeight / pad.H;
      const crop = document.createElement('canvas'); crop.width = W; crop.height = H;
      const cctx = crop.getContext('2d', { willReadFrequently: true });
      cctx.drawImage(answer, pad.x * sx, pad.y * sy, W * sx, H * sy, 0, 0, W, H);
      let theirs = cctx.getImageData(0, 0, W, H);
      // Kort custom-polish-register: a model may answer in its own ratio (fal's 4:5 is
      // 928×1152, Google's 896×1152) and set the product a few px off. Line the product's
      // box up with ours; only a box of another SHAPE means the AI reframed.
      const reg = registerBoxes(productBox(ours), productBox(theirs), W, H);
      const frame = !reg || reg.shape > 0.05;
      if (reg && !frame && (Math.abs(reg.x) > 1 || Math.abs(reg.y) > 1 || Math.abs(reg.w - W) > 2 || Math.abs(reg.h - H) > 2)) {
        const shifted = document.createElement('canvas'); shifted.width = W; shifted.height = H;
        const sh = shifted.getContext('2d', { willReadFrequently: true });
        sh.fillStyle = `rgb(${corner[0]},${corner[1]},${corner[2]})`; sh.fillRect(0, 0, W, H);
        sh.drawImage(crop, reg.x, reg.y, reg.w, reg.h, 0, 0, W, H);
        theirs = sh.getImageData(0, 0, W, H);
      }
      // Mätt 2026-11-09: the model can hand back the PHOTO instead of the design (all of it
      // gone, agreement 0). Where the design differs from the photo, is the answer nearer
      // the photo than the design? Then say so, and keep showing the design.
      {
        const a = ours.data; const b = theirs.data; const o = cache.base.data;
        let toDesign = 0; let toPhoto = 0; let n = 0;
        for (let i = 0; i < a.length; i += 16) {
          const dd = Math.abs(a[i] - o[i]) + Math.abs(a[i + 1] - o[i + 1]) + Math.abs(a[i + 2] - o[i + 2]);
          if (dd < 60) continue;
          toDesign += Math.abs(b[i] - a[i]) + Math.abs(b[i + 1] - a[i + 1]) + Math.abs(b[i + 2] - a[i + 2]);
          toPhoto += Math.abs(b[i] - o[i]) + Math.abs(b[i + 1] - o[i + 1]) + Math.abs(b[i + 2] - o[i + 2]);
          n++;
        }
        if (n > 200 && toPhoto < toDesign * 0.6) {
          trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'polish', returnedPhoto: true, model: res.model, ms: Math.round(performance.now() - t0) });
          setStatus(''); setPolishMsg(s.polishReturnedPhoto);
          return;
        }
      }
      // Diagnostic (window.__produlog*): the AI's raw answer and our design, to see why a mark fell.
      try {
        const oc = document.createElement('canvas'); oc.width = W; oc.height = H; oc.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(ours.data), W, H), 0, 0);
        const ac = document.createElement('canvas'); ac.width = W; ac.height = H; ac.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(theirs.data), W, H), 0, 0);
        window.__produlogLastPolish = { answer: res.image, cropped: crop.toDataURL('image/jpeg', 0.85), aligned: ac.toDataURL('image/png'), ours: oc.toDataURL('image/png'), reg };
      } catch (err) { window.__produlogLastPolish = { error: String(err) }; }
      // Kort custom-polish-trust-pro-or-tools (dom 2026-11-10, fem mätta fall): Pro's answer is
      // shown as it came. Our picture is a MAP (rough outline, flat colour, white photo), not
      // the truth, and every pixel veto against it made the picture worse (a black logo, a
      // white strip at the heel, a flat block of our colour). The old gates live on as
      // MEASUREMENTS: the user compares (AI version / Min version / hold / try again) and the
      // status line warns when a measure looks off. Skyddsräcke v2 stays in the prompt.
      const isMark = (l) => l.kind === 'logo' || (l.kind === 'pattern' && l.tile === 'logo');
      const vis = recipe.layers.filter((l) => !l.hidden);
      const count = (m) => m.reduce((n, v) => n + (v > 127 ? 1 : 0), 0);
      const binOf = (m) => { const b = new Uint8Array(W * H); for (let p = 0; p < b.length; p++) b[p] = m[p] > 127 ? 255 : 0; return b; };
      const bare = await renderDesign(cache, { ...recipe, layers: recipe.layers.filter((l) => !isMark(l)) }, logoCanvases.current, surfaceRef.current);
      const inkA = inkAlpha(ours, bare);
      const inkMask = binOf(inkA);
      const hasInk = inkMask.some((v) => v);
      const distance = hasInk ? logoDrift(ours, theirs, inkMask) : 0;
      const MARK_AGREE = 0.85;
      /** The mark's print colours: its tint, or the logo's own palette. */
      const markPrints = (l) => {
        const lg = recipe.logos?.[l.logo];
        const own = (lg?.palette || []).map(hexToRgb);
        if (l.tint) return l.tintMode === 'keepInk' ? [hexToRgb(l.tint), ...own.slice(0, 1)] : [hexToRgb(l.tint)];
        if (l.kind === 'pattern' && l.colorA && !own.length) return [hexToRgb(l.colorA)];
        return own.length ? own : [hexToRgb(l.colorA || '#1d1d1f')];
      };
      /** What the mark sits on: the area's colour layer, else the material without marks. */
      const groundOf = (z, zm) => {
        const c = vis.find((q) => q.kind === 'color' && q.zone === z.id);
        return c ? hexToRgb(c.color) : meanColour(bare, binOf(zm));
      };
      // Where something was drawn: the AI changing colour there is not "a recolour nobody asked for".
      const known = new Uint8Array(W * H);
      const marks = []; // per mark: how close the AI's print is to the customer's (measured, not applied)
      for (const l of vis) {
        if (l.kind !== 'pattern') continue;
        const z = zoneById(recipe, l.zone); if (!z) continue;
        const zm = cache.zone(z).mask;
        for (let p = 0; p < zm.length; p++) if (zm[p] > known[p]) known[p] = zm[p];
        if (!isMark(l)) continue;
        const bin = binOf(zm);
        const agree = markAgreement(ours, theirs, bin, markPrints(l), groundOf(z, zm));
        marks.push({ id: l.id, kind: 'pattern', agree: Math.round(agree * 100) / 100, drift: Math.round(logoDrift(ours, theirs, bin)) });
      }
      const logos = vis.filter((l) => l.kind === 'logo');
      if (hasInk && logos.length) {
        const prints = [...new Map(logos.flatMap(markPrints).map((c) => [c.join(','), c])).values()];
        const agree = markAgreement(ours, theirs, inkMask, prints, meanColour(bare, inkMask));
        marks.push({ kind: 'logo', agree: Math.round(agree * 100) / 100, drift: Math.round(distance) });
      }
      // Colour panels: is the AI's mean colour near the asked one? (Fall C: Pro coloured more
      // than the area, which is an instruction question, see Kant = Tryckt.)
      const panels = []; let held = 0;
      for (const l of vis) {
        if (l.kind !== 'color') continue;
        const z = zoneById(recipe, l.zone); if (!z) continue;
        const m = cache.zone(z).mask;
        const own = new Uint8Array(W * H); for (let p = 0; p < m.length; p++) own[p] = known[p] > 127 ? 0 : m[p];
        const match = panelColourMatch(ours, theirs, cache.base, own);
        const kept = !!match && match.dist < 40;
        panels.push({ id: l.id, kind: 'color', dist: match ? Math.round(match.dist) : null, coloured: match ? Math.round(match.kept * 100) / 100 : 0, kept });
        for (let p = 0; p < own.length; p++) { if (own[p] > known[p]) known[p] = own[p]; if (!kept && own[p] > 127) held++; }
      }
      // The asked colour carried past our rough map to the part's seams is the instruction done.
      const spill = recolour.length
        ? instructedSpill(theirs, colours.map((l) => ({ mask: cache.zone(zoneById(recipe, l.zone) || productZoneOf(recipe)).mask, rgb: hexToRgb(l.color) })), W, H, { reach: Math.round(Math.max(W, H) * 0.1), shadowReach: Math.round(Math.max(W, H) * 0.01) })
        : new Uint8Array(W * H);
      const logoW = Math.max(0, ...logos.map((l) => l.width || 0));
      const inkGrown = logoW ? featherMask(growMask(inkA, W, H, Math.round(logoW * 0.12)), W, H, 2) : inkA;
      // Kort custom-ai-colours-only-what-was-drawn (ux-rond 2026-11-12b): the asked colour carried far past
      // a part with no seam is an invented panel, not the instruction done. Measured, never a veto: per part
      // sent as a whole part, the asked colour OUTSIDE every drawn area and the marks, against the part's own area.
      const overflow = [];
      if (recolour.length) {
        const drawn = new Uint8Array(W * H);
        for (const l of colours) { const zm = cache.zone(zoneById(recipe, l.zone) || productZoneOf(recipe)).mask; for (let p = 0; p < zm.length; p++) if (zm[p] > 127) drawn[p] = 1; }
        for (const l of colours) {
          const z = zoneById(recipe, l.zone); if (!z || (z.edge === 'print' && !z.finish)) continue;
          const zm = cache.zone(z).mask; const area = count(zm); if (!area) continue;
          const own = instructedSpill(theirs, [{ mask: zm, rgb: hexToRgb(l.color) }], W, H, { reach: Math.round(Math.max(W, H) * 0.1), shadowReach: Math.round(Math.max(W, H) * 0.01) });
          let out = 0; for (let p = 0; p < own.length; p++) if (own[p] && !drawn[p] && inkGrown[p] < 128) out++;
          const ratio = Math.round((out / area) * 10) / 10;
          overflow.push({ zone: z.id, name: z.name || '', ratio, over: ratio > OVERFLOW_LIMIT, canExact: !z.finish });
        }
      }
      for (let p = 0; p < known.length; p++) { if (spill[p]) known[p] = 255; if (inkGrown[p] > known[p]) known[p] = inkGrown[p]; }
      // Where nobody drew (ours = the photo), did the AI change a colour?
      const productMask = cache.zone(productZoneOf(recipeRef.current)).mask;
      const recolScope = new Uint8Array(W * H);
      { const o = ours.data; const b0 = cache.base.data;
        for (let p = 0, i = 0; p < recolScope.length; p++, i += 4) {
          if (known[p] > 127) continue;
          if (Math.hypot(o[i] - b0[i], o[i + 1] - b0[i + 1], o[i + 2] - b0[i + 2]) < 24) recolScope[p] = productMask[p];
        } }
      const recoloured = count(recolouredMask(ours, theirs, recolScope));
      // Marks the AI invented elsewhere in the customer's colours.
      const pal = [...new Set([
        ...Object.values(recipe.logos || {}).flatMap((lg) => lg.palette || []),
        ...(recolour.length ? [] : vis.filter((l) => l.kind === 'color' && l.color).map((l) => l.color)),
      ])].map(hexToRgb);
      const inventedPx = count(inventedMarks(ours, theirs, known, pal, { base: cache.base }));
      // Kort custom-polish-sharp-and-legible-mark (Calle 2026-11-11: "Djursholms-loggan är
      // svårtydlig"): a small mark with text is the customer's, not the AI's. When the logo is
      // narrower than 220 px in the AI's own picture, or the measure says it changed, OUR logo
      // goes back in with the AI's light. Large marks and logo patterns stay the AI's.
      const aiScale = answer.naturalWidth / pad.W;
      const logoMark = marks.find((m) => m.kind === 'logo');
      const tooSmall = logos.some((l) => (l.width || 0) * aiScale < 220);
      let restored = false;
      if (hasInk && logos.length && (tooSmall || (logoMark && logoMark.agree < MARK_AGREE))) {
        const noLogos = await renderDesign(cache, { ...recipe, layers: recipe.layers.filter((l) => l.kind !== 'logo') }, logoCanvases.current, surfaceRef.current);
        // Kort custom-polish-one-mark: the AI's own drawing of the mark goes, ours takes its place.
        const ink = inkAlpha(ours, noLogos);
        // Kort custom-mark-patch-stays-on-its-part: the patch stays on the surface the mark sits on.
        const areaIds = [...new Set(vis.filter((l) => l.kind !== 'logo' && l.zone).map((l) => l.zone))];
        const areaMasks = areaIds.map((id) => zoneById(recipe, id)).filter(Boolean).map((z) => cache.zone(z).mask);
        const within = markSurface(areaMasks, ink, ours.width, ours.height);
        theirs = restoreMark(ours, theirs, ink, { within }).image;
        restored = true;
        if (logoMark) logoMark.restored = true;
      }
      // Kort custom-make-real-box-earns-every-word: only the mark measure warns, on the picture it is about.
      const warn = marks.some((m) => m.agree < MARK_AGREE && !m.restored);
      // Diagnostic (window.__produlogLastPolish): the measures, counted, none applied.
      try { window.__produlogLastPolish = { ...(window.__produlogLastPolish || {}), gates: { spill: count(spill), recoloured, invented: inventedPx, held }, marks, panels, warn, restored, overflow }; } catch { /* diagnostics only */ }
      const img = canvasOf(theirs);
      // Kort custom-polish-keep-history skiva 1: the design the finish was made from, so an
      // edit afterwards hides the AI picture but never loses it ("Tillbaka till AI-bilden").
      const n = ++polishSeq.current;
      const tk = 48 / H; const tc = document.createElement('canvas');
      tc.width = Math.max(1, Math.round(W * tk)); tc.height = 48;
      tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
      const thumb = tc.toDataURL('image/jpeg', 0.6);
      // The picture as a JPEG to keep (an OffscreenCanvas has no toDataURL).
      const keep = document.createElement('canvas'); keep.width = W; keep.height = H;
      keep.getContext('2d').drawImage(img, 0, 0);
      const src = keep.toDataURL('image/jpeg', 0.92);
      setPolishes((list) => [{ id: n, n, thumb, key, at: Date.now(), img, src, frame, warn, invented: inventedPx, distance: Math.round(distance), forced: false, size: `${answer.naturalWidth}x${answer.naturalHeight}`, model: res.model, marks, panels, overflow: overflow.filter((o) => o.over) }, ...list].slice(0, KEEP_POLISHES));
      setPickId(n);
      setShowAi(true);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: true, kind: 'polish', recolour: recolour.length, exact: recolour.filter((r) => r.edge === 'exact').length, patterns: worded.size, marks: marks.length, warn, agree: marks.length ? Math.min(...marks.map((m) => m.agree)) : null, panelsHeld: panels.filter((p) => !p.kept).length, note: !!polishNote.trim(), invented: inventedPx, recoloured, frame, distance: Math.round(distance), model: res.model, ms: Math.round(performance.now() - t0) });
      // The frame note stands in the section with its own button; the rest under the versions.
      setStatus(''); setPolishMsg(frame ? '' : restored ? s.polishMarkKept : '');
    } catch (e) {
      console.warn('[custom] polish failed', e);
      setStatus(''); setPolishMsg(s.polishFailed);
    } finally { setPolishBusy(false); }
  };

  /**
   * Kort custom-make-it-real-button (skyddsräcke v2: skissen är en avsikt, loggan är
   * kundens, resten är produktens). One button: the sketch's edges snap to the seams,
   * the product's shape is read, patterns and logos follow it, then the AI finish.
   * Everything before the finish is ONE undo step.
   */
  /** Kort custom-ai-colours-only-what-was-drawn: these parts as exactly their shape (Kant = Tryckt, one undo step), then the finish again. */
  const redoJustMyShape = (zoneIds) => {
    patch((r) => { for (const z of r.zones) if (zoneIds.includes(z.id) && !z.finish) z.edge = 'print'; return r; });
    trackActivation(FUNNEL.CUSTOM_AI_ZONE, { kind: 'overflow-redo', parts: zoneIds.length });
    polishNow();
  };
  const [realBusy, setRealBusy] = useState(false);
  const makeReal = async () => {
    const cache = cacheRef.current;
    if (!cache || realBusy || polishBusy || aiBusy) return;
    setRealBusy(true); setSelected(null);
    const t0 = performance.now();
    const r0 = recipeRef.current;
    const used = new Set(r0.layers.filter((l) => !l.hidden).map((l) => l.zone));
    // Kort custom-drawn-shape-stays-drawn: "Just this shape" is never snapped to the seams
    // (measured 2026-11-12: Sidan, Printed, went 6 → 26 points and the side turned orange).
    const sketchy = (z) => used.has(z.id) && !z.aiFrom && z.edge !== 'print' && (z.kind === 'paint' || (z.kind === 'poly' && !z.curve && (z.pts?.length || 0) <= 12));
    const snapped = {};
    let failed = 0;
    try {
      const todo = r0.zones.filter(sketchy);
      for (const [i, z] of todo.entries()) {
        setStatus(s.realEdges.replace('{0}', i + 1).replace('{1}', todo.length));
        try { const { poly } = await snapPolyOf(z, { quiet: true }); if (poly.length >= 3) snapped[z.id] = poly; else failed++; } catch { failed++; }
      }
      let depth = r0.surface?.depth || null;
      if (!depth) {
        const { estimateDepth } = await import('../../lib/customizer/segment');
        depth = await estimateDepth(cache.base, (p) => setStatus(
          p.phase === 'download' ? s.realShapeDownload.replace('{0}', Math.round(p.fraction * 100)) : s.realShape,
        ));
      }
      setStatus(s.realBend);
      // The normals now, so the finish renders with the bend (the effect catches up later).
      const { width: W, height: H } = cache.base;
      const D = depthFromGray(imageDataOf(await loadImage(depth), W, H));
      surfaceRef.current = { normals: normalsFromDepth(D, W, H) };
      let moved = 0;
      patch((r) => {
        for (const z of r.zones) {
          if (!snapped[z.id]) continue;
          z.kind = 'poly'; z.pts = snapped[z.id]; z.strokes = []; if (z.combine) z.seeds = []; z.aiFrom = 'make-real';
        }
        r.surface = { ...(r.surface || {}), depth };
        for (const l of r.layers) {
          if ((l.kind === 'pattern' || l.kind === 'logo') && l.bend == null) l.bend = 0.5;
          // A logo whose area moved away from under it comes back onto the area.
          if (l.kind === 'logo' && snapped[l.zone]) {
            const hit = cache.zone(r.zones.find((z) => z.id === l.zone));
            const inside = hit.mask[Math.round(l.y) * W + Math.round(l.x)] > 127;
            if (!inside && hit.bounds) { l.x = Math.round(hit.bounds.x + hit.bounds.w / 2); l.y = Math.round(hit.bounds.y + hit.bounds.h / 2); moved++; }
          }
        }
        return r;
      });
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: true, kind: 'make-real', snapped: Object.keys(snapped).length, failed, moved, ms: Math.round(performance.now() - t0) });
      if (moved) setStatus(s.realLogoMoved);
    } catch (e) {
      console.warn('[custom] make real failed', e);
      trackActivation(FUNNEL.CUSTOM_AI_ZONE, { ok: false, kind: 'make-real', error: String(e?.message || e).slice(0, 80) });
      setStatus(s.aiFailed);
      setRealBusy(false);
      return;
    }
    setRealBusy(false);
    await polishNow();
  };
  const loadExample = (which) => { logoCanvases.current = {}; patch(() => exampleRecipe(lang, which === 'apron' ? 'apron' : 'shoe')); setSelected(null); setPicking(false); };
  const pickRow = (rowId) => { setPicking(false); navigate(`${base}/custom?row=${encodeURIComponent(rowId)}&via=picker`); };

  /** A pasted product page → its picture, name and SKU (butiksimportens kaskad, one product). */
  const fetchProductPage = async (input = url) => {
    const clean = String(input || '').trim(); if (!clean) return false;
    setStatus(s.urlBusy); setBusy(true);
    try {
      const res = await importStoreAsTable(clean);
      if (res.error || !res.rows?.length) { setStatus(res.error || s.urlNoPhoto); return false; }
      // The import reads the whole shop (a product page is "this shop" there,
      // scope:product-page is only noted), so the pasted product is picked out
      // by its product link: the last path segment is the product's handle.
      const row = res.rows.length === 1 ? res.rows[0] : rowForProductPage(res.headers, res.rows, clean);
      if (!row) { setStatus(s.urlNotOne); return false; }
      const photo = rowPhoto(res.headers, row, []);
      if (!photo) { setStatus(s.urlNoPhoto); return false; }
      const ni = nameIndexOf(res.headers); const si = skuIndexOf(res.headers);
      logoCanvases.current = {};
      setRecipe((r) => ({
        zones: [], layers: [], logos: r.logos || {}, photo, material: r.material, polishNote: r.polishNote,
        origin: { rowId: null, name: ni >= 0 ? String(row.cells[ni] || '') : '', sku: si >= 0 ? String(row.cells[si] || '') : '', url: clean },
      }), { fresh: true });
      setSelected(null); setSaved(null); setUrlOpen(false); setPicking(false);
      if (rowParam) navigate(`${base}/custom?via=url`, { replace: true });
      setStatus('');
      return true;
    } catch (e) { setStatus(e.message || s.urlNoPhoto); return false; } finally { setBusy(false); }
  };
  // Kort custom-guest-lands-in-the-studio (Calle 2026-11-13): a guest who opens the studio sees a
  // shoe at once. `?url=<product page>` brings that product in; without it, or when the page
  // cannot be read, the example shoe (never an empty canvas).
  const urlParam = searchParams.get('url');
  // Kort `landing-custom-row`: startsidans länk ber om förklädet den visade.
  const exampleParam = searchParams.get('example');
  // A guest with neither an imported shop nor a picked demo brand (see ExamplePicker).
  const [guestBlank] = useState(() => {
    if (!isDemo || getGuestWorkspaceId()) return false;
    try { return !sessionStorage.getItem('produlog-demo-brand'); } catch { return true; }
  });
  const guestStartRef = useRef(false);
  useEffect(() => {
    if (guestStartRef.current || !isDemo || rowParam || draftParam) return;
    guestStartRef.current = true;
    if (urlParam) {
      setUrl(urlParam);
      fetchProductPage(urlParam).then((ok) => {
        // The address is used once: a reload must never read the shop again over the guest's work.
        navigate(`${base}/custom?via=link`, { replace: true });
        if (ok) return;
        if (recipeRef.current.photo) { setStatus(s.urlStartFailed); return; }
        noteAfterPhotoRef.current = s.urlStartFailed; // the photo's own loading line would clear it
        loadExample();
      });
      return;
    }
    // A brand with products (a picked demo brand, an imported shop) starts from its own products, as
    // before. Only a guest with neither gets the example (the blank sandbox's table is a hidden sample).
    let hasBrand = !!getGuestWorkspaceId();
    try { hasBrand = hasBrand || !!sessionStorage.getItem('produlog-demo-brand'); } catch { /* blocked */ }
    if (exampleParam === 'apron') {
      // Used once, like ?url: a reload keeps the guest's work instead of loading the apron again.
      navigate(`${base}/custom?via=${encodeURIComponent(viaParam)}`, { replace: true });
      // A design the guest already has open is theirs; the apron never replaces it.
      if (!recipeRef.current.photo) loadExample('apron');
      return;
    }
    if (!recipeRef.current.photo && !hasBrand) loadExample();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const removeZone = (id) => { patch((r) => { r.zones = r.zones.filter((z) => z.id !== id); r.layers = r.layers.filter((l) => l.zone !== id); return r; }); setSelected(null); };
  // Kort custom-layer-delete-and-redraw (Calle 2026-11-12): one click from the layer's row,
  // with Ångra instead of a question.
  const removeZoneUndoable = (id) => {
    if (id === PRODUCT_ZONE.id) return;
    removeZone(id);
    if (openArea === id) setOpenArea(null);
    showToast({ text: s.layerRemoved, label: s.undoWord, run: () => stepHistory(-1) });
    trackActivation(FUNNEL.CUSTOM_FILL_ADDED, { kind: 'remove-area' });
  };
  removeZoneRef.current = removeZoneUndoable;
  /** "Rita om": an empty outline with the same name, edge and fills; Rita konturen in hand. */
  const redrawZone = (id) => {
    patch((r) => {
      const z = r.zones.find((q) => q.id === id); if (!z) return r;
      Object.assign(z, { kind: 'poly', combine: true, pts: [], strokes: [], seeds: [], subtract: [] });
      ['round', 'grow', 'curve', 'base', 'aiPts', 'aiSeeds', 'aiFrom'].forEach((k) => delete z[k]);
      return r;
    });
    setShapeOnly(null); setNode(null);
    setSelected({ type: 'zone', id });
    setStatus(s.redrawHint);
  };
  /** Kort custom-panel-areas-with-fills: +1 = one step towards the top (drawn later) within its area. */
  const moveInArea = (id, d) => patch((r) => {
    const i = r.layers.findIndex((l) => l.id === id); if (i < 0) return r;
    let j = i + d;
    while (j >= 0 && j < r.layers.length && r.layers[j].zone !== r.layers[i].zone) j += d;
    if (j < 0 || j >= r.layers.length) return r;
    [r.layers[i], r.layers[j]] = [r.layers[j], r.layers[i]];
    return r;
  });

  // Kort plg-try-link: bara DEN HÄR produktens design följer med, aldrig andra
  // klubbars recept från samma konto. Mottagaren landar i studion med den öppen.
  const [, setTryLink] = useState({ state: 'idle', url: '', viewUrl: '', copied: false });
  const copyTryLink = async (url) => {
    try { await navigator.clipboard.writeText(url); setTryLink((t) => ({ ...t, copied: true })); } catch { setTryLink((t) => ({ ...t, copied: false })); }
  };
  // ── Kort custom-send-is-a-presentation-page: Skicka = a sales page for the customer ──
  // The dialog IS the preview: the same PresentationView the customer gets. One link per design;
  // a change re-publishes the SAME link, so a sent link never shows an old version.
  const [send, setSend] = useState(null); // { pick: 'draft'|polishId, draftSrc, message, state, id, url, opens, copied }
  const SEND_LINKS = 'pl-custom-send-links';
  const sendLinkOf = (designId) => { try { return JSON.parse(localStorage.getItem(SEND_LINKS) || '{}')[designId] || null; } catch { return null; } };
  const rememberSendLink = (designId, id) => { try { const m = JSON.parse(localStorage.getItem(SEND_LINKS) || '{}'); m[designId] = id; localStorage.setItem(SEND_LINKS, JSON.stringify(m)); } catch { /* per browser only */ } };
  const openSend = async () => {
    trackActivation(FUNNEL.CUSTOM_SEND_OPEN, { how: 'dialog' });
    const linkId = draft.id ? sendLinkOf(draft.id) : null;
    setSend({ pick: aiVisible && polish ? polish.id : 'draft', draftSrc: '', state: linkId ? 'sent' : 'idle', id: linkId, url: linkId ? `${window.location.origin}/share/${linkId}` : '', opens: null, copied: false });
    // Utkast = the design as drawn, without the AI picture on top.
    const cache = cacheRef.current;
    if (cache) {
      const out = await renderDesign(cache, recipe, logoCanvases.current, surfaceRef.current);
      // canvasOf may be an OffscreenCanvas (no toDataURL): draw it onto a plain canvas.
      const c = document.createElement('canvas'); c.width = out.width; c.height = out.height;
      const cx = c.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(canvasOf(out), 0, 0);
      setSend((x) => (x ? { ...x, draftSrc: c.toDataURL('image/jpeg', 0.9) } : x));
    }
    // Kort custom-share-page-sells: replies go to the profile's address, else the account's.
    supabase.auth.getSession().then(({ data }) => { const em = data?.session?.user?.email || ''; if (em) setSend((x) => (x ? { ...x, account: em } : x)); }).catch(() => {});
    if (linkId) getShareStats(linkId).then((st) => setSend((x) => (x ? { ...x, opens: Number(st?.opens || 0) } : x))).catch(() => {});
  };
  // Esc closes the share dialog wherever the focus is (it only worked once you had typed in it);
  // the signup box above it closes first.
  const sendOpen = !!send;
  useEffect(() => {
    if (!sendOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !useGuestModal.getState().open) setSend(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sendOpen]);
  const sendPicture = () => {
    if (!send) return '';
    if (send.pick === 'draft') return send.draftSrc;
    const p = polishes.find((q) => q.id === send.pick);
    return p?.src || p?.thumb || '';
  };
  // Kort custom-share-page-sells: who the page is to (free, from the customer), its title (the
  // product without its colour words × the customer) and where a reply goes.
  const sendTo = recipe.sendTo ?? customerName;
  const sendTitle = recipe.sendTitle ?? customTitle(recipe.origin?.name || '', customerName);
  const profileEmail = useProfileStore((st) => st.email);
  const profileContacts = useProfileStore((st) => st.contacts);
  // Kort profile-drawer-everywhere-and-polished: the brand's sales contact answers first.
  const replyTo = replyAddress({ contacts: profileContacts, email: profileEmail }) || send?.account || '';
  const titleRef = useRef(null);
  const [editReply, setEditReply] = useState(false);
  const sendUrlNow = send?.url || '';
  const mailOpen = () => { if (!sendUrlNow) return; window.location.href = mailtoHref({ title: sendTitle, message: recipe.sendMessage, url: sendUrlNow }); trackActivation(FUNNEL.CUSTOM_SEND_OPEN, { how: 'mail' }); };
  // Kort share-page-presentations: the design's own colours as named swatches (Muuto), nothing to type.
  // Kort share-page-swatches-you-choose: a part still called "Area 1" never reaches the customer; the
  // send dialog lists them all so it can be named there, and a cross keeps one off the page.
  const sendChoices = swatchChoices(recipe.layers, {
    zoneOf: (id) => zoneById(recipe, id), productId: PRODUCT_ZONE.id, productName: s.productArea,
    finishName: (f) => s.finishes[f], words: [STRINGS.sv.zone, STRINGS.en.zone], hidden: recipe.sendHide,
  });
  const sendSwatches = pageSwatches(sendChoices);
  const [renamingSwatch, setRenamingSwatch] = useState(null);
  const toggleSwatch = (zone) => setRecipe((r) => {
    const off = new Set(r.sendHide || []);
    if (off.has(zone)) off.delete(zone); else off.add(zone);
    return { ...r, sendHide: off.size ? [...off] : undefined };
  });
  const sendDetails = parseDetails(recipe.sendDetails);
  const sendPresentation = (src, detail = send?.detailSrc || '') => {
    const prof = useProfileStore.getState();
    const logo = typeof prof.brandLogo === 'string' && prof.brandLogo.length < 400000 ? prof.brandLogo : '';
    return {
      v: 2, lang, at: Date.now(),
      images: [{ src }, ...(detail ? [{ src: detail, role: 'detail' }] : [])],
      swatches: sendSwatches,
      details: sendDetails,
      product: recipe.origin?.name || '',
      title: sendTitle.trim().slice(0, 120),
      customer: customerName.trim(),
      to: sendTo.trim(),
      message: (recipe.sendMessage || '').trim().slice(0, 400),
      from: { brand: (prof.brandName || prof.companyName || '').trim(), logo, email: replyTo, web: (prof.websiteUrl || '').trim() },
      look: pageLook(useCatalogPageStore.getState().documentStyles || {}, prof),
    };
  };
  // What the page says, without the picture's bytes: a changed field turns "Kopiera länk" into "Uppdatera".
  const sendSig = send ? JSON.stringify([send.pick, sendTitle, sendTo, recipe.sendMessage || '', replyTo, customerName.trim(), recipe.sendDetails || '', sendSwatches]) : '';
  // Kort share-page-presentations: the customer's mark up close, cut from the chosen picture (the Reztokia
  // detail square). Skipped when the cut would be under 360 px of real pixels: a blurry close-up sells less.
  const markCrop = (src) => new Promise((resolve) => {
    const mark = recipe.layers.find((l) => l.kind === 'logo' && !l.hidden && l.width);
    const base = cacheRef.current?.base;
    if (!src || !mark || !base) { resolve(''); return; }
    const im = new Image();
    im.onload = () => {
      const k = im.naturalWidth / base.width;
      const side = Math.max(mark.width * 2.6, Math.min(base.width, base.height) * 0.22) * k;
      if (side < 360) { resolve(''); return; }
      const x = Math.max(0, Math.min(im.naturalWidth - side, mark.x * k - side / 2));
      const y = Math.max(0, Math.min(im.naturalHeight - side, mark.y * k - side / 2));
      const out = Math.min(900, Math.round(side));
      const c = document.createElement('canvas'); c.width = out; c.height = out;
      const cx = c.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, out, out); cx.drawImage(im, x, y, side, side, 0, 0, out, out);
      resolve(c.toDataURL('image/jpeg', 0.88));
    };
    im.onerror = () => resolve('');
    im.src = src;
  });
  const sendPicSrc = send ? sendPicture() : '';
  useEffect(() => {
    if (!send) return undefined;
    let live = true;
    markCrop(sendPicSrc).then((d) => { if (live) setSend((x) => (x && x.detailSrc !== d ? { ...x, detailSrc: d } : x)); });
    return () => { live = false; };
  }, [sendPicSrc]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The chosen picture at most 2000 px on its longest side, as a JPEG (it rides in the row). */
  const shrink = (src) => new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    im.onerror = () => resolve('');
    im.src = src;
  });
  const publishSend = async () => {
    if (isDemo) { useGuestModal.getState().show({ reason: 'createShare' }); return; }
    const src = sendPicture(); if (!src) return;
    setSend((x) => ({ ...x, state: 'busy' }));
    try {
      const small = await shrink(src);
      // Nothing changed since the last publish: just copy the link again.
      if (send.id && send.url && send.sig === sendSig) {
        try { await navigator.clipboard.writeText(send.url); } catch { /* the open icon still works */ }
        setSend((x) => ({ ...x, state: 'sent', copied: true }));
        setTimeout(() => setSend((x) => (x ? { ...x, copied: false } : x)), 2000);
        return;
      }
      const detail = await markCrop(src);
      const { id, url } = await publishPresentation(sendPresentation(small, detail), { id: send.id || undefined });
      if (draft.id) rememberSendLink(draft.id, id);
      let copied = false;
      try { await navigator.clipboard.writeText(url); copied = true; } catch { /* the link stays visible */ }
      setSend((x) => ({ ...x, state: 'sent', id, url, copied, sig: sendSig }));
      if (copied) setTimeout(() => setSend((x) => (x ? { ...x, copied: false } : x)), 2000);
      trackActivation(FUNNEL.CUSTOM_PRESENTATION_PUBLISHED, { picture: send.pick === 'draft' ? 'draft' : 'ai', message: !!(recipe.sendMessage || '').trim(), update: !!send.id });
    } catch { setSend((x) => ({ ...x, state: 'failed' })); }
  };

  const makeTryLink = async () => {
    const rowId = recipe.origin?.rowId;
    if (!rowId) { setTryLink({ state: 'needsRow', url: '', copied: false }); setStatus(s.tryLinkNeedsRow); return; }
    setTryLink({ state: 'busy', url: '', copied: false });
    try {
      const { photo, ...design } = recipe; // eslint-disable-line no-unused-vars
      useCustomStore.getState().rememberForOrigin(rowId, recipe);
      const { url, viewUrl } = await publishTryLink({
        next: `/custom?row=${encodeURIComponent(rowId)}&via=try`,
        title: recipe.origin?.name || undefined,
        recipes: { [rowId]: { recipe: design } },
        // Kort share-edit-door-to-try: klubben/kunden står som "Prepared for" i läsrummet.
        recipientName: customerName.trim() || undefined,
      });
      setTryLink({ state: 'done', url, viewUrl, copied: false });
      trackActivation(FUNNEL.CUSTOM_TRY_LINK, { layers: recipe.layers.length });
      copyTryLink(url);
      setStatus(s.tryLinkDone);
    } catch { setTryLink({ state: 'failed', url: '', copied: false }); setStatus(s.tryLinkFailed); }
  };

  // Kort custom-save-points-to-catalog: the receipt's door opens the Custom line, the catalog of
  // every row whose Custom column has a value. Signed in: its own catalog on the brand, made the
  // first time and opened after that (a full load, like the catalog switcher). The demo has one
  // catalog, so there the same filter goes on it, and the Products panel shows it with an ×.
  const openCustomLine = async () => {
    const headerId = customHeaderId(useTableStore.getState().headers);
    trackActivation(FUNNEL.CUSTOM_LINE_OPENED, { demo: !!isDemo, filtered: !!headerId });
    const path = `${base}/catalog`;
    if (isDemo || !headerId) {
      if (headerId) {
        const cur = useCatalogPageStore.getState().documentStyles?.productFilter || {};
        const present = [...new Set([...(cur.present || []), headerId])];
        useCatalogPageStore.getState().setDocumentStyle({ productFilter: { categories: {}, collections: null, excluded: [], ...cur, present } });
      }
      navigate(path);
      return;
    }
    const cats = useCatalogsStore.getState();
    const line = findCustomLine(cats.catalogs);
    if (!line) { await cats.createCatalog(s.customLineName, { kind: CUSTOM_LINE_KIND, document: customLineDocument(headerId), path }); return; }
    if (line.id === cats.activeId) { navigate(path); return; }
    await cats.openCatalog(line.id, path);
  };

  const customerInputRef = useRef(null);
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
      const stores = { table: useTableStore, images: useImageStore, prefs: useUiPrefsStore, custom: useCustomStore };
      // Kort custom-many-designs-per-product: a design already in the catalogue is updated there.
      const res = (editingEdition && updateCustomEdition(stores, { rowId: draft.editionRowId, customerName: name, imageDataUrl, recipe }))
        || applyCustomEdition(stores, {
          originRowId: recipe.origin?.rowId || null, customerName: name, imageDataUrl, recipe,
          source: !recipe.origin?.rowId && recipe.origin?.name ? { name: recipe.origin.name, sku: recipe.origin.sku } : null,
        });
      const meta = draftRef.current;
      if (meta.id && (meta.originRowId || meta.editionRowId)) {
        const next = { ...meta, editionRowId: res.rowId };
        draftRef.current = next; setDraft(next);
        useCustomStore.getState().saveDraft(meta.id, { originRowId: meta.originRowId, customerName: name, recipe, editionRowId: res.rowId });
        loadedRef.current = { recipe, name: customerName };
      }
      setSaved(res);
      trackActivation(FUNNEL.CUSTOM_EDITION_SAVED, { fromRow: !!recipe.origin?.rowId, layers: recipe.layers.length, picked: aiVisible ? `ai-${polish.n}` : 'mine', proposals: polishes.length });
      setStatus('');
      return res;
    } catch { setStatus(s.saveFailed); return null; }
  };

  // Kort custom-last-step-two-outcomes (Calle 2026-11-18): the last step is ONE button. It saves
  // the design as a custom product and opens the customer's proposal: a catalog whose first page is
  // the Proposal page (filled in, with example text to write over), filtered to Custom = this
  // customer, with every catalog control and Export (link or PDF). Signed in: one catalog per
  // customer, made the first time and opened after that. The demo has one catalog, so the page goes
  // first in it and the filter on it.
  const createProposal = async () => {
    const name = customerName.trim();
    const res = await saveAsProduct();
    if (!res || !name) return;
    // The page shows the customer's mark from the saved customer: save it now, not after the
    // field's 800 ms pause (a click straight after typing the name left the mark out).
    const entry = customerFromDesign(name, recipeRef.current);
    if (entry && !removedCustRef.current.has(custKey(entry))) useCustomStore.getState().saveCustomer(entry);
    const headerId = customHeaderId(useTableStore.getState().headers);
    trackActivation(FUNNEL.CUSTOM_LINE_OPENED, { demo: !!isDemo, filtered: !!headerId, proposal: true });
    const path = `${base}/catalog`;
    if (isDemo || !headerId) {
      const cat = useCatalogPageStore.getState();
      cat.loadCatalogState(withProposalPage({ specialPages: cat.specialPages, pageOrder: cat.pageOrder }, name));
      const styles = proposalStyles(cat.documentStyles || {}, headerId, name);
      if (styles.productFilter) cat.setDocumentStyle(styles);
      navigate(path);
      return;
    }
    const cats = useCatalogsStore.getState();
    const found = findProposal(cats.catalogs, name);
    if (!found) {
      await cats.createCatalog(`${s.proposalName} · ${name}`, { kind: PROPOSAL_KIND, customer: name, document: proposalDocument(headerId, name), path });
      return;
    }
    if (found.id === cats.activeId) { navigate(path); return; }
    await cats.openCatalog(found.id, path);
  };

  /** Kort custom-export-quick: what is on screen (the AI version when it is shown), as a file, on the clipboard, or shared. */
  const shownBlob = (type, q) => new Promise((res) => { const c = viewRef.current; if (!c) { res(null); return; } c.toBlob(res, type, q); });
  const fileName = (ext) => `${(customerName.trim() || recipe.origin?.name || 'custom-design').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') || 'custom-design'}.${ext}`;
  const downloadJpg = async () => {
    const c = viewRef.current; if (!c) return;
    // JPEG has no transparency: the picture on white.
    const flat = document.createElement('canvas'); flat.width = c.width; flat.height = c.height;
    const fx = flat.getContext('2d'); fx.fillStyle = '#ffffff'; fx.fillRect(0, 0, flat.width, flat.height); fx.drawImage(c, 0, 0);
    flat.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName('jpg'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/jpeg', 0.92);
    trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'jpg' });
  };
  /**
   * Kort custom-show-and-send-is-the-main-act (Calle 2026-11-12: Fabian sketches at a fair, turns
   * the screen to the contact, and mails it after the talk). The picture as shown, full screen,
   * nothing else: the customer's name under it. Esc or a click closes.
   */
  const polishStripRef = useRef(null);
  const [polishStripOver, setPolishStripOver] = useState(false);
  useEffect(() => {
    const el = polishStripRef.current; if (!el) { setPolishStripOver(false); return undefined; }
    const check = () => setPolishStripOver(el.scrollWidth > el.clientWidth + 2);
    check();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null; ro?.observe(el);
    return () => ro?.disconnect();
  }, [polishes.length, polishBusy, realBusy, openSecs]); // the strip is only in the DOM with pictures and no run going
  const [present, setPresent] = useState(null); // { src, ratio } while open
  // A tablet has no Esc key: say what a tap does instead.
  const touchFirst = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const presentRef = useRef(null);
  const openPresent = () => {
    const c = viewRef.current; if (!c) return;
    const flat = document.createElement('canvas'); flat.width = c.width; flat.height = c.height;
    const fx = flat.getContext('2d'); fx.fillStyle = '#ffffff'; fx.fillRect(0, 0, flat.width, flat.height); fx.drawImage(c, 0, 0);
    // Kort custom-present-steps-through-pictures (Calle 2026-11-12, mässan): the picture shown
    // first, then the other AI pictures in the strip; ← → or a swipe steps between them.
    const ratio = c.width / c.height;
    const shownId = aiVisible && polish ? polish.id : null;
    const others = polishes.filter((q) => q.id !== shownId && (q.src || q.thumb)).map((q) => ({ src: q.src || q.thumb, ratio }));
    setPresent({ list: [{ src: flat.toDataURL('image/jpeg', 0.92), ratio }, ...others], i: 0 });
    setSelected(null); setInHand(null);
    trackActivation(FUNNEL.CUSTOM_PRESENT_OPEN, { ai: !!polish && showAi });
    setTimeout(() => { try { presentRef.current?.requestFullscreen?.().catch(() => {}); } catch { /* not allowed: the overlay is enough */ } }, 0);
  };
  const stepPresent = (d) => setPresent((pr) => (pr && pr.list.length > 1 ? { ...pr, i: (pr.i + d + pr.list.length) % pr.list.length } : pr));
  const swipeRef = useRef(null);
  const closePresent = () => {
    setPresent(null);
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch { /* fine */ }
  };
  useEffect(() => {
    if (!present) return undefined;
    const key = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); closePresent(); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); stepPresent(e.key === 'ArrowRight' ? 1 : -1); }
    };
    const left = () => { if (!document.fullscreenElement) setPresent(null); };
    window.addEventListener('keydown', key, true);
    document.addEventListener('fullscreenchange', left);
    return () => { window.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', left); };
  }, [present]);
  const copyImage = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': shownBlob('image/png') })]);
      setStatus(s.copiedImage);
      trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'copy' });
    } catch { setStatus(s.copyImageFailed); }
  };
  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare;
  // Fable-dom 2026-11-12 (Calle: "välja själv att bifoga sin putsade bild till eget email eller
  // WhatsApp … standard Send via"): the picture chosen in the dialog, as a file, three ways.
  const pickedBlob = (type = 'image/jpeg') => new Promise((resolve) => {
    const src = sendPicture(); if (!src) { resolve(null); return; }
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
      c.toBlob((b) => resolve(b), type, 0.92);
    };
    im.onerror = () => resolve(null);
    im.src = src;
  });
  const sharePicked = async () => {
    try {
      // Once the page exists, the share sheet carries the link (the customer sees the page);
      // before, the picture itself.
      if (send?.url && navigator.share) { await navigator.share({ url: send.url, title: fileName('jpg').replace(/\.jpg$/, '') }); trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'share-link' }); return; }
      const b = await pickedBlob(); if (!b) return;
      const file = new File([b], fileName('jpg'), { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'share' }); }
    } catch { /* the user closed the share sheet */ }
  };
  const copyPicked = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pickedBlob('image/png') })]);
      setSend((x) => ({ ...x, note: s.copiedImage }));
      trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'copy' });
    } catch { setSend((x) => ({ ...x, note: s.copyImageFailed })); }
  };
  const jpgPicked = async () => {
    const b = await pickedBlob(); if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName('jpg'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'jpg' });
  };

  const shareImage = async () => {
    const b = await shownBlob('image/png'); if (!b) return;
    const file = new File([b], fileName('png'), { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: fileName('png') }); trackActivation(FUNNEL.CUSTOM_EXPORT, { how: 'share' }); }
      else await copyImage();
    } catch { /* the person closed the share sheet */ }
  };
  const download = () => {
    const c = viewRef.current; if (!c) return;
    c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName('png'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
  };
  const saveRecipe = () => {
    const b = new Blob([JSON.stringify(recipe)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'custom-design.json'; a.click();
  };
  const openRecipe = async (file) => {
    try { const r = JSON.parse(await file.text()); if (r.zones && r.layers) { logoCanvases.current = {}; patch(() => r); setSelected(null); } } catch { setStatus(s.badRecipe); }
  };

  const palette = useMemo(() => [...new Set(Object.values(recipe.logos || {}).flatMap((l) => l.palette || []))], [recipe.logos]);
  const logoIds = Object.keys(recipe.logos || {});
  const layersOfArea = (id) => layersInDrawOrder(recipe).filter((l) => l.zone === id);
  /** A layer (area) is hidden when everything on it is; the eye hides or shows all of it in one step. */
  const areaHidden = (fills) => fills.length > 0 && fills.every((l) => l.hidden);
  const toggleAreaHidden = (id) => patch((r) => {
    const on = r.layers.filter((l) => l.zone === id);
    const hide = on.some((l) => !l.hidden);
    on.forEach((l) => { l.hidden = hide; });
    return r;
  });
  const isDrawn = (z) => z.kind === 'product' || Object.values(zoneParts(z)).some(Boolean);
  /** Open an area: a drawn one shows what is on it, a new one opens its shape. */
  const toggleArea = (id) => {
    if (activeArea === id) { setOpenArea(null); setSelected(null); return; }
    const z = zoneById(recipe, id);
    setOpenArea(id);
    setSelected(z && !isDrawn(z) ? { type: 'zone', id } : null);
  };
  /**
   * Kort custom-canvas-toolbar: the palette by the picture says what the hand does.
   * A shape tool works on the area in hand (or the open one); with none, it makes a
   * new area, and an area the hand left without drawing anything goes away again.
   */
  const toolZoneRef = useRef(null);
  const pickTool = (kind) => {
    setShapeOnly(null);
    setStatus('');
    if (kind === 'select') { if (selZone) setOpenArea(selZone.id); setSelected(null); return; }
    // Kort custom-whole-product-correctable: the whole product is corrected with the brush
    // only; another tool in hand starts a new area, as with nothing selected.
    if (selZone?.kind === 'product' && kind === 'brush') return;
    const open = openArea && openArea !== PRODUCT_ZONE.id ? recipe.zones.find((z) => z.id === openArea) : null;
    const target = (selZone?.kind === 'product' ? null : selZone) || open;
    if (target) {
      setZone(target.id, chooseTool(target, kind));
      if (!selZone) setSelected({ type: 'zone', id: target.id });
      return;
    }
    // Kort custom-drawn-shape-stays-drawn (UX-rond 2026-11-12): what a hand draws is exact; only
    // an area the AI found is "the whole part, up to the seam".
    const z = { id: newId('zone'), name: `${s.zone} ${recipe.zones.length + 1}`, kind, combine: true, strokes: [], pts: [], seeds: [], tolerance: 22, feather: 1, edge: 'print' };
    toolZoneRef.current = z.id;
    patch((r) => { r.zones.push(z); return r; });
    setSelected({ type: 'zone', id: z.id });
    setOpenSecs((o) => ({ ...o, zones: true }));
  };
  pickToolRef.current = pickTool;
  useEffect(() => {
    const id = toolZoneRef.current;
    if (!id || selZone?.id === id) return;
    toolZoneRef.current = null;
    const z = recipeRef.current.zones.find((q) => q.id === id);
    if (z && !isDrawn(z) && !recipeRef.current.layers.some((l) => l.zone === id)) {
      patch((r) => { r.zones = r.zones.filter((q) => q.id !== id); return r; });
    }
  }, [selZone?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Kort custom-fit-to-neighbours, "Passa mot grannarna": narrow gaps to the next area
   * or seam are filled, a thin spill onto a neighbour goes back. One undo step.
   */
  const fitZone = (zoneId) => {
    const cache = cacheRef.current; const z = recipe.zones.find((q) => q.id === zoneId);
    if (!cache || !z) return;
    const { width: W, height: H } = cache.base;
    const others = recipe.zones.filter((q) => q.id !== zoneId && isDrawn(q)).map((q) => cache.zone(q).mask);
    const r = Math.max(4, Math.round(Math.max(W, H) * 0.008));
    const fitted = fitToNeighbours(cache.zone(z).mask, others, cache.zone(productZoneOf(recipeRef.current)).mask, cache.L, W, H, r);
    const raw = maskToPolygon(fitted, W, H, [], { maxPts: 90 });
    if (raw.length < 3) return;
    // The fitted edge follows the leather's grain pixel by pixel: one gentle smoothing pass, corners kept.
    const poly = fewNodes(smoothContour(raw, { corner: 60, passes: 1 }), W, H, 40);
    patch((rr) => { const q = rr.zones.find((t) => t.id === zoneId); delete q.round; delete q.grow; Object.assign(q, { kind: 'poly', combine: true, curve: true, pts: poly, strokes: [], seeds: [], subtract: [], edge: q.edge || 'seam' }); delete q.base; return rr; });
    setSelected({ type: 'zone', id: zoneId });
    setStatus(s.fitDone);
  };
  const fillLabel = (l) => {
    const what = l.kind === 'logo' ? recipe.logos?.[l.logo]?.name
      : l.kind === 'pattern' ? (l.tile === 'logo' ? s.tileLogo : s.tiles[l.tile]) : null;
    return what ? `${s.kind[l.kind]} · ${what}` : s.kind[l.kind];
  };
  const fillSummary = (fills) => {
    const shown = fills.filter((l) => !l.hidden);
    if (!shown.length) return null;
    const words = [...new Set(shown.filter((l) => l.kind !== 'color').map((l) => s.fillWords[l.kind]))];
    return (
      <>
        <span>·</span>
        {shown.filter((l) => l.kind === 'color').map((l) => <span key={l.id} className="inline-block w-2.5 h-2.5 rounded-full border border-[var(--line)]" style={{ background: l.color }} />)}
        {words.length > 0 && <span className="truncate">{words.join(' + ')}</span>}
      </>
    );
  };
  const shapeSummary = (z) => {
    if (z.kind === 'product') {
      const n = (z.strokes || []).length;
      return [z.aiPts?.length ? s.productShapeAi : s.productShapeAuto, n ? `${n} ${s.strokes}` : null].filter(Boolean).join(' · ');
    }
    // What the area is made of, all tools together ("kontur · 3 klick · 2 drag").
    const p = zoneParts(z);
    const pt = (n) => `${n} ${n === 1 ? s.point : s.points}`;
    const how = [p.base && s.wholeProductBase, p.pts && `${s.outline}, ${pt(p.pts)}`, p.seeds && `${s.wandShort}, ${pt(p.seeds)}`, p.strokes && `${p.strokes} ${s.strokes}`].filter(Boolean);
    return [...(how.length ? how : [s.notDrawn]), s.edges[z.edge || 'soft']].join(' · ');
  };
  const canvasHint = hover === 'node' ? s.nodeHover : hover === 'edge' ? s.edgeHover
    : toolHeld ? (selZone.kind === 'product' ? s.productPaintHint : brushOn ? s.paintHint : selZone.kind === 'poly' ? s.polyHint : s.hintZone)
      : (hover === 'turning' || hover?.startsWith('h:')) ? s.hintHandle : hover === 'logo' ? s.hintDrag : hover === 'fill' ? s.hintPick : selLayer?.kind === 'logo' ? s.hintDrag : s.hintIdle;
  const stageCursor = (aiBusy || polishBusy) ? 'progress'
    : spaceHeld ? (panRef.current ? 'grabbing' : 'grab')
    : inHand ? 'copy'
    : brushOn ? 'none'
      : hover === 'node' ? 'pointer' : hover === 'edge' ? 'copy'
        : hover === 'turning' ? 'grabbing' : hover?.startsWith('h:') ? cursorFor(hover.slice(2), selLayer?.rotation || 0)
          : selZone ? 'crosshair' : (hover === 'logo' || dragRef.current) ? 'move' : hover === 'fill' ? 'pointer' : 'default';
  const zoomPct = (() => {
    // offsetWidth is the layout size, untouched by our zoom transform, so the
    // number follows `view` in the same render (a rect would lag one step).
    const c = viewRef.current; if (!c || !c.width || !c.offsetWidth) return 100;
    return Math.round((100 * c.offsetWidth * view.z) / c.width);
  })();

  /** Kort custom-selected-object-bar: is there something drawn the bar can act on? */
  const barAt = (() => {
    const cache = cacheRef.current; const c = viewRef.current; const st = stageRef.current;
    if (!cache || !c || !st || !c.offsetWidth || c.width !== cache.base.width || parts) return null;
    let box = null;
    if (selLayer?.kind === 'logo') { const b = logoBox(selLayer); if (b) box = { x: b.cx - b.w / 2, y: b.cy - b.h / 2, w: b.w }; }
    else if (selLayer || selZone) { const z = selZone || zoneById(recipe, selLayer.zone); const b = z && cache.zone(z).bounds; if (b) box = { x: b.x, y: b.y, w: b.w }; }
    if (!box) return null;
    return true;
  })();
  // Kort custom-area-shape-sliders: "Större" stops at the neighbours the recipe has NOW.
  if (cacheRef.current) cacheRef.current.context = { zones: recipe.zones || [], product: productZoneOf(recipe) };
  const barSwatches = [...new Set([...palette, '#ffffff', '#1d1d1f'])].slice(0, 6);
  /* Kort custom-inspector-inline: what the hand holds opens right under its row in the tree
     (Calle 2026-11-09: settings under the NEXT layer were confusing), as in Figma and Keynote. */
  const kitG = kitGroupsOf(recipe);
  const kitColours = [...kitG.logo, ...kitG.site];
  const kitTarget = () => selZone?.id || selLayer?.zone || (activeArea && zoneById(recipe, activeArea) ? activeArea : PRODUCT_ZONE.id);
  const paintWith = (c) => {
    if (selLayer?.kind === 'color') setLayer(selLayer.id, { color: c });
    else if (selLayer?.kind === 'logo') setLayer(selLayer.id, { tint: c, tintMode: selLayer.tintMode === 'keepInk' ? 'keepInk' : 'one' });
    else if (selLayer?.kind === 'pattern') setLayer(selLayer.id, { colorA: c });
    else if (selZone) addLayer('color', selZone.id, { color: c });
    else { setInHand((h) => (h?.kind === 'color' && h.color === c ? null : { kind: 'color', color: c })); return; }
    trackActivation(FUNNEL.CUSTOM_KIT_CHOICE, { host: kit?.host || null, part: 'colour', index: kitColours.indexOf(c) });
  };
  const setKitColours = (list) => patch((r) => { r.kit = { ...(r.kit || {}), colours: list }; return r; });
  const setSiteColours = (list) => patch((r) => { r.kit = { ...(r.kit || {}), siteEdited: list }; return r; });
  const addKitPattern = (tile) => {
    const colorB = tile === 'logo' ? '' : (kitColours[1] || '#ffffff');
    if (!selZone && !selLayer) { setInHand((h) => (h?.kind === 'pattern' && h.tile === tile ? null : { kind: 'pattern', tile, color: kitColours[0], colorB })); return; }
    addLayer('pattern', kitTarget(), { tile, color: kitColours[0], colorB });
    trackActivation(FUNNEL.CUSTOM_KIT_CHOICE, { host: kit?.host || null, part: 'pattern', from: tile });
  };
  const firstLogoUrl = recipe.logos?.[Object.keys(recipe.logos || {})[0]]?.dataUrl || null;
  const patternThumb = (tile) => {
    const a = kitColours[0] || '#1f3a5f'; const b = kitColours[1] || '#ffffff';
    if (tile === 'logo') return { backgroundColor: '#f2f2f2', backgroundImage: `url("${firstLogoUrl}")`, backgroundSize: '14px 14px', backgroundRepeat: 'repeat' };
    if (tile === 'stripes') return { background: `repeating-linear-gradient(45deg, ${a} 0 5px, ${b} 5px 10px)` };
    return { background: `conic-gradient(${a} 25%, ${b} 0 50%, ${a} 0 75%, ${b} 0) 0 0 / 12px 12px` };
  };

  const layerEditor = selLayer && (
                        <div className="mt-1 p-2 rounded bg-[var(--bg-3)]" data-custom-layer-editor>
                          <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5">
                            <span className="w-24 shrink-0">{s.zone}</span>
                            <select value={selLayer.zone} onChange={(e) => setLayer(selLayer.id, { zone: e.target.value })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                              <option value={PRODUCT_ZONE.id}>{s.productArea}</option>
                              {recipe.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                            </select>
                          </label>

                          {selLayer.kind === 'color' && (
                            <>
                              <ColorPick label={s.color} value={selLayer.color} onChange={(v) => setLayer(selLayer.id, { color: v })} palette={palette} />
                              <Slider label={s.shine} value={selLayer.gloss ?? FINISH_GLOSS[zoneById(recipe, selLayer.zone)?.finish] ?? defaultGloss(recipe)} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { gloss: v })} format={pct} />
                              <Slider label={s.opacity} value={selLayer.opacity ?? 1} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { opacity: v })} format={pct} />
                              <Slider label={s.texture} title={s.textureTip} value={selLayer.contrast ?? 1} min={0} max={3} step={0.05} onChange={(v) => setLayer(selLayer.id, { contrast: v })} />
                            </>
                          )}

                          {selLayer.kind === 'logo' && (
                            <>
                              {/* Kort custom-pasted-logo-own-layer: the logo's colour is what people
                                  came for (Calle 2026-11-09); size and angle have handles on the picture. */}
                              <RecolourRow layer={selLayer} setLayer={setLayer} palette={palette} s={s} />
                              {logoIds.length > 1 && (
                                <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><span className="w-24 shrink-0">{s.logo}</span>
                                  <select value={selLayer.logo} onChange={(e) => setLayer(selLayer.id, { logo: e.target.value })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                                    {logoIds.map((id) => <option key={id} value={id}>{recipe.logos[id].name}</option>)}
                                  </select>
                                </label>
                              )}
                              <Slider label={s.size} value={selLayer.width} min={10} max={1600} onChange={(v) => setLayer(selLayer.id, { width: v })} suffix=" px" />
                              <Slider label={s.rotation} value={selLayer.rotation || 0} min={-180} max={180} onChange={(v) => setLayer(selLayer.id, { rotation: v })} suffix="°" />
                              {recipe.surface?.depth
                                ? <Slider label={s.bend} value={selLayer.bend || 0} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { bend: v })} />
                                : <p className="text-[10px] text-[var(--fg-3)] mb-1.5">{s.bendNeedsShape}</p>}
                              <Slider label={s.texture} title={s.textureTip} value={selLayer.contrast ?? 1} min={0} max={3} step={0.05} onChange={(v) => setLayer(selLayer.id, { contrast: v })} />
                              <Slider label={s.opacity} value={selLayer.opacity ?? 1} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { opacity: v })} />
                            </>
                          )}

                          {selLayer.kind === 'pattern' && (
                            <>
                              {/* Kort custom-stripes-are-lines: the motif is picked by pointing at a picture of it,
                                  in the layer's own colours, the customer's patterns first. */}
                              <div className="flex items-start gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><span className="w-24 shrink-0 pt-1">{s.motif}</span>
                                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={s.motif} data-custom-motifs>
                                  {kitColours.length > 0 && ['stripes', 'checks'].map((tile) => (
                                    <button key={`kit-${tile}`} type="button" role="radio" aria-checked={false} title={`${s.kitPatternNames[tile]} · ${s.kitFromLogo}`} aria-label={`${s.kitPatternNames[tile]} · ${s.kitFromLogo}`} data-custom-motif-kit={tile}
                                      onClick={() => setLayer(selLayer.id, { tile, colorA: kitColours[0], colorB: kitColours[1] || '#ffffff', gap: tile === 'stripes' ? (selLayer.gap || Math.round((selLayer.size || 40) / 2)) : 0, whole: false })}
                                      className="w-7 h-7 rounded border border-[var(--line)] hover:border-[var(--fg-2)]" style={patternThumb(tile)} />
                                  ))}
                                  {kitColours.length > 0 && <span className="w-px h-7 bg-[var(--line)]" />}
                                  {[...(logoIds.length ? ['logo'] : []), ...GENERIC_TILES].map((k) => {
                                    const on = selLayer.tile === k;
                                    const look = k === 'logo' ? patternThumb('logo') : { backgroundColor: selLayer.colorB || '#ffffff', backgroundImage: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(genericTileSvg(k, 12, selLayer.colorA || '#1d1d1f', 'none', LINE_TILES.includes(k) ? { thickness: 5, length: k === 'waves' ? 36 : 12, amp: 0.8 } : {}))}")`, backgroundSize: k === 'waves' ? '24px 8px' : '9px 9px' };
                                    return (
                                      <button key={k} type="button" role="radio" aria-checked={on} title={k === 'logo' ? s.tileLogo : s.tiles[k]} aria-label={k === 'logo' ? s.tileLogo : s.tiles[k]} data-custom-motif={k}
                                        onClick={() => setLayer(selLayer.id, { tile: k, gap: k === 'logo' ? (selLayer.gap || 10) : LINE_TILES.includes(k) ? (selLayer.gap || Math.round((selLayer.size || 40) / 2)) : 0, ...(k === 'logo' ? { whole: true } : { whole: false }) })}
                                        className={`w-7 h-7 rounded border ${on ? 'border-[var(--fg)] ring-1 ring-[var(--fg)]' : 'border-[var(--line)] hover:border-[var(--fg-2)]'}`} style={look} />
                                    );
                                  })}
                                </div>
                              </div>
                              {!LINE_TILES.includes(selLayer.tile) && (
                                <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><span className="w-24 shrink-0">{s.layout}</span>
                                  <select value={selLayer.layout} onChange={(e) => setLayer(selLayer.id, { layout: e.target.value })} className="flex-1 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)]">
                                    {LAYOUTS.map((k) => <option key={k} value={k}>{s.layouts[k]}</option>)}
                                  </select>
                                </label>
                              )}
                              <Slider label={LINE_TILES.includes(selLayer.tile) ? s.thickness : s.size} value={selLayer.size} min={LINE_TILES.includes(selLayer.tile) ? 2 : 6} max={400} onChange={(v) => setLayer(selLayer.id, { size: v })} suffix=" px" data="data-custom-pattern-size" />
                              <Slider label={LINE_TILES.includes(selLayer.tile) ? s.lineAir : s.spacing} value={selLayer.gap} min={0} max={300} onChange={(v) => setLayer(selLayer.id, { gap: v })} suffix=" px" />
                              {selLayer.tile === 'waves' && <Slider label={s.waveHeight} value={selLayer.amp ?? 0.5} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { amp: v })} format={(v) => `${Math.round(v * 100)}%`} />}
                              <Slider label={s.rotation} value={selLayer.angle || 0} min={-90} max={90} onChange={(v) => setLayer(selLayer.id, { angle: v })} suffix="°" />
                              {!LINE_TILES.includes(selLayer.tile) && <Slider label={s.alternate} value={selLayer.alternate || 0} min={0} max={180} step={15} onChange={(v) => setLayer(selLayer.id, { alternate: v })} suffix="°" />}
                              {!LINE_TILES.includes(selLayer.tile) && <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-1.5"><input type="checkbox" checked={!!selLayer.whole} onChange={(e) => setLayer(selLayer.id, { whole: e.target.checked })} data-custom-whole />{s.wholeOnly}</label>}
                              {recipe.surface?.depth
                                ? <Slider label={s.bend} value={selLayer.bend || 0} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { bend: v })} />
                                : <p className="text-[10px] text-[var(--fg-3)] mb-1.5">{s.bendNeedsShape}</p>}
                              {selLayer.tile === 'logo'
                                ? <RecolourRow layer={selLayer} setLayer={setLayer} palette={palette} s={s} />
                                : <ColorPick label={s.color} value={selLayer.colorA} onChange={(v) => setLayer(selLayer.id, { colorA: v })} palette={palette} />}
                              {selLayer.tile !== 'logo' && <ColorPick label={s.ground} value={selLayer.colorB || '#ffffff'} onChange={(v) => setLayer(selLayer.id, { colorB: v })} palette={palette} />}
                              <Slider label={s.opacity} value={selLayer.opacity ?? 1} min={0} max={1} step={0.05} onChange={(v) => setLayer(selLayer.id, { opacity: v })} />
                            </>
                          )}
                          <div className="flex text-[11px] mt-1"><button type="button" className="underline text-red-500 ml-auto" onClick={() => removeLayer(selLayer.id)}>{s.remove}</button></div>
                        </div>
  );
  const zoneEditor = selZone && (selZone.kind === 'product' ? (
                  // Kort custom-whole-product-correctable: the ground's outline, corrected by hand.
                  <div className="mt-1 p-2 rounded bg-[var(--bg-3)]" data-custom-product-shape>
                    <p className="text-[11px] text-[var(--fg-2)] leading-snug mb-2">{s.productShapeHint}</p>
                    <div className="mb-1.5" data-custom-brush>
                      <div className="pl-segmented mb-1.5 w-full">
                        <button type="button" className={brush.erase ? 'active' : ''} onClick={() => setBrush((b) => ({ ...b, erase: true }))} data-custom-brush-erase>{s.productErase}</button>
                        <button type="button" className={!brush.erase ? 'active' : ''} onClick={() => setBrush((b) => ({ ...b, erase: false }))}>{s.productAdd}</button>
                      </div>
                      <Slider label={s.brushSize} value={brush.size} min={4} max={400} onChange={(v) => setBrush((b) => ({ ...b, size: v }))} suffix=" px" />
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)] mb-2"><input type="checkbox" checked={showZones} onChange={(e) => setShowZones(e.target.checked)} />{s.showZone}</label>
                    <div className="flex gap-3 text-[11px]">
                      <button type="button" className="underline text-[var(--fg-2)]" onClick={() => stepHistory(-1)} disabled={!canUndo}>{s.undo}</button>
                      <button type="button" className="underline text-[var(--fg-2)]" onClick={() => setSelected(null)}>{s.doneZone}</button>
                      <button type="button" className="underline text-[var(--fg-2)] ml-auto" disabled={!recipe.productZone?.strokes?.length} onClick={() => patch((r) => { if (r.productZone) r.productZone.strokes = []; return r; })} data-custom-product-reset>{s.productReset}</button>
                    </div>
                  </div>
  ) : (
                  // Kort custom-area-shape-sliders (Fable-dom 2026-11-11): the AI first, then the two
                  // things one tunes by eye (Photoshop's Smooth + Shift Edge, on what was drawn),
                  // the edge folded away, the rare things behind ⋯. 12 visible controls → 5.
                  <div className="mt-1 p-2 rounded bg-[var(--bg-3)]" data-custom-zone-card>
                    <div className="mb-2" data-custom-ai-zone>
                      <button type="button" className="pl-btn pl-btn-sm pl-btn-line w-full" disabled={aiBusy || !isDrawn(selZone)} onClick={aiZone} title={aiSnaps(selZone) ? s.aiSnapHint : s.aiFindHint} data-custom-ai-snap={aiSnaps(selZone) ? '' : undefined}>
                        {aiBusy ? <Working label={s.aiFinding} /> : aiSnaps(selZone) ? s.aiSnap : s.aiFind}
                      </button>
                    </div>
                    <Slider label={s.round} title={s.roundTip} value={selZone.round || 0} min={0} max={1} step={0.05} format={pct} disabled={!isDrawn(selZone)}
                      onChange={(v) => setZone(selZone.id, { round: v })} onReset={() => setZone(selZone.id, { round: 0 })} onCommit={() => shapeCommit('round')} data="data-custom-round" />
                    <Slider label={s.grow} title={s.growTip} value={selZone.grow || 0} min={-1} max={1} step={0.05} format={signedPct} disabled={!isDrawn(selZone)}
                      onChange={(v) => setZone(selZone.id, { grow: v })} onReset={() => setZone(selZone.id, { grow: 0 })} onCommit={() => shapeCommit('grow')} data="data-custom-grow" />
                    {selZone.kind === 'wand' && <Slider label={s.tolerance} value={selZone.tolerance ?? 22} min={4} max={80} onChange={(v) => setZone(selZone.id, { tolerance: v })} />}
                    {brushOn && (
                      <div className="mb-1.5" data-custom-brush>
                        <div className="pl-segmented mb-1.5 w-full">
                          <button type="button" className={!brush.erase ? 'active' : ''} onClick={() => setBrush((b) => ({ ...b, erase: false }))}>{s.brushAdd}</button>
                          <button type="button" className={brush.erase ? 'active' : ''} onClick={() => setBrush((b) => ({ ...b, erase: true }))} data-custom-brush-erase>{s.brushErase}</button>
                        </div>
                        <Slider label={s.brushSize} value={brush.size} min={4} max={400} onChange={(v) => setBrush((b) => ({ ...b, size: v }))} suffix=" px" />
                        <Slider label={s.brushSoft} value={brush.softness} min={0} max={1} step={0.05} onChange={(v) => setBrush((b) => ({ ...b, softness: v }))} />
                      </div>
                    )}
                    <details className="text-[11px] text-[var(--fg-2)] mb-1.5" data-custom-edge-row>
                      <summary className="cursor-pointer select-none py-0.5">{s.edge} · <span className="text-[var(--fg)]">{s.edges[selZone.edge || 'soft']}</span></summary>
                      <div className="mt-1 flex flex-col gap-0.5" data-custom-zone-edge>
                        {['print', 'seam', 'soft'].map((k) => (
                          <button key={k} type="button" title={s.edgeHints[k]} aria-pressed={(selZone.edge || 'soft') === k}
                            className={`text-left px-2 py-1 rounded ${(selZone.edge || 'soft') === k ? 'bg-[var(--fg)] text-[var(--bg)]' : 'hover:bg-[var(--bg-3)]'}`}
                            onClick={() => { setZone(selZone.id, { edge: k }); trackActivation(FUNNEL.CUSTOM_EDGE_SET, { edge: k }); }}>{s.edgesLong[k]}</button>
                        ))}
                        {(selZone.edge || 'soft') === 'soft' && <div className="mt-1"><Slider label={s.softEdge} value={selZone.feather ?? 1} min={0} max={4} onChange={(v) => setZone(selZone.id, { feather: v })} suffix=" px" /></div>}
                      </div>
                    </details>
                    <div className="flex items-center gap-3 text-[11px]">
                      <button type="button" className="underline text-[var(--fg-2)]" onClick={() => setSelected(null)}>{s.doneZone}</button>
                      <button type="button" className="underline text-[var(--fg-2)]" title={s.redrawTip} onClick={() => redrawZone(selZone.id)} data-custom-zone-redraw>{s.redraw}</button>
                      <span className="ml-auto" />
                      <span data-custom-zone-more>
                        <MoreMenu label={s.zoneMore}>
                          <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)] disabled:opacity-40" disabled={!isDrawn(selZone)} onClick={() => fitZone(selZone.id)} title={s.fitTip} data-custom-fit-zone>{s.fitOnce}</button>
                          <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)] disabled:opacity-40" disabled={!isDrawn(selZone)} onClick={() => smoothEdge(selZone.id)} title={s.smoothEdgeTip} data-custom-smooth-edge>{s.toPoints}</button>
                          <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)] disabled:opacity-40" onClick={() => setShowZones((v) => !v)}>{showZones ? s.hideZones : s.showZones}</button>
                          <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)] disabled:opacity-40" onClick={() => setRenamingZone(selZone.id)}>{s.renameZone}</button>
                          <span className="block h-px my-1 bg-[var(--line)]" />
                          <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 hover:bg-[var(--bg-2)] text-red-500" onClick={() => removeZone(selZone.id)}>{s.removeZone}</button>
                        </MoreMenu>
                      </span>
                    </div>
                  </div>
  ));

  // Kort custom-customer-kit-from-url: the customer's colours (from the logos until Fabian
  // changes them) and patterns made of them. One grammar: click = put it on what is selected.

  useEffect(() => {
    if (partAlt && selLayer?.zone !== partAlt.zoneId && selZone?.id !== partAlt.zoneId) setPartAlt(null);
  }, [selLayer?.zone, selZone?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The one primary action: save as a product when it has a name, else ask for the name where it is typed. */
  const toCatalog = () => {
    if (customerName.trim()) { saveAsProduct(); setOpenSecs((o) => ({ ...o, save: true })); return; }
    setOpenSecs((o) => ({ ...o, logo: true }));
    setTimeout(() => { const el = customerInputRef.current; el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus(); }, 60);
  };

  return (
    <div className="h-full flex flex-col md:flex-row min-h-0" data-custom-studio>
      {/* Stage */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bg-2)]">
        {/* Fast höjd + nowrap: hjälptexten byts medan man ritar, och fick knapparna
            att bryta rad → raden växte → ritytan krympte → ny hjälptext → flimmer. */}
        <div className="h-11 shrink-0 flex items-center gap-2 px-4 border-b border-[var(--line)] text-[12px] whitespace-nowrap overflow-hidden" data-custom-topbar>
          {/* A phone keeps what the work is for (Skicka, Visa för kunden) on screen: title, hint,
              zoom and compare step aside below md (390 px pushed the main button to x=537). */}
          <span className="font-semibold text-[var(--fg)] shrink-0 max-md:hidden">{s.title}</span>
          <span className="max-md:hidden text-[var(--fg-3)] min-w-0 flex-1 whitespace-normal leading-[1.2] line-clamp-2 text-[11.5px]" data-custom-status title={status || (busy ? s.rendering : canvasHint)}>{status || (busy ? s.rendering : canvasHint)}</span>
          <div className="ml-auto shrink-0 flex items-center gap-2">
            <div className="flex items-center gap-0.5" data-custom-history>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line px-2" title={s.undo} aria-label={s.undo} disabled={!canUndo} onClick={() => stepHistory(-1)} data-custom-undo>↶</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line px-2" title={s.redo} aria-label={s.redo} disabled={!canRedo} onClick={() => stepHistory(1)} data-custom-redo>↷</button>
            </div>
            {recipe.photo && (
              <div className="flex items-center gap-0.5 max-md:hidden" title={s.zoomHelp} data-custom-zoom>
                <button type="button" className="pl-btn pl-btn-sm pl-btn-line px-2" title={s.zoomOut} aria-label={s.zoomOut} onClick={() => zoomCenter(0.8)}>−</button>
                <button type="button" className="pl-btn pl-btn-sm pl-btn-line tabular-nums min-w-[52px]" title={s.zoomFit} aria-label={s.zoomFit} onClick={zoomFit} data-custom-zoom-pct>{zoomPct} %</button>
                <button type="button" className="pl-btn pl-btn-sm pl-btn-line px-2" title={s.zoomIn} aria-label={s.zoomIn} onClick={() => zoomCenter(1.25)}>+</button>
              </div>
            )}
            {recipe.photo && (
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line max-md:!hidden" onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerLeave={() => setCompare(false)}>{s.holdToCompare}</button>
            )}
            {/* Kort custom-one-primary-action: ONE filled button, what the work is for.
                The file things (PNG, the recipe) sit behind ⋯ beside it. */}
            {recipe.photo && (
              <MoreMenu label={s.moreActions}>
                <p className="px-3 pt-1 pb-0.5 text-[10px] uppercase tracking-wide text-[var(--fg-3)]">{s.menuImageOut}</p>
                <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={copyImage} data-custom-copy-image>{s.copyImage}</button>
                {canShare && <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={shareImage}>{s.shareImage}</button>}
                <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={downloadJpg} data-custom-download-jpg>{s.downloadJpg}</button>
                <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={download} data-custom-download>{s.download}</button>
                <span className="block h-px my-1 bg-[var(--line)]" />
                <p className="px-3 pt-1 pb-0.5 text-[10px] uppercase tracking-wide text-[var(--fg-3)]">{s.menuRecipe}</p>
                <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={saveRecipe}>{s.saveRecipe}</button>
                <label role="menuitem" className="block w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)] cursor-pointer">{s.openRecipe}<input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files[0] && openRecipe(e.target.files[0])} /></label>
                {/* Kort custom-show-and-send-is-the-main-act (Calle 2026-11-12): the catalogue is the
                    rare case for Fabian; it stays one click away here and in its own section. */}
                <span className="block h-px my-1 bg-[var(--line)]" />
                <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={toCatalog} data-custom-to-catalog>{s.toCatalog}</button>
                {/* The try link is for someone who should DRAW (a colleague, another brand), never the customer. */}
                {!isDemo && <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={makeTryLink} data-custom-send-link>{s.tryLinkMenu}</button>}
                {/* Kort custom-sketch-delete: last, away from the main act (farligt = längst bort). */}
                {draft.id && drafts[draft.id] && (
                  <>
                    <span className="block h-px my-1 bg-[var(--line)]" />
                    <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-red-500 hover:bg-[var(--bg-2)]"
                      onClick={() => { const d = everyDesign.find((x) => x.id === draft.id) || { id: draft.id, originRowId: recipe.origin?.rowId }; deleteSketch(d); }} data-custom-delete-sketch>{s.sketchDelete}</button>
                  </>
                )}
              </MoreMenu>
            )}
            {/* Kort custom-send-or-show-says-which (Calle 2026-11-12): the universal words, Share filled. */}
            {/* Calle 2026-11-13: full screen speaks with its symbol, as in Figma, Canva and YouTube; Share keeps its word (the primary action). */}
            {recipe.photo && (
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line px-2" title={s.presentTip} aria-label={s.presentBtn} onClick={openPresent} data-custom-present-open>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
              </button>
            )}
            {recipe.photo && (
              <button type="button" className="pl-btn pl-btn-sm pl-btn-acid" title={s.sendTip} onClick={openSend} data-custom-send-menu data-tour="studio-share">{s.sendBtn}</button>
            )}
          </div>
        </div>
        <div
          ref={stageRef}
          className="relative flex-1 min-h-0 overflow-hidden flex items-center justify-center p-4"
          onPointerDownCapture={onStagePointerDownCapture}
          onPointerDown={(e) => { if (e.target === e.currentTarget && !spaceRef.current && !parts) { setSelected(null); setOpenArea(null); } }}
          onPointerMove={onStagePointerMove}
          onPointerUp={onStagePointerUp}
          style={(spaceHeld || aiBusy || polishBusy) ? { cursor: stageCursor } : undefined}
          data-custom-stage
        >
          {present && (
            <div ref={presentRef} className="fixed inset-0 z-[200] bg-[#0d0d0f] flex flex-col items-center justify-center p-6 cursor-zoom-out select-none" role="dialog" aria-label={s.presentBtn}
              onPointerDown={(e) => { swipeRef.current = e.clientX; }}
              onClick={(e) => { const x0 = swipeRef.current; swipeRef.current = null; if (x0 != null && Math.abs(e.clientX - x0) > 40) { stepPresent(e.clientX < x0 ? 1 : -1); return; } closePresent(); }}
              data-custom-present data-custom-present-index={present.i}>
              {/* Fills the screen whatever the photo's size (a 506 px photo stayed 506 px on an iPad). */}
              <img src={present.list[present.i].src} alt="" className="rounded shadow-2xl bg-white" data-custom-present-img draggable={false}
                style={{ width: `min(100%, calc(82vh * ${present.list[present.i].ratio || 1}))`, aspectRatio: String(present.list[present.i].ratio || 1) }} />
              {present.list.length > 1 && (
                <>
                  <button type="button" aria-label={s.presentPrev} className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full text-white/50 hover:text-white text-[28px] leading-none" onClick={(e) => { e.stopPropagation(); stepPresent(-1); }} data-custom-present-prev>‹</button>
                  <button type="button" aria-label={s.presentNext} className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full text-white/50 hover:text-white text-[28px] leading-none" onClick={(e) => { e.stopPropagation(); stepPresent(1); }} data-custom-present-next>›</button>
                  <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-1.5" data-custom-present-dots>
                    {present.list.map((_, k) => <span key={k} className={`w-1.5 h-1.5 rounded-full ${k === present.i ? 'bg-white' : 'bg-white/30'}`} />)}
                  </div>
                </>
              )}
              {(customerName.trim() || recipe.origin?.name) && (
                <div className="mt-5 text-center">
                  {customerName.trim() && <p className="text-[22px] font-semibold text-white tracking-tight">{customerName.trim()}</p>}
                  {recipe.origin?.name && <p className="text-[13px] text-white/60 mt-0.5">{recipe.origin.name}</p>}
                </div>
              )}
              <p className="absolute top-4 right-5 text-[11px] text-white/40">{touchFirst ? s.presentCloseTouch : s.presentClose}</p>
            </div>
          )}
          {inHand && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-30 max-w-[min(94%,640px)] px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--line)] shadow-lg text-[12px] text-[var(--fg)] flex flex-wrap items-center gap-2" data-custom-in-hand={inHand.kind}>
              <span className="w-5 h-5 rounded-full border border-[var(--line)] shrink-0" style={inHand.kind === 'color' ? { background: inHand.color } : patternThumb(inHand.tile)} />
              <span>{inHand.kind === 'color' ? s.handColour : s.handPattern}</span>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line" data-custom-in-hand-to={PRODUCT_ZONE.id}
                onClick={() => { const h = inHand; setInHand(null); addLayer(h.kind === 'color' ? 'color' : 'pattern', PRODUCT_ZONE.id, { color: h.color, tile: h.tile, colorB: h.colorB }); }}>{s.productArea}</button>
              {recipe.zones.map((z) => (
                <button key={z.id} type="button" className="px-2 py-0.5 rounded-full border border-[var(--line)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)] hover:border-[var(--fg-2)]" data-custom-in-hand-to={z.id}
                  onClick={() => { const h = inHand; setInHand(null); addLayer(h.kind === 'color' ? 'color' : 'pattern', z.id, { color: h.color, tile: h.tile, colorB: h.colorB }); }}>{z.name}</button>
              ))}
              <button type="button" className="text-[10px] text-[var(--fg-3)] hover:text-[var(--fg)] ml-auto" onClick={() => setInHand(null)}>Esc</button>
            </div>
          )}
          {toast && !inHand && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-30 px-3 py-1.5 rounded-md bg-[var(--fg)] text-[var(--bg)] text-[12px] shadow flex items-center gap-3" role="status" data-custom-toast>
              <span>{toast.text}</span>
              {toast.run && <button type="button" className="underline font-medium" onClick={() => { const t = toast; setToast(null); t.run(); }} data-custom-toast-action>{toast.label}</button>}
            </div>
          )}
          {canvasNote && !inHand && !toast && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20 max-w-[min(90%,520px)] px-3 py-1.5 rounded-md bg-[var(--fg)] text-[var(--bg)] text-[12px] leading-snug shadow pointer-events-none text-center"
              role="status" data-custom-canvas-note>{canvasNote}</div>
          )}
          {recipe.photo && !picking && barAt && (selLayer || (selZone && selZone.kind !== 'product')) && (
            <SelectedBar s={s} at={barPos || BAR_DOCK} layer={selLayer} zone={selZone} swatches={barSwatches}
              setLayer={setLayer} setZone={setZone} onMore={() => setBodyOpen(true)} onShapeCommit={shapeCommit} onMove={moveBar}
              onHand={(on, tune) => { setHandOff(on); setTuning(on && (tune || tuning)); }}
              alt={partAlt && (selLayer?.zone === partAlt.zoneId || selZone?.id === partAlt.zoneId) ? { smaller: partAlt.index > 0, larger: partAlt.index < partAlt.polys.length - 1, step: stepPart } : null} />
          )}
          {recipe.photo && !picking && parts && (
            // Kort custom-find-parts-clear-and-findable: the choice is made on the picture, so it
            // is confirmed there too (replaces the box that sat in Layers).
            <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20 flex items-center gap-3 rounded-full border border-[var(--line)] bg-[var(--bg)] shadow-lg pl-4 pr-2 py-1.5 text-[12px]" style={{ lineHeight: 1.3 }} data-custom-parts>
              <span className="text-[var(--fg-2)]">{s.partsBarHint}</span>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-acid" onClick={keepParts} disabled={aiBusy} data-custom-parts-keep>
                {parts.chosen.size ? s.partsKeep.replace('{0}', parts.chosen.size) : s.partsKeepNone}
              </button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-line" onClick={() => { setParts(null); setStatus(''); }} disabled={aiBusy}>{s.partsCancel}</button>
            </div>
          )}
          {recipe.photo && !picking && (
            <ToolPalette s={s} tool={toolHeld ? (selZone.kind === 'product' ? 'paint' : (selZone.kind || 'wand')) : 'select'} onPick={pickTool}
              onFindParts={findParts} findBusy={aiBusy} partsOpen={!!parts} />
          )}
          {recipe.photo && !picking ? (
            <div
              ref={wrapRef}
              className="relative max-w-full"
              style={{ lineHeight: 0, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, transformOrigin: '0 0' }}
              data-custom-zoom-box
            >
              <canvas
                ref={viewRef}
                data-custom-canvas
                onPointerDown={onPointerDown}
                onDoubleClick={onDoubleClick}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerLeave}
                onDragOver={(e) => {
                  const types = e.dataTransfer.types;
                  if (types.includes('application/x-produlog-logo') || types.includes('application/x-produlog-layer')) { e.preventDefault(); return; }
                  if (!types.includes('application/x-produlog-fill')) return;
                  e.preventDefault();
                  // Where it would land: a drawn area lights up, an undrawn part gets the AI.
                  const [x, y] = toPhoto(e);
                  const z = drawnZoneAt(x, y);
                  const next = z ? z.id : onProduct(x, y) ? 'part' : 'off';
                  if (next !== dropHint) {
                    setDropHint(next);
                    noteOnPicture(z ? s.dropHere.replace('{0}', z.name) : next === 'part' ? s.dropFindsPart : s.dropOffProduct, 0);
                  }
                }}
                onDragLeave={() => { if (dropHint) { setDropHint(null); noteOnPicture(''); } }}
                onDrop={onLibraryDrop}
                className="max-w-full max-h-[calc(100vh-140px)] w-auto h-auto bg-white shadow"
                style={{ cursor: stageCursor, touchAction: 'none', ...(stageH ? { maxHeight: stageH } : {}) }}
              />
              <canvas ref={overlayRef} data-custom-overlay className="absolute inset-0 w-full h-full pointer-events-none" />
              <canvas ref={liveRef} className="absolute inset-0 w-full h-full pointer-events-none" />
            </div>
          ) : (
            <div className="w-full max-w-md text-center">
              <p className="text-[15px] font-semibold text-[var(--fg)] mb-2">{s.emptyTitle}</p>
              <p className="text-[12px] text-[var(--fg-3)] mb-4">{s.emptyBody}</p>
              {/* EN promotad handling: välj ur sortimentet. Resten viskar. */}
              {guestBlank
                ? <ExamplePicker s={s} onPick={(which) => loadExample(which)} />
                : <ProductPicker s={s} onPick={pickRow} autoFocus />}
              <div className="flex flex-col gap-1.5 items-center mt-4 text-[12px] text-[var(--fg-2)]">
                <label className="underline cursor-pointer">
                  {s.orUpload}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files[0] && pickPhoto(e.target.files[0])} />
                </label>
                {urlOpen ? (
                  <form className="flex gap-1.5 w-full" onSubmit={(e) => { e.preventDefault(); fetchProductPage(); }} data-custom-url-form>
                    <input value={url} autoFocus onChange={(e) => setUrl(e.target.value)} placeholder={s.urlPh} aria-label={s.orUrl}
                      className="flex-1 min-w-0 text-[12px] px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)]" />
                    <button type="submit" className="pl-btn pl-btn-sm pl-btn-line" disabled={!url.trim() || busy}>{s.urlGo}</button>
                  </form>
                ) : (
                  <button type="button" className="underline" onClick={() => setUrlOpen(true)} data-custom-url-open>{s.orUrl}</button>
                )}
                {!guestBlank && <button type="button" className="underline text-[var(--fg-3)]" onClick={loadExample}>{s.tryExample}</button>}
                {picking && <button type="button" className="mt-2 text-[var(--fg-3)]" onClick={() => setPicking(false)}>✕ {s.doneZone}</button>}
              </div>
            </div>
          )}
          <div ref={cursorRef} className="absolute pointer-events-none rounded-full border-2 hidden" style={{ boxShadow: '0 0 0 1px rgba(255,255,255,.8)' }} data-custom-brush-cursor />
        </div>
      </div>

      {/* Panel */}
      {/* pb-20: the round assistant button sits over the panel's bottom right (UX-rond 2026-11-12). */}
      <aside className="w-full md:w-[320px] shrink-0 border-l border-[var(--line)] overflow-y-auto px-4 pb-20 bg-[var(--bg)]" data-custom-panel
        onPointerEnter={() => setHandOff(true)} onPointerLeave={() => { setHandOff(false); setTuning(false); }}
        onInput={(e) => { if (e.target?.type === 'range' && e.target.closest('[data-custom-zone-card]')) setTuning(true); }}>
        {/* Kort custom-inspector-follows-selection: the panel says what the hand holds,
            as a path one can walk up (Keynote, Figma). Esc goes one step up. */}
        {/* UX-rond 2026-11-12: the row stays when nothing is selected, so the panel never jumps
            under the mouse (two misclicks in the round). */}
        {(() => {
          if (!selLayer && !selZone) {
            return (
              <nav className="sticky top-0 z-10 -mx-4 px-4 py-2 flex items-center gap-1 text-[12px] bg-[var(--bg)] border-b border-[var(--line)]" aria-label={s.crumbLabel} data-custom-crumb data-custom-crumb-empty>
                <span className="text-[var(--fg)] font-medium">{s.crumbAll}</span>
              </nav>
            );
          }
          const area = zoneById(recipe, selZone?.id || selLayer?.zone);
          const areaName = area?.id === PRODUCT_ZONE.id ? s.productArea : area?.name;
          return (
            <nav className="sticky top-0 z-10 -mx-4 px-4 py-2 flex items-center gap-1 text-[12px] bg-[var(--bg)] border-b border-[var(--line)]" aria-label={s.crumbLabel} data-custom-crumb>
              <button type="button" className="text-[var(--fg-3)] hover:text-[var(--fg)] shrink-0 max-w-[96px] truncate" onClick={() => { setSelected(null); setOpenArea(null); }}>{s.crumbAll}</button>
              <span className="text-[var(--fg-3)]">›</span>
              {selLayer
                ? <><button type="button" className="text-[var(--fg-3)] hover:text-[var(--fg)] shrink-0 max-w-[96px] truncate" onClick={() => { setSelected(null); setOpenArea(area?.id || null); }}>{areaName}</button><span className="text-[var(--fg-3)]">›</span><span className="text-[var(--fg)] font-medium truncate min-w-0">{fillLabel(selLayer)}</span></>
                : <span className="text-[var(--fg)] font-medium truncate min-w-0">{areaName} · {s.areaShape}</span>}
              <span className="ml-auto text-[10px] text-[var(--fg-3)] shrink-0">Esc</span>
            </nav>
          );
        })()}
        {/* Kort custom-many-designs-per-product: every design on this product, one click to switch. */}
        {(recipe.origin?.rowId || everyDesign.length > 0) && (
          <div className="py-2.5 border-b border-[var(--line)]" data-custom-designs data-tour="studio-sketches">
            {/* Calle 2026-11-13: the chips under "Mina skisser" showed the same sketches twice.
                ONE menu: its button is the open sketch's name (like a document title), the list
                switches, and new, copy, rename and delete live in it. */}
            <div className="flex items-center gap-2">
              {renamingDesign ? (
                <input autoFocus defaultValue={currentTitle} aria-label={s.designRename} data-custom-design-rename
                  onBlur={(e) => renameDesign(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setRenamingDesign(false); } }}
                  className="text-[12px] px-2 py-1 rounded border border-[var(--fg)] bg-[var(--bg)] text-[var(--fg)] w-[200px]" />
              ) : (
                <MoreMenu label={s.mySketchesTip} text={<span className="inline-flex items-center gap-1 max-w-[220px]"><span className="truncate">{currentTitle}</span><span className="shrink-0">▾</span></span>} data="data-custom-my-sketches">
                  {everyDesign.length > 0 && <p className="px-3 pt-1 pb-0.5 text-[10px] uppercase tracking-wide text-[var(--fg-3)]">{s.mySketches} ({everyDesign.length})</p>}
                  {everyDesign.map((d) => (
                    <div key={d.id} className="group flex items-center hover:bg-[var(--bg-2)]" data-custom-my-sketch-row={d.id}>
                      <button type="button" role="menuitem" className={`flex-1 min-w-0 text-left text-[12px] pl-3 pr-1 py-1.5 ${d.id === draft.id ? 'text-[var(--fg)] font-medium' : 'text-[var(--fg-2)]'}`}
                        onClick={() => { if (d.id !== draft.id) goToDraft(d.originRowId, d.id); }} data-custom-my-sketch={d.id} data-custom-design={d.id} data-custom-design-saved={d.inCatalog ? 'yes' : 'no'}>
                        <span className="block truncate">{d.title || s.designUntitled}{d.inCatalog ? ' ✓' : ''}</span>
                        <span className="block text-[10px] text-[var(--fg-3)] truncate">{[d.title !== d.product && !d.title.startsWith(`${d.product} `) ? d.product : '', d.at ? new Date(d.at).toLocaleDateString() : ''].filter(Boolean).join(' · ')}</span>
                      </button>
                      <button type="button" className="shrink-0 w-8 h-8 mr-1 flex items-center justify-center text-[var(--fg-3)] opacity-60 group-hover:opacity-100 hover:text-red-500"
                        title={s.sketchDelete} aria-label={`${s.sketchDelete}: ${d.title || s.designUntitled}`} onClick={() => deleteSketch(d)} data-custom-my-sketch-delete={d.id}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
                      </button>
                    </div>
                  ))}
                  {recipe.origin?.rowId && <>
                    {everyDesign.length > 0 && <div className="my-1 border-t border-[var(--line)]" />}
                    <button type="button" role="menuitem" className="text-left text-[12px] px-3 py-1.5 hover:bg-[var(--bg-2)] truncate" title={s.designNewHint} onClick={() => newDesign(false)} data-custom-design-new>{s.designNew.replace('{0}', recipe.origin.name || s.thisProduct)}</button>
                    <button type="button" role="menuitem" className="text-left text-[12px] px-3 py-1.5 hover:bg-[var(--bg-2)]" title={s.designCopyHint} onClick={() => newDesign(true)} data-custom-design-copy>{s.designCopy}</button>
                    {draft.id && everyDesign.some((d) => d.id === draft.id) && <button type="button" role="menuitem" className="text-left text-[12px] px-3 py-1.5 hover:bg-[var(--bg-2)]" onClick={() => setRenamingDesign(true)} data-custom-design-rename-item>{s.designRenameItem}</button>}
                  </>}
                </MoreMenu>
              )}
              {draft.id && recipe.origin?.rowId && <span className="ml-auto text-[10px] text-[var(--fg-3)]" title={s.designDraft} data-custom-design-saved-note>{s.designSaved}</span>}
            </div>
          </div>
        )}
        <Section {...sec('photo')} summary={recipe.photo ? (recipe.origin?.name || '✓') : null} title={s.secPhoto} note={recipe.origin?.name || null}>
          <div className="flex gap-2 flex-wrap">
            {recipe.photo && <button type="button" className="pl-btn pl-btn-sm pl-btn-line" onClick={() => setPicking((v) => !v)} data-custom-open-picker>{s.pickProduct}</button>}
            <label className="pl-btn pl-btn-sm pl-btn-line cursor-pointer">
              {recipe.photo ? s.changePhoto : s.choosePhoto}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files[0] && pickPhoto(e.target.files[0])} />
            </label>
            <button type="button" className="pl-btn pl-btn-sm pl-btn-line" onClick={loadExample}>{s.example}</button>
          </div>
          {recipe.photo && (
            <div className="mt-2" data-custom-shape>
              {/* ux-rond 2026-11-12b: a status line that appeared here pushed the panel ~20 px mid-run.
                  "Läs formen igen" already says it was read (husregel 17: the state is in the button). */}
              <div className="flex items-center gap-1">
                <button type="button" className="pl-btn pl-btn-sm pl-btn-line flex-1" disabled={shapeBusy} onClick={readShape}>
                  {shapeBusy ? s.shapeBusy : recipe.surface?.depth ? s.shapeAgain : s.shapeRead}
                </button>
                <Info text={s.shapeReadHint} align="right" />
              </div>
            </div>
          )}
        </Section>

        <Section {...sec('logo')} tour="studio-customer" summary={customerName.trim() || (logoIds.length ? String(logoIds.length) : null)} title={s.secLogo} info={s.logoHint}>
          {/* Kort custom-customer-kit-from-url: a design is a product times a customer, so the
              customer's name, logo, colours and patterns live together, in decision order. */}
          <div data-custom-customer className="relative">
            <input
              ref={customerInputRef}
              value={customerName}
              onChange={(e) => { setCustomerName(e.target.value); setSaved(null); setCustOpen(true); }}
              onFocus={() => setCustOpen(true)}
              onClick={() => setCustOpen(true)}
              onBlur={() => setTimeout(() => setCustOpen(false), 150)}
              onKeyDown={(e) => { if (e.key === 'Escape' && custOpen) { e.stopPropagation(); setCustOpen(false); } }}
              placeholder={s.customerNamePh}
              aria-label={s.customerName}
              aria-expanded={custOpen && customers.length > 0}
              className="w-full text-[12px] mb-2 px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]"
            />
            {(() => {
              const exact = customers.find((c) => c.name.toLowerCase() === customerName.trim().toLowerCase());
              const list = matchCustomers(customers, exact ? '' : customerName).slice(0, 8);
              if (!custOpen || !list.length) return null;
              return (
                <div className="absolute left-0 right-0 top-full -mt-1.5 z-30 rounded-md border border-[var(--line)] bg-[var(--bg)] shadow-lg py-1 max-h-72 overflow-auto" role="listbox" aria-label={s.customersSaved} data-custom-customer-list
                  onMouseDown={(e) => e.preventDefault()}>
                  <p className="px-2.5 pt-0.5 pb-1 text-[10px] uppercase tracking-wide text-[var(--fg-3)]">{s.customersSaved}</p>
                  {list.map((c) => {
                    const mark = Object.values(c.logos || {})[0]?.dataUrl;
                    const on = exact?.id === c.id;
                    return (
                      <div key={c.id} className={`group flex items-center gap-2 px-2.5 py-1 hover:bg-[var(--bg-2)] ${on ? 'bg-[var(--bg-2)]' : ''}`} data-custom-customer-item={c.id}>
                        <button type="button" role="option" aria-selected={on} className="flex-1 min-w-0 flex items-center gap-2 text-left" title={s.customerPickTip} onClick={() => pickCustomer(c)} data-custom-customer-pick>
                          <span className="w-7 h-7 shrink-0 rounded border border-[var(--line)] bg-[#8a8a8a] p-0.5 flex items-center justify-center">
                            {mark ? <img src={mark} alt="" className="max-w-full max-h-full object-contain" /> : null}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] text-[var(--fg)]">{c.name}</span>
                            {c.site && <span className="block truncate text-[10px] text-[var(--fg-3)]">{c.site}</span>}
                          </span>
                          {(c.kit?.siteColours || []).slice(0, 3).map((hex) => <span key={hex} className="w-2.5 h-2.5 rounded-full border border-[var(--line)] shrink-0" style={{ background: hex }} aria-hidden />)}
                        </button>
                        <button type="button" className="w-6 h-6 shrink-0 rounded grid place-items-center text-[var(--fg-3)] hover:text-red-500" title={s.customerRemove} aria-label={s.customerRemove}
                          onClick={() => removeCustomer(c)} data-custom-customer-remove>×</button>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
          <div className="flex items-center gap-2">
            <label className="pl-btn pl-btn-sm pl-btn-line cursor-pointer shrink-0" data-custom-logo-input>
              {s.uploadLogo}
              <input ref={logoInputRef} type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" className="hidden" onChange={(e) => { if (e.target.files[0]) addLogo(e.target.files[0]); e.target.value = ''; }} />
            </label>
            <input type="text" inputMode="url" autoCapitalize="off" spellCheck={false} placeholder={s.imageUrlPh} aria-label={s.imageUrlPh} data-custom-image-url data-custom-kit-url disabled={!recipe.photo || kit?.state === 'busy'}
              onPaste={(e) => { const t = e.clipboardData.getData('text/plain').trim(); if (/^https?:\/\//i.test(t)) { e.preventDefault(); e.currentTarget.value = ''; addLogoFromUrl(t); } }}
              onChange={() => { if (addrError) setAddrError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { const el = e.currentTarget; if (webAddress(el.value)) { addLogoFromUrl(el.value); el.value = ''; } else addLogoFromUrl(el.value); } }}
              aria-invalid={addrError ? true : undefined} aria-describedby={addrError ? 'custom-addr-error' : undefined}
              className={`flex-1 min-w-0 text-[12px] px-2 py-1 rounded border bg-[var(--bg)] text-[var(--fg)] ${addrError ? 'border-[var(--bad)]' : 'border-[var(--line)]'}`} />
          </div>
          {addrError && <p id="custom-addr-error" role="alert" className="mt-1 text-[11px] leading-snug text-[var(--bad)]" data-custom-addr-error>{addrError}</p>}
          {kit && (
            <div className="mt-2 text-[11px] text-[var(--fg-2)] leading-snug" data-custom-kit data-custom-kit-state={kit.state}>
              {kit.state === 'busy' && <Working label={s.kitReading.replace('{0}', kit.host)} />}
              {kit.state !== 'busy' && !kit.candidates.length && (
                <div className="flex items-start gap-2"><span className="flex-1">{(kit.state === 'failed' ? s.kitFailed : s.kitNoLogo).replace('{0}', kit.host)}</span>
                  <button type="button" className="text-[var(--fg-3)] hover:text-[var(--fg)] px-1" title={s.kitClose} aria-label={s.kitClose} onClick={() => setKit(null)}>×</button></div>
              )}
              {kit.candidates.length > 0 && (
                <>
                  <div className="flex items-center gap-2 mb-1"><span className="flex-1">{s.kitFrom.replace('{0}', kit.host)}</span>
                    <button type="button" className="text-[var(--fg-3)] hover:text-[var(--fg)] px-1" title={s.kitClose} aria-label={s.kitClose} onClick={() => setKit(null)} data-custom-kit-close>×</button></div>
                  <div className="flex gap-1.5 flex-wrap">
                    {kit.candidates.map((c, i) => (
                      <button key={c.dataUrl.slice(-40) + i} type="button" onClick={() => pickKitLogo(c, i)} title={s.kitFrom.replace('{0}', kit.host)}
                        aria-pressed={(kit.used || []).includes(i)} data-custom-kit-candidate={c.from}
                        className={`w-14 h-14 p-1 rounded border bg-[#8a8a8a] ${(kit.used || []).includes(i) ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--line)] hover:border-[var(--fg-2)]'}`}>
                        <img src={c.dataUrl} alt="" draggable={false} className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          {logoIds.length > 0 && (
            <div className="mt-2 flex flex-col gap-1.5">
              {/* Kort custom-images-library: Bilder is a library, as Figma's Assets and Canva's
                  Uploads: click = put it on what is selected, drag = put it where it is dropped,
                  and each picture says where it is used. */}
              {logoIds.map((id) => {
                const uses = recipe.layers.filter((l) => l.logo === id && (l.kind === 'logo' || l.tile === 'logo'));
                const target = zoneById(recipe, activeArea) || PRODUCT_ZONE;
                const targetName = target.id === PRODUCT_ZONE.id ? s.addToProduct : target.name;
                return (
                  <div key={id} className="rounded hover:bg-[var(--bg-2)] p-1 -mx-1" data-custom-library-item={id}>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button type="button" draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-produlog-logo', id); e.dataTransfer.effectAllowed = 'copy'; }}
                        onClick={() => addLayer('logo', target.id, { logoId: id })} title={s.libraryPlace.replace('{0}', targetName)} aria-label={s.libraryPlace.replace('{0}', targetName)}
                        className="shrink-0 cursor-grab active:cursor-grabbing" data-custom-library-place>
                        <img src={recipe.logos[id].dataUrl} alt="" draggable={false} className="w-10 h-10 object-contain rounded border border-[var(--line)] bg-[repeating-conic-gradient(#ddd_0_25%,#fff_0_50%)] bg-[length:10px_10px]" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-[var(--fg-2)]">{recipe.logos[id].name}</div>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {uses.length ? uses.map((l) => {
                            const z = zoneById(recipe, l.zone);
                            return <button key={l.id} type="button" className="text-[10px] px-1.5 rounded bg-[var(--bg-3)] text-[var(--fg-2)] hover:text-[var(--fg)]" onClick={() => { openOnSelect.current = true; setSelected({ type: 'layer', id: l.id }); }} data-custom-library-use>{z?.id === PRODUCT_ZONE.id ? s.productArea : z?.name}{l.kind === 'pattern' ? ` · ${s.fillWords.pattern}` : ''}</button>;
                          }) : <span className="text-[10px] text-[var(--fg-3)]">{s.libraryUnused}</span>}
                        </div>
                      </div>
                      {!uses.length && <button type="button" className="text-[var(--fg-3)] hover:text-red-500 px-1" title={s.libraryRemove} aria-label={s.libraryRemove} onClick={() => patch((r) => { const { [id]: _gone, ...rest } = r.logos; r.logos = rest; return r; })} data-custom-library-remove>×</button>}
                    </div>
                  </div>
                );
              })}

            </div>
          )}
          {(kitColours.length > 0 || logoIds.length > 0) && recipe.photo && (
            <div className="mt-2 flex flex-col gap-1.5 text-[11px] text-[var(--fg-2)]">
              <div className="flex items-center gap-2" data-custom-kit-colours>
                <span className="w-16 shrink-0">{s.kitColours}</span>
                {/* UX-rond 2026-11-12: the two groups say where they come from. */}
                {kitG.logo.length > 0 && <span className="text-[10px] text-[var(--fg-3)] shrink-0" data-custom-kit-group="logo">{s.kitFromLogo}</span>}
                {kitG.logo.map((c) => (
                  <span key={c} className="relative group">
                    <button type="button" onClick={() => paintWith(c)} title={`${c} · ${s.kitColourTip} ${s.dragTip}`} aria-label={c} data-custom-kit-colour={c}
                      draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-produlog-fill', JSON.stringify({ kind: 'color', color: c })); e.dataTransfer.effectAllowed = 'copy'; }}
                      className={`w-6 h-6 rounded-full border border-[var(--line)] block ${inHand?.kind === 'color' && inHand.color === c ? 'ring-2 ring-offset-2 ring-offset-[var(--bg)] ring-[var(--fg)]' : ''}`} style={{ background: c }} aria-pressed={inHand?.kind === 'color' && inHand.color === c} />
                    <button type="button" onClick={() => { setKitColours(kitG.logo.filter((x) => x !== c)); showToast({ text: s.colourRemoved, label: s.undoWord, run: () => stepHistory(-1) }); }} title={s.kitRemoveColour} aria-label={s.kitRemoveColour}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[9px] leading-none hidden group-hover:block" data-custom-kit-colour-remove>×</button>
                  </span>
                ))}
                {Array.isArray(recipe.kit?.colours) && (
                  <button type="button" className="text-[13px] text-[var(--fg-3)] hover:text-[var(--fg)] px-0.5" title={s.kitResetLogo} aria-label={s.kitResetLogo}
                    onClick={() => patch((r) => { if (r.kit) delete r.kit.colours; return r; })} data-custom-kit-reset="logo">↺</button>
                )}
                {kitG.logo.length < 3 && (
                  <label className="relative w-6 h-6 rounded-full border border-dashed border-[var(--fg-3)] flex items-center justify-center cursor-pointer text-[var(--fg-3)]" title={s.kitAddColour} data-custom-kit-colour-add>
                    +<input type="color" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => setKitColours([...kitG.logo, e.target.value])} aria-label={s.kitAddColour} />
                  </label>
                )}
                {kitG.site.length > 0 && (
                  <span className="flex items-center gap-2" data-custom-kit-site title={s.kitSiteTip.replace('{0}', recipe.kit?.from || '')}>
                    <span className="w-px h-5 bg-[var(--line)]" />
                    <span className="text-[10px] text-[var(--fg-3)] shrink-0 max-w-[70px] truncate" data-custom-kit-group="site">{recipe.kit?.from || s.kitFromSite}</span>
                    {kitG.site.map((c) => (
                  <span key={c} className="relative group">
                    <button type="button" onClick={() => paintWith(c)} title={`${c} · ${s.kitColourTip} ${s.dragTip}`} aria-label={c} data-custom-kit-colour={c}
                      draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-produlog-fill', JSON.stringify({ kind: 'color', color: c })); e.dataTransfer.effectAllowed = 'copy'; }}
                      className={`w-6 h-6 rounded-full border border-[var(--line)] block ${inHand?.kind === 'color' && inHand.color === c ? 'ring-2 ring-offset-2 ring-offset-[var(--bg)] ring-[var(--fg)]' : ''}`} style={{ background: c }} aria-pressed={inHand?.kind === 'color' && inHand.color === c} />
                    <button type="button" onClick={() => { setSiteColours(kitG.site.filter((x) => x !== c)); showToast({ text: s.colourRemoved, label: s.undoWord, run: () => stepHistory(-1) }); }} title={s.kitRemoveColour} aria-label={s.kitRemoveColour}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[9px] leading-none hidden group-hover:block" data-custom-kit-colour-remove>×</button>
                  </span>
                ))}
                    {Array.isArray(recipe.kit?.siteEdited) && (
                      <button type="button" className="text-[13px] text-[var(--fg-3)] hover:text-[var(--fg)] px-0.5" title={s.kitResetSite} aria-label={s.kitResetSite}
                        onClick={() => patch((r) => { if (r.kit) delete r.kit.siteEdited; return r; })} data-custom-kit-reset="site">↺</button>
                    )}
                  </span>
                )}
              </div>
              {kitColours.length > 0 && (
                <div className="flex items-center gap-2" data-custom-kit-patterns>
                  <span className="w-16 shrink-0">{s.kitPatterns}</span>
                  {(firstLogoUrl ? ['logo', 'stripes', 'checks'] : ['stripes', 'checks']).map((tile) => (
                    <button key={tile} type="button" onClick={() => addKitPattern(tile)} title={`${s.kitPatternNames[tile]} · ${s.kitPatternTip}. ${s.dragTip}`} aria-label={s.kitPatternNames[tile]} data-custom-kit-pattern={tile}
                      draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-produlog-fill', JSON.stringify({ kind: 'pattern', tile, color: kitColours[0], colorB: tile === 'logo' ? '' : (kitColours[1] || '#ffffff') })); e.dataTransfer.effectAllowed = 'copy'; }}
                      className="w-8 h-8 rounded border border-[var(--line)] hover:border-[var(--fg-2)]" style={patternThumb(tile)} />
                  ))}
                </div>
              )}
                {recipe.zones.length > 0 && clubPalette(recipe).length > 0 && (
                <button type="button" className="mt-1 flex items-center gap-2 text-[11px] text-left text-[var(--fg-2)] hover:text-[var(--fg-1)]" onClick={giveClubColours} title={s.clubColoursTip} data-custom-club-colours>
                  <span className="underline decoration-[var(--line)] underline-offset-2">{s.clubColoursBtn}</span>
                </button>
              )}
            </div>
          )}
        </Section>

        <Section {...sec('zones')} tour="studio-layers" summary={recipe.zones.length ? String(recipe.zones.length) : null} title={s.secZones} info={s.zonesHint} right={recipe.photo ? <AddMenu bare s={s} button={s.addZone} items={[['ai', s.zoneByAi, s.zoneByAiTip], ['brush', s.zoneByBrush, null], ['product', s.zoneFromProduct, s.zoneFromProductTip]]} onPick={(k) => (k === 'ai' ? findParts() : addZone(k))} /> : null}>
          {!recipe.zones.length && !parts && (
            <div className="mb-1.5" data-custom-areas-empty>
              {/* Kort custom-find-parts-clear-and-findable: the AI's parts are the first suggestion
                  where the areas start, not only a ✨ in the tool column (Calle 2026-11-10). */}
              {recipe.photo && (
                <button type="button" className="pl-btn pl-btn-sm w-full justify-center mb-1" onClick={findParts} disabled={aiBusy} data-custom-find-parts-suggest>{s.partsBtn}</button>
              )}
              <p className="text-[11px] text-[var(--fg-3)] leading-snug">{recipe.photo ? s.areasEmptyOr : s.areasNeedPhoto}</p>
            </div>
          )}
          {parts && <p className="text-[11px] text-[var(--fg-2)] leading-snug mb-1.5">{s.partsPick}</p>}
          <div className="flex flex-col gap-1">
            {(recipe.photo ? [{ ...productZoneOf(recipe), name: s.productArea }, ...recipe.zones] : []).map((z) => {
              const open = activeArea === z.id;
              const isProduct = z.id === PRODUCT_ZONE.id;
              const fills = layersOfArea(z.id);
              return (
                <div key={z.id} className={`group relative rounded-md border ${layerDragOver === z.id ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--line)]'} ${open ? 'bg-[var(--bg-2)]' : 'bg-[var(--bg)]'}`} data-custom-area={z.id} data-custom-area-hidden={areaHidden(fills) ? '' : undefined}
                  onDragOver={(e) => { if (!e.dataTransfer.types.includes('application/x-produlog-layer')) return; e.preventDefault(); e.dataTransfer.dropEffect = e.altKey ? 'copy' : 'move'; if (layerDragOver !== z.id) setLayerDragOver(z.id); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setLayerDragOver((v) => (v === z.id ? null : v)); }}
                  onDrop={(e) => { const id = e.dataTransfer.getData('application/x-produlog-layer'); setLayerDragOver(null); if (!id) return; e.preventDefault(); moveFill(id, z.id, e.altKey); }}>
                  {renamingZone === z.id && !isProduct ? (
                    <input autoFocus defaultValue={z.name} aria-label={s.renameZone} data-custom-zone-rename
                      className="w-full text-[12px] px-2 py-1 rounded border border-[var(--accent)] bg-[var(--bg)] text-[var(--fg)]"
                      onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== z.name) setZone(z.id, { name: v }); setRenamingZone(null); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setRenamingZone(null); } }} />
                  ) : (
                  <button type="button" onClick={() => toggleArea(z.id)} onDoubleClick={() => { if (!isProduct) setRenamingZone(z.id); }} aria-expanded={open} title={isProduct ? s.productAreaHint : undefined}
                    className={`w-full flex items-center gap-1.5 text-left text-[12px] pl-2 pr-8 py-1.5 rounded ${open ? 'text-[var(--fg)]' : 'text-[var(--fg-2)] hover:bg-[var(--bg-2)]'} ${areaHidden(fills) ? 'opacity-50' : ''}`}>
                    <Chevron open={open} />
                    <span className="truncate">{z.name}</span>
                    <span className="text-[var(--fg-3)] truncate flex items-center gap-1">{!isProduct && !isDrawn(z) ? `· ${s.areaEmpty}` : fillSummary(fills)}</span>
                    {!isProduct && z.finish && <span className="text-[var(--fg-2)] shrink-0" data-custom-area-material-summary>· {s.finishes[z.finish]}</span>}
                  </button>
                  )}
                  {/* Calle 2026-11-11: the eye on the layer itself, as in Photoshop and Figma: hide
                      or show everything on the area without opening it. Shown on hover, and always
                      while the layer is hidden. */}
                  {(fills.length > 0 || !isProduct) && renamingZone !== z.id && (
                    <div className={`absolute right-1 top-1 flex items-center ${areaHidden(fills) || open ? '' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
                      {fills.length > 0 && (
                        <button type="button" onClick={() => toggleAreaHidden(z.id)} title={areaHidden(fills) ? s.showArea : s.hideArea} aria-label={areaHidden(fills) ? s.showArea : s.hideArea} aria-pressed={areaHidden(fills)}
                          className="w-6 h-6 inline-flex items-center justify-center rounded text-[var(--fg-2)] hover:text-[var(--fg)] hover:bg-[var(--bg-3)]" data-custom-area-eye>
                          <Eye off={areaHidden(fills)} />
                        </button>
                      )}
                      {!isProduct && (
                        <button type="button" onClick={() => removeZoneUndoable(z.id)} title={s.removeLayerTip} aria-label={s.removeLayerTip}
                          className="w-6 h-6 inline-flex items-center justify-center rounded text-[var(--fg-3)] hover:text-red-500 hover:bg-[var(--bg-3)]" data-custom-area-remove>
                          <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3.5 5.5h13M8 5.5V3.5h4v2M5.5 5.5l.8 11h7.4l.8-11M8.5 8.5v5.5M11.5 8.5v5.5" /></svg>
                        </button>
                      )}
                    </div>
                  )}
                  {open && (
                    <div className="px-2 pb-2">
                      <div data-custom-area-fills>
                      {/* Kort custom-material-row-on-the-area (Calle 2026-11-12 hittade den inte i Formen): the
                          area's material first on its card, before the fills. */}
                      {!isProduct && (
                    <div className="mb-1.5 px-2 pt-0.5" data-custom-area-material>
                      <label className="flex items-center gap-2 text-[11px] text-[var(--fg-2)]" title={`${s.areaMaterialTip}\n${s.areaMaterialHint}`}>
                        <span className="shrink-0">{s.areaMaterial}</span>
                        <select value={z.finish || ''} className="flex-1 min-w-0 text-[11px] px-1 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]" data-custom-area-material-select
                          onChange={(e) => {
                            const v = e.target.value;
                            // ux-rond 2026-11-12b: the colour's own shine (0.6 on the example) hid the material in
                            // the sketch. Choosing a material lets the material's shine show (one undo step).
                            patch((r) => {
                              const zz = editableZone(r, z.id); if (zz) zz.finish = v || undefined;
                              for (const l of r.layers) if (l.zone === z.id && l.kind === 'color') delete l.gloss;
                              return r;
                            });
                            if (v) trackActivation(FUNNEL.CUSTOM_AREA_MATERIAL, { material: v });
                          }}>
                          <option value="">{s.finishes['']}</option>
                          {FINISH_GROUPS.map(([g, keys]) => (
                            <optgroup key={g} label={s.finishGroups[g]}>
                              {keys.map((k) => <option key={k} value={k}>{s.finishes[k]}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                    </div>
                      )}
                        <div className="flex flex-col gap-0.5">
                          {[...fills].reverse().map((l, i, arr) => (
                            <div key={l.id}>
                              <div data-custom-layer-row={l.id} draggable title={s.dragFillTip}
                                onDragStart={(e) => { e.dataTransfer.setData('application/x-produlog-layer', l.id); e.dataTransfer.effectAllowed = 'copyMove'; }}
                                className={`flex items-center gap-1 rounded cursor-grab active:cursor-grabbing ${selLayer?.id === l.id ? 'bg-[var(--bg-3)] shadow-[inset_2px_0_0_var(--accent)]' : ''}`}>
                                <button type="button" onClick={() => pickListRow('layer', l.id)} aria-expanded={selLayer?.id === l.id ? bodyOpen : undefined} className="flex-1 min-w-0 text-left text-[12px] px-2 py-1.5 text-[var(--fg-2)] truncate">
                                  {l.kind === 'color' && <span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-[var(--line)]" style={{ background: l.color }} />}
                                  {l.kind === 'logo' && recipe.logos?.[l.logo]?.dataUrl && <img src={recipe.logos[l.logo].dataUrl} alt="" className="inline-block w-4 h-4 object-contain mr-1.5 align-middle" />}
                                  {fillLabel(l)}
                                  {l.kind === 'logo' && <span className="text-[var(--fg-3)]"> · {s.recolourModes[!l.tint ? 'own' : l.tintMode === 'keepInk' ? 'keepInk' : 'one']}</span>}
                                  {selLayer?.id === l.id && <span className="ml-1.5 inline-block align-middle"><Chevron open={bodyOpen} /></span>}
                                </button>
                                <button type="button" title={s.up} className="text-[11px] px-1 text-[var(--fg-3)]" disabled={i === 0} onClick={() => moveInArea(l.id, 1)}>↑</button>
                                <button type="button" title={s.down} className="text-[11px] px-1 text-[var(--fg-3)]" disabled={i === arr.length - 1} onClick={() => moveInArea(l.id, -1)}>↓</button>
                                <button type="button" title={s.copyLayer} aria-label={s.copyLayer} className="text-[11px] px-1 text-[var(--fg-3)]" onClick={() => duplicateLayer(l.id)} data-custom-layer-copy>⧉</button>
                                <button type="button" title={l.hidden ? s.showLayer : s.hideLayer} aria-label={l.hidden ? s.showLayer : s.hideLayer} aria-pressed={!!l.hidden} className="w-6 h-6 inline-flex items-center justify-center rounded text-[var(--fg-3)] hover:text-[var(--fg)] hover:bg-[var(--bg-3)]" onClick={() => setLayer(l.id, { hidden: !l.hidden })} data-custom-fill-eye><Eye off={!!l.hidden} size={14} /></button>
                                <button type="button" title={s.removeLayer} aria-label={s.removeLayer} className="text-[12px] px-1 text-[var(--fg-3)] hover:text-red-500" onClick={() => removeLayer(l.id)} data-custom-layer-remove>✕</button>
                              </div>
                              {selLayer?.id === l.id && bodyOpen && <div data-custom-inspector>{layerEditor}</div>}
                            </div>
                          ))}
                        </div>
                        <AddMenu label={s.addTo.replace('{0}', isProduct ? s.addToProduct : z.name)} s={s}
                          items={[['color', s.addColor, isProduct ? s.addColorProductTip : null], ['logo', s.addLogo, null], ['pattern', s.addPattern, null]]}
                          onPick={(kind) => addLayer(kind, z.id)} />
                      {(
                      <div data-custom-area-shape className="mt-1 pt-1 border-t border-[var(--line)]">
                        <button type="button" onClick={() => { if (isProduct && selZone?.id !== z.id) setBrush((b) => ({ ...b, erase: true })); setShapeOnly(!isProduct && isDrawn(z) && selZone?.id !== z.id ? z.id : null); setSelected(selZone?.id === z.id ? null : { type: 'zone', id: z.id }); }} aria-expanded={selZone?.id === z.id}
                          className={`w-full flex items-center gap-1.5 text-left text-[12px] px-2 py-1.5 rounded ${selZone?.id === z.id ? 'bg-[var(--bg-3)] text-[var(--fg)]' : 'text-[var(--fg-2)] hover:bg-[var(--bg-3)]'}`}>
                          <span>{s.areaShape}</span>
                          <span className="text-[var(--fg-3)] truncate flex-1">· {shapeSummary(z)}</span>
                          <Chevron open={selZone?.id === z.id} />
                        </button>
                        {selZone?.id === z.id && <div data-custom-inspector>{zoneEditor}</div>}
                      </div>
                      )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Section>

        {recipe.photo && (
          <Section {...sec('polish')} tour="studio-make-real" title={s.secPolish} hint={s.realInfo}>
            <div data-custom-polish data-custom-polish-distance={polish?.distance ?? ''} data-custom-polish-size={polish?.size || ''} data-custom-polish-marks={polish?.marks ? JSON.stringify(polish.marks) : ''} data-custom-polish-panels={polish?.panels ? JSON.stringify(polish.panels) : ''}>
              {/* Kort custom-make-real-one-button: ONE button with two states (no finish yet or the
                  design changed = the whole job; a current finish = only a new finish), the
                  the rest behind ⋯. Kort custom-make-real-box-earns-every-word: nothing to read before trying. */}
              {(() => {
                const fresh = !!polish && polish.key === designKey;
                const busyAny = realBusy || polishBusy;
                return (
                  <>
                    <div className="flex items-center gap-1">
                      <button type="button" className="pl-btn pl-btn-sm flex-1" disabled={busyAny || aiBusy || !recipe.layers.length} onClick={fresh ? polishNow : makeReal} data-custom-make-real={fresh ? 'again' : 'full'}>
                        {busyAny ? <Working label={s.realWorking} /> : fresh ? s.realAgain : s.realBtn}
                      </button>
                      <MoreMenu label={s.realMore}>
                        {fresh && <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={makeReal} disabled={busyAny}>{s.realAll}</button>}
                        <button type="button" role="menuitem" className="w-full text-left text-[12px] px-3 py-1.5 text-[var(--fg)] hover:bg-[var(--bg-2)]" onClick={() => setNoteOpen(true)}>{s.polishNoteToggle}{polishNote ? `: “${polishNote.slice(0, 24)}${polishNote.length > 24 ? '…' : ''}”` : ''}</button>
                      </MoreMenu>
                    </div>
                    {noteOpen && (
                      <div className="mt-1.5" data-custom-polish-note>
                        <input value={polishNote} onChange={(e) => setPolishNote(e.target.value)} maxLength={200} autoFocus
                          placeholder={s.polishNotePh} aria-label={s.polishNoteToggle}
                          className="w-full text-[11px] px-2 py-1 rounded border border-[var(--line)] bg-[var(--bg)]" />
                        {/* Only when a sentence will actually be taken out (the server's cleanNote rule). */}
                        {noteDropped(polishNote) && <p className="text-[10px] text-[var(--fg-3)] mt-1 leading-snug" data-custom-polish-note-dropped>{s.polishNoteDropped}</p>}
                      </div>
                    )}
                  </>
                );
              })()}
              {/* Kort custom-polish-keep-history skiva 2: the proposals as a strip (newest first) +
                  Min version. A click shows it, and the design it was made from comes with it. */}
              {polishes.length > 0 && !polishBusy && !realBusy && (
                <div className="mt-2 flex items-stretch gap-1.5" data-custom-polish-toggle>
                  {/* Every AI picture stays (Calle 2026-11-12: only three fitted, the first was gone):
                      the strip scrolls, arrows step it when it overflows. Utkast stays put. */}
                  {polishStripOver && <button type="button" className="px-1 text-[13px] text-[var(--fg-2)] hover:text-[var(--fg)]" aria-label={s.polishStripPrev} title={s.polishStripPrev}
                    onClick={() => polishStripRef.current?.scrollBy({ left: -160, behavior: 'smooth' })} data-custom-polish-strip-prev>‹</button>}
                  <div ref={polishStripRef} className="flex items-stretch gap-1.5 overflow-x-auto min-w-0 flex-1 [scrollbar-width:none]" data-custom-polish-strip>
                  {polishes.map((p) => {
                    const on = aiVisible && polish?.id === p.id;
                    return (
                      <button key={p.id} type="button" data-custom-polish-pick={p.id} aria-pressed={on}
                        title={p.key !== designKey ? s.polishOlder : s.polishPick.replace('{0}', p.n)} aria-label={s.polishPick.replace('{0}', p.n)}
                        className={`relative shrink-0 rounded overflow-hidden border-2 ${on ? 'border-[var(--fg)]' : 'border-transparent opacity-80 hover:opacity-100'}`}
                        onClick={() => { setPickId(p.id); setShowAi(true); setViewOld(p.key !== designKey ? p.id : null); }}>
                        <img src={p.thumb} alt="" className="block h-12 w-auto max-w-none" />
                        <span className="absolute left-0.5 bottom-0.5 text-[10px] leading-none px-1 py-0.5 rounded bg-[var(--bg)] text-[var(--fg)]">{p.n}</span>
                        {p.warn && <span className="absolute right-0.5 top-0.5 text-[10px] leading-none px-0.5 rounded bg-[var(--bg)]" title={s.polishWarnTip} data-custom-polish-warn>⚠</span>}
                        {p.key !== designKey && <OlderBadge label={s.polishOlderBadge} />}
                      </button>
                    );
                  })}
                  </div>
                  {polishStripOver && <button type="button" className="px-1 text-[13px] text-[var(--fg-2)] hover:text-[var(--fg)]" aria-label={s.polishStripNext} title={s.polishStripNext}
                    onClick={() => polishStripRef.current?.scrollBy({ left: 160, behavior: 'smooth' })} data-custom-polish-strip-next>›</button>}
                  <button type="button" data-custom-polish-pick="mine" aria-pressed={!aiVisible} title={s.polishShowMineTip}
                    className={`shrink-0 px-2 rounded border text-[11px] ${!aiVisible ? 'border-[var(--fg)] text-[var(--fg)]' : 'border-[var(--line)] text-[var(--fg-2)]'}`}
                    onClick={() => { setShowAi(false); setViewOld(null); }}>{s.polishShowMine}</button>
                </div>
              )}
              {/* Kort custom-ai-colours-only-what-was-drawn: only when the shown AI picture coloured past what was drawn. */}
              {aiVisible && polish?.overflow?.length > 0 && !polishBusy && !realBusy && (
                <div className="mt-1.5 text-[11px] text-[var(--fg-2)] leading-snug" data-custom-polish-overflow>
                  <p>{s.polishOverflow.replace('{0}', polish.overflow.map((o) => o.name || s.polishOverflowPart).join(', '))}</p>
                  {polish.overflow.some((o) => o.canExact) && (
                    <button type="button" className="pl-btn pl-btn-sm pl-btn-line mt-1" disabled={aiBusy}
                      onClick={() => redoJustMyShape(polish.overflow.filter((o) => o.canExact).map((o) => o.zone))} data-custom-polish-overflow-redo>{s.polishOverflowRedo}</button>
                  )}
                </div>
              )}
              {/* Kort custom-polish-keep-history skiva 1: an edit after the finish hid the AI
                  picture without a word. Say so, and offer the way back as one undoable step. */}
              {polishMsg && !polishBusy && (
                <p className="mt-1.5 text-[11px] text-[var(--fg-2)] leading-snug" role="status" data-custom-polish-msg>{polishMsg}</p>
              )}
              {/* Kort custom-stale-ai-picture-says-so (ux-rond 2026-11-12b): the line that stood here sat below the
                  fold; the badge on the picture (tooltip = the same words) says it where the picture is chosen. */}
              {polish && polish.key === designKey && !polishOk && !polish.forced && (
                <div className="mt-1.5 text-[11px] text-[var(--fg-2)] leading-snug">
                  <p>{s.polishFrame}</p>
                  <button type="button" className="pl-btn pl-btn-sm pl-btn-line mt-1" data-custom-polish-show-anyway onClick={() => { const id = polish.id; setPolishes((list) => list.map((p) => (p.id === id ? { ...p, forced: true } : p))); setShowAi(true); }}>{s.polishShowAnyway}</button>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* Kort custom-save-means-four-things: this section is "into the catalogue" (the same
            act as the top bar's button); sending to the customer is its own section; the
            image and the recipe as files live behind ⋯. One word per outcome. */}
        <Section {...sec('save')} tour="studio-to-catalog" title={s.secSave} info={s.toCatalogInfo} hint={recipe.origin?.rowId && recipe.origin?.name ? s.productHintFrom.replace('{0}', recipe.origin.name)
          : recipe.origin?.name ? s.productHintPage.replace('{0}', [recipe.origin.name, recipe.origin.sku].filter(Boolean).join(' · ')) : s.productHint}>
          <div data-custom-save-product>
            <p className="text-[11px] text-[var(--fg-2)] mb-2 leading-snug" data-custom-saving-as>
              {customerName.trim()
                ? s.savingAs.replace('{0}', [recipe.origin?.name, customerName.trim()].filter(Boolean).join(' · '))
                : <button type="button" className="underline" onClick={() => { setOpenSecs((o) => ({ ...o, logo: true })); setTimeout(() => customerInputRef.current?.focus(), 60); }}>{s.customerWrite}</button>}
            </p>
            <button type="button" className="pl-btn pl-btn-sm pl-btn-acid w-full text-left" disabled={!recipe.photo || !customerName.trim()} onClick={createProposal} data-custom-proposal>
              {customerName.trim() ? s.proposalBtn.replace('{0}', customerName.trim()) : s.proposalBtnNoName}
            </button>
            <p className="mt-1 text-[11px] text-[var(--fg-3)] leading-snug">{s.proposalHint}</p>
            <button type="button" className="mt-2 underline text-[11px] text-[var(--fg-3)] disabled:opacity-50" disabled={!recipe.photo || !customerName.trim()} onClick={saveAsProduct} data-custom-save-mode={editingEdition ? 'update' : 'new'}>{editingEdition ? s.updateCatalog : s.toCatalog}</button>
            {editingEdition && !saved && <p className="mt-1 text-[11px] text-[var(--fg-3)] leading-snug" data-custom-editing-edition>{s.editingEdition}</p>}
            {polishes.length > 0 && (
              <p className="mt-1 text-[11px] text-[var(--fg-3)] leading-snug" data-custom-save-picked>{aiVisible ? s.savePickedAi.replace('{0}', polish.n) : s.savePickedMine}</p>
            )}
            {saved && (
              <div className="mt-2 text-[11px] text-[var(--fg-2)] leading-snug" data-custom-saved>
                <p className="mb-1">{(saved.updated ? s.updatedAs : s.savedAs).replace('{0}', saved.name).replace('{1}', saved.sku)}</p>
                <div className="flex gap-3">
                  <button type="button" className="underline" onClick={() => navigate(`${base}/`)}>{s.showInTable}</button>
                  <button type="button" className="underline" onClick={openCustomLine} data-custom-open-line>{s.showInCatalog}</button>
                </div>
              </div>
            )}
          </div>
          <div className="pb-4" />
        </Section>

      </aside>
      {/* Kort custom-send-is-a-presentation-page: the send dialog. Left = what the customer gets
          (the same component as the live page); right = the three choices and ONE button. */}
      {send && (
        <div className="fixed inset-0 z-[210] bg-black/60 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-label={s.sendTitle}
          onMouseDown={(e) => { if (e.target === e.currentTarget) setSend(null); }} onKeyDown={(e) => { if (e.key === 'Escape') setSend(null); }} data-custom-send>
          {/* Kort custom-share-dialog-shows-the-whole-page: wider and taller, and the preview is the page at its
              real width scaled to fit, so its line breaks are the customer's. */}
          <div className="w-full max-w-[min(1400px,96vw)] max-h-[94vh] overflow-auto rounded-lg bg-[var(--bg)] border border-[var(--line)] shadow-2xl flex flex-col md:flex-row">
            <div className="md:flex-1 min-w-0 h-[45vh] md:h-[min(92vh,980px)] overflow-auto rounded-t-lg md:rounded-l-lg md:rounded-tr-none" data-custom-send-preview>
              <ScaledPreview bg={pageLook(useCatalogPageStore.getState().documentStyles || {}, useProfileStore.getState()).paper}><PresentationView p={sendPresentation(sendPicture())} preview onEditTitle={() => { const el = titleRef.current; if (el) { el.focus(); el.select(); } }} /></ScaledPreview>
            </div>
            <div className="md:w-[300px] shrink-0 p-4 flex flex-col gap-3 text-[12px]">
              <div className="flex items-center">
                <p className="font-semibold text-[13px] text-[var(--fg)]">{s.sendTitle}</p>
                <button type="button" className="ml-auto text-[var(--fg-3)] hover:text-[var(--fg)] px-1" aria-label={s.close} onClick={() => setSend(null)}>✕</button>
              </div>
              {polishes.length > 0 && (
                <div data-custom-send-pick>
                  <p className="text-[11px] text-[var(--fg-3)] mb-1">{s.sendPicture}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {polishes.map((p) => (
                      <button key={p.id} type="button" aria-pressed={send.pick === p.id} data-custom-send-pick-id={p.id}
                        title={p.key !== designKey ? s.polishOlder : undefined}
                        className={`relative rounded overflow-hidden border-2 ${send.pick === p.id ? 'border-[var(--fg)]' : 'border-transparent opacity-80 hover:opacity-100'}`}
                        onClick={() => setSend((x) => ({ ...x, pick: p.id }))}>
                        <img src={p.thumb} alt="" className="block h-10 w-auto" />
                        <span className="absolute left-0.5 bottom-0.5 text-[10px] leading-none px-1 py-0.5 rounded bg-[var(--bg)] text-[var(--fg)]">{p.n}</span>
                        {p.key !== designKey && <OlderBadge label={s.polishOlderBadge} />}
                      </button>
                    ))}
                    <button type="button" aria-pressed={send.pick === 'draft'} data-custom-send-pick-id="draft"
                      className={`px-2 rounded border text-[11px] ${send.pick === 'draft' ? 'border-[var(--fg)] text-[var(--fg)]' : 'border-[var(--line)] text-[var(--fg-2)]'}`}
                      onClick={() => setSend((x) => ({ ...x, pick: 'draft' }))}>{s.polishShowMine}</button>
                  </div>
                  {/* Kort custom-stale-ai-picture-says-so: only when the newest AI picture is older than the design. */}
                  {polishes[0]?.key !== designKey && (
                    <p className="mt-1.5 text-[11px] text-[var(--fg-2)] leading-snug" data-custom-send-older>
                      {s.sendOlder}{' '}
                      <button type="button" className="underline hover:text-[var(--fg)]" disabled={polishBusy || realBusy || aiBusy}
                        onClick={() => { setSend(null); makeReal(); }} data-custom-send-older-redo>{s.sendOlderRedo}</button>
                    </p>
                  )}
                </div>
              )}
              {/* The same customer as in Kunden (one field, two places to type it): closing the
                  dialog to write it lost the message (ui-proffs 2026-11-12). */}
              <label className="block">
                <span className="block text-[11px] text-[var(--fg-3)] mb-1">{s.sendTo}</span>
                <input value={sendTo} onChange={(e) => { const v = e.target.value.slice(0, 80); setRecipe((r) => ({ ...r, sendTo: v })); }} placeholder={s.sendToPh} data-custom-send-to
                  className="w-full text-[12px] px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]" />
              </label>
              <label className="block">
                <span className="block text-[11px] text-[var(--fg-3)] mb-1">{s.sendTitleLabel}</span>
                <input ref={titleRef} value={sendTitle} placeholder={s.sendTitlePh} onChange={(e) => { const v = e.target.value.slice(0, 120); setRecipe((r) => ({ ...r, sendTitle: v })); }} data-custom-send-title
                  className="w-full text-[12px] px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]" />
              </label>
              <label className="block">
                <span className="block text-[11px] text-[var(--fg-3)] mb-1">{s.sendMessage}</span>
                <textarea value={recipe.sendMessage || ''} maxLength={400} rows={3} placeholder={s.sendMessagePh} data-custom-send-message
                  onChange={(e) => { const v = e.target.value.slice(0, 400); setRecipe((r) => ({ ...r, sendMessage: v || undefined })); }}
                  className="w-full text-[12px] px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] resize-none" />
              </label>
              {sendChoices.length > 0 && (
                <div data-custom-send-swatches>
                  <span className="block text-[11px] text-[var(--fg-3)] mb-1">{s.sendSwatchesLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {sendChoices.map((c) => {
                      const off = c.unnamed || c.hidden;
                      return (
                        <div key={c.zone} className={`flex items-center gap-1 max-w-full rounded-full border border-[var(--line)] pl-1.5 pr-0.5 py-0.5 text-[11px] ${off ? 'opacity-55' : ''}`}
                          data-custom-send-swatch={c.zone} data-unnamed={c.unnamed ? '' : undefined} data-off={c.hidden ? '' : undefined}>
                          <span className="w-3 h-3 rounded-full border border-[var(--line)] shrink-0" style={{ background: c.hex }} aria-hidden />
                          {renamingSwatch === c.zone ? (
                            <input autoFocus defaultValue={c.unnamed ? '' : c.name} placeholder={c.name} aria-label={s.sendSwatchRename} data-custom-send-swatch-rename
                              className="w-36 text-[11px] px-1 py-0 rounded border border-[var(--accent)] bg-[var(--bg)] text-[var(--fg)]"
                              onBlur={(e) => { const v = e.target.value.trim().slice(0, 60); if (v && v !== c.name) setZone(c.zone, { name: v }); setRenamingSwatch(null); }}
                              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setRenamingSwatch(null); } }} />
                          ) : c.zone === PRODUCT_ZONE.id ? (
                            <span className="truncate text-[var(--fg-2)]">{c.name}</span>
                          ) : (
                            <button type="button" className="truncate text-left text-[var(--fg-2)] hover:text-[var(--fg)] underline decoration-dotted underline-offset-2"
                              title={c.unnamed ? s.sendSwatchUnnamed : s.sendSwatchRename} onClick={() => setRenamingSwatch(c.zone)} data-custom-send-swatch-name>
                              {c.unnamed ? s.sendSwatchUnnamed : c.name}
                            </button>
                          )}
                          {c.material && !c.unnamed && <span className="text-[var(--fg-3)] truncate">· {c.material}</span>}
                          {!c.unnamed && (
                            <button type="button" className="w-5 h-5 shrink-0 rounded-full grid place-items-center text-[var(--fg-3)] hover:text-[var(--fg)] hover:bg-[var(--bg-2)]"
                              title={c.hidden ? s.sendSwatchOn : s.sendSwatchOff} aria-label={c.hidden ? s.sendSwatchOn : s.sendSwatchOff} aria-pressed={!c.hidden}
                              onClick={() => toggleSwatch(c.zone)} data-custom-send-swatch-toggle>
                              {c.hidden ? '+' : '×'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <label className="block">
                <span className="block text-[11px] text-[var(--fg-3)] mb-1">{s.sendDetailsLabel}</span>
                <textarea value={recipe.sendDetails || ''} maxLength={300} rows={2} placeholder={s.sendDetailsPh} data-custom-send-details
                  onChange={(e) => { const v = e.target.value.slice(0, 300); setRecipe((r) => ({ ...r, sendDetails: v || undefined })); }}
                  className="w-full text-[12px] px-2 py-1.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] resize-none" />
              </label>
              {/* Kort custom-share-dialog-icons (Calle 2026-11-12: "låt ikoner tala för sig själva"): the reply
                  address is the link you click to change it; one button; the rest are icons with tooltips. */}
              <div className="text-[11px] text-[var(--fg-3)] -mt-1 flex items-center gap-1 min-w-0" data-custom-send-reply-to>
                <span className="shrink-0">{s.sendReplyTo}</span>
                {editReply ? (
                  <input autoFocus type="email" defaultValue={replyTo} placeholder="namn@foretag.se" data-custom-send-reply-input
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setEditReply(false); } }}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v !== replyTo) { const ps = useProfileStore.getState(); if (contactOf(ps.contacts, 'sales')) ps.setFieldByUser('contacts', withContact(ps.contacts, 'sales', { email: v })); else ps.setFieldByUser('email', v); } setEditReply(false); }}
                    className="flex-1 min-w-0 text-[11px] px-1.5 py-0.5 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]" />
                ) : (
                  <button type="button" className="min-w-0 truncate underline decoration-dotted underline-offset-2 text-[var(--fg-2)] hover:text-[var(--fg)]" title={s.sendReplyEdit}
                    onClick={() => setEditReply(true)} data-custom-send-reply-edit>{replyTo || s.sendReplyNone}</button>
                )}
              </div>
              <button type="button" className="pl-btn pl-btn-acid w-full" disabled={send.state === 'busy' || !sendPicture()} onClick={publishSend} data-custom-send-publish>
                {send.state === 'busy' ? s.sendBusy : isDemo ? s.sendSignup : send.copied ? s.sendCopiedShort : send.id && sendSig !== send.sig ? s.sendUpdate : s.sendCopy}
              </button>
              <div className="flex items-center gap-0.5 -mt-1 text-[var(--fg-2)]" data-custom-send-icons>
                {send.url && <IconBtn label={s.sendMailOpen} onClick={mailOpen} data="data-custom-send-mail-open"><path d="M3 5.5h14v9H3z" /><path d="M3.5 6l6.5 5 6.5-5" /></IconBtn>}
                {canShare && <IconBtn label={s.sendFileShare} onClick={sharePicked} data="data-custom-send-share"><path d="M10 3v10M6.5 6.5L10 3l3.5 3.5M5 10v6.5h10V10" /></IconBtn>}
                <IconBtn label={s.sendFileCopy} onClick={copyPicked} data="data-custom-send-copy"><rect x="7" y="7" width="10" height="10" rx="1.5" /><path d="M13 7V4.5A1.5 1.5 0 0011.5 3h-7A1.5 1.5 0 003 4.5v7A1.5 1.5 0 004.5 13H7" /></IconBtn>
                <IconBtn label={s.sendFileJpg} onClick={jpgPicked} data="data-custom-send-jpg"><path d="M10 3v10M6 9l4 4 4-4M4 16.5h12" /></IconBtn>
                {send.url && send.state !== 'busy' && <TryLinkQr url={send.url} s={s} compact />}
                {send.url && send.state !== 'busy' && (
                  <a href={send.url} target="_blank" rel="noopener noreferrer" title={s.sendOpen} aria-label={s.sendOpen} className="p-1.5 rounded hover:bg-[var(--bg-2)] hover:text-[var(--fg)]" data-custom-send-open>
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 3h6v6M17 3l-8 8M15 12v4.5H3.5V5H8" /></svg>
                  </a>
                )}
                {send.opens != null && (
                  <span className="ml-auto flex items-center gap-1 text-[11px] text-[var(--fg-3)] tabular-nums" title={s.sendOpens.replace('{0}', send.opens)} data-custom-send-opens><Eye size={14} />{send.opens}</span>
                )}
              </div>
              {send.note && <p className="text-[11px] text-[var(--fg-2)]" role="status">{send.note}</p>}
              {send.state === 'failed' && <p className="text-[11px] text-red-500" role="status">{s.sendFailed}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
