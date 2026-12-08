import { useState, useRef, useEffect } from 'react';
import { FONT_WEIGHTS } from '../../hooks/useGoogleFonts';
import { resizeImage } from '../../utils/resizeImage';
import FontPicker from './FontPicker';
import ColorField from './ColorField';
import { PANEL_BAR_H } from './PanelEdge';
import { TOOLBAR_CONTROL_H } from '../../lib/chromeMetrics';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { useT } from '../../i18n/useI18n';

// Auto-seeded front/back page elements carry a _source linking them to a
// profile / Brand Kit field (set when the user ticks the box in the Content
// panel). Friendly labels so the editor can surface "this text is linked to X"
// instead of leaving users to wonder why the title behaves specially.
const SOURCE_LABELS = {
  brandName: 'Brand name',
  companyName: 'Company name',
  companyAddress: 'Address',
  websiteUrl: 'Website',
  email: 'E-mail',
  instagram: 'Instagram',
  facebook: 'Facebook',
  twitter: 'X (Twitter)',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  pinterest: 'Pinterest',
  brandLogo: 'Logo',
  _cta_headline: 'CTA headline',
  _cta_body: 'CTA text',
};

// Direction B (Instrument) toolbar — dark chrome. Repaint only: every prop,
// handler and conditional is preserved verbatim from the prior light version.
// The element-editing cluster (font/shape/align/layer/bg) is transitional —
// Phase 4 relocates it into the right Inspector.
const divider = <div style={{ width: 1, height: 20, background: 'var(--rule)', margin: '0 4px', flexShrink: 0 }} />;
const lbl = { fontSize: 10, color: 'var(--fg-3)', whiteSpace: 'nowrap' };
const numInput = { width: 48, padding: '3px 5px', background: 'transparent', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontSize: 11, outline: 'none', fontFamily: 'var(--mono)' };

function IconBtn({ active, danger, disabled, title, onClick, children, style }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="pl-iconbtn"
      style={{
        width: 28,
        height: 28,
        color: disabled ? 'var(--fg-4)' : danger ? 'var(--bad)' : active ? 'var(--accent)' : 'var(--fg-2)',
        background: active ? 'rgba(212,237,31,0.1)' : 'transparent',
        cursor: disabled ? 'default' : 'pointer',
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// All zoom/fit controls collapsed behind one magnifying-glass button to save
// horizontal room in the top bar (for the insert/create cluster). Opens a
// popover with −/+/slider, quick presets and Fit width / Fit page.
function ZoomControl({ zoom, onZoomIn, onZoomOut, onSetZoom, fitWidth, fitPage, spacingMode, onToggleSpacing }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const t = useT();
  const pct = Math.round(zoom * 100);
  const item = { display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', fontSize: 9, background: 'transparent', border: 0, color: 'var(--fg-2)', cursor: 'pointer' };
  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button onClick={() => setOpen((o) => !o)} title="Zoom" data-view-menu-trigger className="pl-iconbtn pl-mono"
        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', width: 'auto', height: 28, background: open ? 'var(--bg-3)' : 'transparent', border: 0, borderRadius: 0, color: 'var(--fg-2)', cursor: 'pointer', fontSize: 11 }}>
        <span style={{ minWidth: 30, textAlign: 'right' }}>{pct}%</span>
        <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {open && (
        <div className="pl-mono" style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 60, width: 210, background: 'var(--bg-2)', border: '1px solid var(--rule)', boxShadow: '0 12px 28px rgba(0,0,0,0.4)', padding: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 4px 8px' }}>
            <IconBtn onClick={onZoomOut} title={t('tbZoomOut')}>&minus;</IconBtn>
            <input type="range" min={25} max={300} value={pct} onChange={(e) => onSetZoom(Number(e.target.value) / 100)} style={{ flex: 1, accentColor: 'var(--accent)' }} />
            <IconBtn onClick={onZoomIn} title={t('tbZoomIn')}>+</IconBtn>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, padding: '0 4px 8px' }}>
            {[50, 100, 150, 200].map((p) => (
              <button key={p} onClick={() => onSetZoom(p / 100)} className="pl-mono"
                style={{ flex: 1, fontSize: 10, padding: '4px 0', background: pct === p ? 'var(--accent)' : 'transparent', color: pct === p ? 'var(--bg)' : 'var(--fg-3)', border: '1px solid var(--rule-2)', cursor: 'pointer' }}>{p}</button>
            ))}
          </div>
          <div style={{ borderTop: '1px solid var(--rule)' }}>
            <button onClick={() => { fitWidth(); setOpen(false); }} className="pl-mono pl-caps" style={item}>{t('tbFitWidth')}</button>
            <button onClick={() => { fitPage(); setOpen(false); }} className="pl-mono pl-caps" style={item}>{t('tbFitPage')}</button>
          </div>
          {/* Visningsval samlade här (dom 2026-11-30): marginal-ikonen bodde
              förut ensam längst till höger i raden. */}
          {onToggleSpacing && (
            <label data-view-spacing style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', fontSize: 11, color: 'var(--fg-2)', borderTop: '1px solid var(--rule)', cursor: 'pointer' }}>
              {t('tbShowSpacing')}
              <input type="checkbox" checked={!!spacingMode} onChange={onToggleSpacing} />
            </label>
          )}
        </div>
      )}
    </div>
  );
}

// Modeless "+ Add" — insert a free object (text / shape / line / image) onto
// the page currently in view. Always available (no edit mode to enter); the
// object lands selected so the user can drag/style it immediately. Collected
// behind one button to keep the top bar tight.
function AddMenu({ onInsert, onPickImage }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  // Bilderna en butiksimport hittade och som ännu inte besvarats. Raden bodde i
  // vänstermenyns Resurser till 2026-11-30 (kort insp-insert-from-library):
  // + Add är nu enda stället där något läggs till, så den bor här. Samma event
  // som tipskortet, så båda öppnar EN ruta (CatalogPage monterar den).
  const siteCandidates = useUiPrefsStore((s) => s.siteImageCandidates);
  const siteImageCount = siteCandidates?.images?.length || 0;
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  // Bild → tre dörrar (bibliotek / ladda upp / URL) när värden erbjuder dem.
  // Utan `onPickImage` faller den tillbaka på den gamla filväljaren, så inget
  // anrop någon annanstans kan gå sönder av den här ändringen.
  const pickImage = () => {
    if (onPickImage) { onPickImage(); return; }
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0]; if (!file) return;
      const { dataUrl, width, height } = await resizeImage(file);
      const scale = Math.min(280 / width, 280 / height, 1);
      onInsert('image', { src: dataUrl, width: Math.round(width * scale), height: Math.round(height * scale) });
    };
    input.click();
  };
  // data-add-item är testets fäste. Etiketten är copy och kan bli en
  // hover-titel i morgon — det var precis så smoke-sviten blev röd 2026-08-27.
  const Row = ({ id, label, path, fn }) => (
    <button onClick={() => { fn(); setOpen(false); }} className="pl-mono"
      data-add-item={id}
      style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', padding: '7px 10px', fontSize: 11, background: 'transparent', border: 0, color: 'var(--fg-2)', cursor: 'pointer' }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--fg-3)', flexShrink: 0 }}>{path}</svg>
      {label}
    </button>
  );
  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button onClick={() => setOpen((o) => !o)} title={t('tbAddTitle')} data-add-menu-trigger className="pl-iconbtn"
        style={{ display: 'flex', alignItems: 'center', gap: 6, width: 'auto', height: TOOLBAR_CONTROL_H, padding: '0 10px', background: open ? 'var(--bg-3)' : 'transparent', border: 0, borderRadius: 0, color: 'var(--fg-2)', cursor: 'pointer', fontSize: 12, fontWeight: 400 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        {t('tbAdd')}
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 60, width: 220, background: 'var(--bg-2)', border: '1px solid var(--rule)', boxShadow: '0 12px 28px rgba(0,0,0,0.4)', padding: 4 }}>
          <Row id="text" label={t('tbAddText')} path={<><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></>} fn={() => onInsert('text')} />
          <Row id="square" label={t('tbAddSquare')} path={<rect x="4" y="4" width="16" height="16" rx="1" />} fn={() => onInsert('square')} />
          <Row id="circle" label={t('tbAddCircle')} path={<circle cx="12" cy="12" r="8" />} fn={() => onInsert('circle')} />
          <Row id="line" label={t('tbAddLine')} path={<line x1="4" y1="12" x2="20" y2="12" />} fn={() => onInsert('line')} />
          <Row id="image" label={t('tbAddImage')} path={<><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></>} fn={pickImage} />
          {siteImageCount > 0 && (
            <button onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent('produlog:open-site-images')); }} className="pl-mono"
              data-site-images-entry
              style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', padding: '7px 10px', fontSize: 11, background: 'transparent', border: 0, borderTop: '1px solid var(--rule)', color: 'var(--fg-2)', cursor: 'pointer' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--fg-3)', flexShrink: 0 }}><path d="M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 13h6" /></svg>
              {t('siteImagesEntry').replace('{n}', String(siteImageCount)).replace('{host}', siteCandidates?.host || t('siteImagesYourSite'))}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Catalog language switcher (Fas 3 translation). A globe pill listing the
// source language + every translated variant. Picking one sets ds.catalogLang,
// which projects the rows so translated columns render in their base column's
// place. Only rendered when >1 language exists.
function LangSwitcher({ langs, active, onSet, notice }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const current = langs.find((l) => l.code === active) || langs[0];
  const warn = 'var(--warn, #ff8a5c)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button onClick={() => setOpen((o) => !o)} title="Catalog language" className="pl-mono"
        style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 9px', background: open ? 'var(--bg-3)' : 'transparent', border: '1px solid ' + (notice ? warn : active ? 'var(--accent)' : 'var(--rule-2)'), color: notice ? warn : active ? 'var(--accent)' : 'var(--fg-2)', cursor: 'pointer', fontSize: 11 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z" /></svg>
        <span style={{ maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current.label}</span>
        {notice && <span title={notice.note} style={{ color: warn, fontSize: 12, lineHeight: 1 }}>⚠︎</span>}
        <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {open && (
        <div className="pl-mono" style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 60, minWidth: 150, background: 'var(--bg-2)', border: '1px solid var(--rule)', boxShadow: '0 12px 28px rgba(0,0,0,0.4)', padding: 4 }}>
          {langs.map((l) => (
            <button key={l.code || 'base'} onClick={() => { onSet?.(l.code); setOpen(false); }} className="pl-mono"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', textAlign: 'left', padding: '7px 10px', fontSize: 11, background: 'transparent', border: 0, color: l.code === active ? 'var(--accent)' : 'var(--fg-2)', cursor: 'pointer' }}>
              {l.label}{l.code === active && <span>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
      {/* F6: the picked language projects onto its base column's slot — when that
          column isn't rendered here, the switch is silent. Say so, and offer the
          one-click fix (reveal the base column) instead of leaving the user
          staring at an unchanged page (cowork 2026-08-18 F6). */}
      {notice && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 }}>
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{notice.note}</span>
          <button onClick={notice.onReveal} className="pl-mono" style={{ flexShrink: 0, height: 24, padding: '0 8px', fontSize: 10, background: 'transparent', border: '1px solid ' + warn, color: warn, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            {notice.revealLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export default function PreviewToolbar({
  zoom,
  // Katalogens urval (Products · Product info), ToolbarContent.jsx. Står före
  // + Add: urvalet används oftare än att lägga ett fritt objekt (Calle 2026-11-30).
  contentSlot,
  onInsertElement,
  onPickImage,
  onZoomIn,
  onZoomOut,
  onSetZoom,
  containerRef,
  pageWidthPx,
  pageHeightPx,
  pageInfo: _pageInfo,
  // Undo/Redo
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  // Editing props
  editingPageId,
  onDoneEditing,
  selectedElement,
  selectedCount,
  onEditSource,
  onEditText,
  onAddText,
  onAddShape,
  onAddImage,
  onDelete,
  onUpdateElement,
  onAlignToPage,
  onLayerAction,
  pageType,
  onSetBackground,
  backgroundImage,
  onClearBackground,
  bgEditMode,
  onEnterBgEdit,
  onExitBgEdit,
  bgOpacity,
  onBgOpacityChange,
  bgScale = 1,
  onBgScaleChange,
  bgFit = 'cover',
  onBgFitChange,
  onRecenterBg,
  showGrid,
  onToggleGrid,
  spacingMode,
  onToggleSpacing,
  catalogLangs,
  activeLang,
  onSetLang,
  langNotice,
}) {
  const t = useT();
  function fitWidth() {
    if (!containerRef?.current) return;
    const w = containerRef.current.clientWidth - 64;
    onSetZoom(w / pageWidthPx);
  }

  function fitPage() {
    if (!containerRef?.current) return;
    const w = containerRef.current.clientWidth - 64;
    const h = containerRef.current.clientHeight - 64;
    onSetZoom(Math.min(w / pageWidthPx, h / pageHeightPx));
  }

  async function handleAddImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const { dataUrl, width, height } = await resizeImage(file);
      const scale = Math.min(300 / width, 300 / height, 1);
      onAddImage({
        src: dataUrl,
        width: Math.round(width * scale),
        height: Math.round(height * scale),
      });
    };
    input.click();
  }

  const isText = selectedElement?.type === 'text';
  const isShape = selectedElement?.type === 'shape';
  const isImage = selectedElement?.type === 'image';
  const hasSelection = !!selectedElement || selectedCount > 0;
  const selectionType = isText ? 'text' : isShape ? 'shape' : isImage ? 'image' : (selectedCount > 1 ? 'multi' : null);

  return (
    <div
      className="pl-root"
      style={{
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        // Samma höjd som panelrubrikernas bar (PAGES · CATALOG · SELECTION), så
        // hela översta raden läser som EN linje tvärs över editorn. Mätt
        // 2026-08-27: toolbaren var 44 px, baren 33. Knapparna är 28 px och
        // ryms; vid radbrytning på smala skärmar växer minHeight, den klipper
        // aldrig.
        padding: '0 12px',
        minHeight: PANEL_BAR_H,
        boxSizing: 'border-box',
        userSelect: 'none',
        position: 'relative',
        zIndex: 40,
        borderBottom: '1px solid ' + (hasSelection && editingPageId ? 'var(--accent)' : 'var(--rule)'),
        background: hasSelection && editingPageId ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)',
        color: 'var(--fg)',
        transition: 'background 0.15s, border-color 0.15s',
      }}
    >

      {/* Raden läser (dom 2026-11-30): Filter (vad som är med) · Design (hur
          det ser ut) | + Add | ångra … zoom. Zoomen och visningsvalen står
          längst till höger; "Page 1 of 4" togs bort (sidremsan visar sidan). */}
      {contentSlot}

      {/* Insert (modeless) — add a free object onto the page in view */}
      {onInsertElement && (<>{divider}<AddMenu onInsert={onInsertElement} onPickImage={onPickImage} /></>)}

      {/* Undo/Redo */}
      {divider}
      <IconBtn onClick={onUndo} disabled={!canUndo} title={t('tbUndo')}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="1 4 1 10 7 10" />
          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
        </svg>
      </IconBtn>
      <IconBtn onClick={onRedo} disabled={!canRedo} title={t('tbRedo')}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" />
        </svg>
      </IconBtn>

      {/* Editing controls */}
      {editingPageId && (
        <>
          {divider}
          <button
            onClick={onDoneEditing}
            className="pl-btn pl-btn-acid pl-btn-caps"
            style={{ fontSize: 10, padding: '6px 14px' }}
          >
            {t('tbDone')}
          </button>
          {hasSelection && selectionType && (
            <SelectionChip type={selectionType} count={selectedCount} />
          )}
          <IconBtn onClick={onAddText} title={t('tbAddTextTitle')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>
          </IconBtn>
          <ShapeMenu onAddShape={onAddShape} />
          <IconBtn onClick={handleAddImage} title={t('tbAddImageTitle')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
          </IconBtn>

          {pageType === 'front' && (
            <IconBtn
              title={t('tbSetBg')}
             
              onClick={async () => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/*';
                input.onchange = async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const { dataUrl, width, height } = await resizeImage(file, 1600);
                  onSetBackground(dataUrl, width, height);
                };
                input.click();
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 15l4-4a2 2 0 0 1 2.8 0L14 15" /><path d="M14 13l1-1a2 2 0 0 1 2.8 0L21 15" /></svg>
            </IconBtn>
          )}

          {/* Reposition/crop the background — explicit button (replaces the old
              accidental double-click gesture). */}
          {pageType === 'front' && backgroundImage && !bgEditMode && (
            <IconBtn onClick={onEnterBgEdit} title={t('tbRepositionBg')} active style={{ border: '1px solid var(--accent)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" /></svg>
            </IconBtn>
          )}
          {pageType === 'front' && backgroundImage && !bgEditMode && (
            <IconBtn onClick={onClearBackground} danger title={t('tbRemoveBg')} style={{ border: '1px solid var(--bad)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="3" x2="21" y2="21" /></svg>
            </IconBtn>
          )}

          {/* Grid toggle */}
          <IconBtn onClick={onToggleGrid} active={showGrid} title={showGrid ? 'Hide grid' : 'Show grid'} style={{ border: '1px solid ' + (showGrid ? 'var(--accent)' : 'var(--rule-2)') }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" />
              <line x1="3" y1="9" x2="21" y2="9" />
              <line x1="3" y1="15" x2="21" y2="15" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <line x1="15" y1="3" x2="15" y2="21" />
            </svg>
          </IconBtn>

          {/* Linked-source chip — auto-seeded front/back elements are linked to
              a Brand Kit / profile field. */}
          {selectedElement?._source && (
            <>
              <button
                onClick={onEditSource}
                title="This text is linked to your Brand Kit. Click to edit the source."
                className="pl-mono"
                style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px', border: '1px solid var(--accent)', background: 'rgba(212,237,31,0.08)', color: 'var(--accent)', fontSize: 11, cursor: 'pointer' }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                {SOURCE_LABELS[selectedElement._source] || 'Linked'}
                <span>↗</span>
              </button>
              {divider}
            </>
          )}

          {/* Edit text — explicit way to change WHAT the text says. */}
          {selectedElement?.type === 'text' && (
            <button
              onClick={onEditText}
              title="Edit the text content (or double-click the text)"
              className="pl-mono"
              style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', fontSize: 11, cursor: 'pointer' }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" /><path d="M9 20h6" /><path d="M12 4v16" /></svg>
              Edit text
            </button>
          )}

          {(selectedElement || selectedCount > 0) && (
            <IconBtn onClick={onDelete} danger title={`Delete${selectedCount > 1 ? ` (${selectedCount})` : ''}`} style={{ border: '1px solid var(--bad)' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
            </IconBtn>
          )}

          {/* Element opacity */}
          {selectedElement && (
            <>
              {divider}
              <span style={lbl}>{t('tbOpacity')}</span>
              <input
                type="range" min={0} max={100}
                value={Math.round((selectedElement.opacity ?? 1) * 100)}
                onChange={(e) => onUpdateElement({ opacity: Number(e.target.value) / 100 })}
                style={{ width: 64, accentColor: 'var(--accent)' }}
              />
              <span style={{ ...lbl, width: 28 }}>{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
            </>
          )}

          {/* Align to page */}
          {selectedElement && onAlignToPage && (
            <>
              {divider}
              <div style={{ display: 'flex', gap: 2 }}>
                {[
                  { dir: 'left', title: 'Align left', path: 'M4 2v20M8 6h12M8 12h8M8 18h12' },
                  { dir: 'center-h', title: 'Center horizontally', path: 'M12 2v20M6 6h12M8 12h8M6 18h12' },
                  { dir: 'right', title: 'Align right', path: 'M20 2v20M4 6h12M8 12h8M4 18h12' },
                  { dir: 'top', title: 'Align top', path: 'M2 4h20M6 8v12M12 8v8M18 8v12' },
                  { dir: 'center-v', title: 'Center vertically', path: 'M2 12h20M6 6v12M12 8v8M18 6v12' },
                  { dir: 'bottom', title: 'Align bottom', path: 'M2 20h20M6 4v12M12 8v8M18 4v12' },
                ].map(({ dir, title, path }) => (
                  <button
                    key={dir}
                    onClick={() => onAlignToPage(dir)}
                    title={title}
                    className="pl-iconbtn"
                    style={{ width: 24, height: 24, color: 'var(--fg-3)' }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={path} />
                    </svg>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Layer ordering */}
          {selectedElement && selectedCount === 1 && onLayerAction && (
            <>
              {divider}
              <div style={{ display: 'flex', gap: 2 }}>
                {[
                  { action: 'sendToBack', title: 'Flytta längst bak', path: 'M3 21h18M3 17h18M3 9h18M3 5h8' },
                  { action: 'moveBack', title: 'Flytta bak', path: 'M3 17h18M3 13h18M3 5h10' },
                  { action: 'moveForward', title: 'Flytta fram', path: 'M3 17h10M3 9h18M3 5h18' },
                  { action: 'bringToFront', title: 'Flytta längst fram', path: 'M3 21h8M3 9h18M3 5h18M3 1h18' },
                ].map(({ action, title, path }) => (
                  <button
                    key={action}
                    onClick={() => onLayerAction(action)}
                    title={title}
                    className="pl-iconbtn"
                    style={{ width: 24, height: 24, color: 'var(--fg-3)' }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={path} />
                    </svg>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Background edit mode */}
          {bgEditMode && (
            <>
              {divider}
              <span className="pl-mono" style={{ fontSize: 11, color: 'var(--accent)' }}>{t('tbEditingBg')}</span>

              {/* Fill (cover) vs Fit (contain) */}
              <div className="pl-segmented">
                <button onClick={() => onBgFitChange?.('cover')} className={bgFit === 'cover' ? 'active' : ''} title={t('tbBgFillTitle')}>{t('tbBgFill')}</button>
                <button onClick={() => onBgFitChange?.('contain')} className={bgFit === 'contain' ? 'active' : ''} title={t('tbBgFitTitle')}>{t('tbBgFit')}</button>
              </div>

              {/* Zoom */}
              <span style={lbl}>{t('tbZoom')}</span>
              <input
                type="range" min={50} max={300}
                value={Math.round(bgScale * 100)}
                onChange={(e) => onBgScaleChange?.(Number(e.target.value) / 100)}
                style={{ width: 80, accentColor: 'var(--accent)' }}
                title="Zoom the background image"
              />
              <span style={{ ...lbl, width: 32 }}>{Math.round(bgScale * 100)}%</span>

              {/* Opacity */}
              <span style={lbl}>{t('tbOpacity')}</span>
              <input
                type="range" min={0} max={100}
                value={Math.round((bgOpacity ?? 1) * 100)}
                onChange={(e) => onBgOpacityChange(Number(e.target.value) / 100)}
                style={{ width: 64, accentColor: 'var(--accent)' }}
              />
              <span style={{ ...lbl, width: 28 }}>{Math.round((bgOpacity ?? 1) * 100)}%</span>

              <button onClick={onRecenterBg} className="pl-mono" style={{ fontSize: 11, padding: '4px 10px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' }} title={t('tbRecenterTitle')}>
                {t('tbRecenter')}
              </button>
              <button onClick={onExitBgEdit} className="pl-btn pl-btn-acid" style={{ fontSize: 11, padding: '4px 12px' }}>
                {t('tbDone')}
              </button>
            </>
          )}

          {/* Text formatting */}
          {isText && (
            <>
              {divider}
              <FontPicker
                value={selectedElement.fontFamily || 'Arial'}
                onChange={(v) => onUpdateElement({ fontFamily: v })}
                previewText={selectedElement.content}
              />
              <input
                type="number" min={8} max={120}
                value={selectedElement.fontSize || 16}
                onChange={(e) => onUpdateElement({ fontSize: Number(e.target.value) })}
                style={numInput}
              />
              <select
                value={selectedElement.fontWeight || 400}
                onChange={(e) => onUpdateElement({ fontWeight: Number(e.target.value) })}
                style={{ ...numInput, width: 'auto', fontFamily: selectedElement.fontFamily, fontWeight: selectedElement.fontWeight || 400 }}
              >
                {FONT_WEIGHTS.map((w) => (
                  <option key={w.value} value={w.value} style={{ fontWeight: w.value }}>
                    {t(`fw${w.value}`)}
                  </option>
                ))}
              </select>
              <button
                onClick={() => onUpdateElement({ fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic' })}
                style={{ fontStyle: 'italic', fontSize: 12, padding: '3px 8px', border: '1px solid ' + (selectedElement.fontStyle === 'italic' ? 'var(--accent)' : 'var(--rule-2)'), background: selectedElement.fontStyle === 'italic' ? 'rgba(212,237,31,0.1)' : 'transparent', color: selectedElement.fontStyle === 'italic' ? 'var(--accent)' : 'var(--fg-2)', cursor: 'pointer' }}
              >I</button>
              <ColorField value={selectedElement.color || '#000000'} onChange={(hex) => onUpdateElement({ color: hex })} title="Text color" />

              {divider}

              {/* Line height */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Line height">
                <svg width="14" height="14" style={{ color: 'var(--fg-4)', flexShrink: 0 }} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
                </svg>
                <input
                  type="number" min={0.5} max={4} step={0.1}
                  value={selectedElement.lineHeight ?? 1.4}
                  onChange={(e) => onUpdateElement({ lineHeight: Number(e.target.value) })}
                  style={numInput}
                />
              </div>

              {/* Letter spacing */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Letter spacing (px)">
                <svg width="14" height="14" style={{ color: 'var(--fg-4)', flexShrink: 0 }} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                </svg>
                <input
                  type="number" min={-5} max={20} step={0.5}
                  value={selectedElement.letterSpacing ?? 0}
                  onChange={(e) => onUpdateElement({ letterSpacing: Number(e.target.value) })}
                  style={numInput}
                />
              </div>
            </>
          )}

          {/* Shape properties */}
          {isShape && (
            <>
              {divider}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Fill color">
                <span style={lbl}>Fill</span>
                <ColorField value={selectedElement.fill || '#3B82F6'} onChange={(hex) => onUpdateElement({ fill: hex })} title="Fill color" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Border color">
                <span style={lbl}>Border</span>
                <ColorField value={selectedElement.stroke || '#000000'} onChange={(hex) => onUpdateElement({ stroke: hex })} title="Border color" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Border width">
                <input
                  type="number" min={0} max={20} step={1}
                  value={selectedElement.strokeWidth ?? 0}
                  onChange={(e) => onUpdateElement({ strokeWidth: Number(e.target.value) })}
                  style={{ ...numInput, width: 40 }}
                />
                <span style={lbl}>px</span>
              </div>
              {selectedElement.shape === 'rectangle' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Corner radius">
                  <span style={lbl}>Radius</span>
                  <input
                    type="number" min={0} max={100} step={1}
                    value={selectedElement.borderRadius ?? 0}
                    onChange={(e) => onUpdateElement({ borderRadius: Number(e.target.value) })}
                    style={{ ...numInput, width: 40 }}
                  />
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Spacer + page info */}
      <div style={{ flex: 1 }} />


      {/* Language switcher — appears only when translated variant columns exist.
          Picks WHICH language the catalog renders (base column ↔ its variant). */}
      {!editingPageId && Array.isArray(catalogLangs) && catalogLangs.length > 1 && (
        <LangSwitcher langs={catalogLangs} active={activeLang || ''} onSet={onSetLang} notice={langNotice} />
      )}

      <ZoomControl zoom={zoom} onZoomIn={onZoomIn} onZoomOut={onZoomOut} onSetZoom={onSetZoom} fitWidth={fitWidth} fitPage={fitPage}
        spacingMode={spacingMode} onToggleSpacing={!editingPageId ? onToggleSpacing : undefined} />

      {/* Present + Export moved to the top app bar (EditorAppBar) — they used
          to be duplicated here. The preview toolbar keeps only canvas tools
          (zoom, page nav, spacing guides). */}
    </div>
  );
}

function SelectionChip({ type, count }) {
  const t = useT();
  const TYPE_META = {
    text: { label: 'Text', icon: 'M4 7V4h16v3M9 20h6M12 4v16' },
    shape: { label: 'Shape', icon: 'M3 3h18v18H3z' },
    image: { label: 'Image', icon: 'M3 3h18v18H3zM8.5 8.5v.01M21 15l-5-5L5 21' },
    multi: { label: '', icon: 'M9 3h6v6H9zM15 9h6v6h-6zM3 15h6v6H3z' },
  };
  const meta = TYPE_META[type];
  if (!meta) return null;
  const label = type === 'multi' ? t('tbSelected', count) : t({ text: 'tbEditingText', shape: 'tbEditingShape', image: 'tbEditingImage' }[type]);
  return (
    <span className="pl-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--accent)', background: 'rgba(212,237,31,0.08)', border: '1px solid var(--accent)', padding: '4px 9px' }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={meta.icon} />
      </svg>
      {label}
    </span>
  );
}

const SHAPES = [
  { key: 'rectangle', label: 'Rectangle', preview: <rect x="2" y="2" width="20" height="20" rx="2" /> },
  { key: 'circle', label: 'Circle', preview: <circle cx="12" cy="12" r="10" /> },
  { key: 'triangle', label: 'Triangle', preview: <polygon points="12,2 22,22 2,22" /> },
  { key: 'diamond', label: 'Diamond', preview: <polygon points="12,2 22,12 12,22 2,12" /> },
  { key: 'pentagon', label: 'Pentagon', preview: <polygon points="12,2 22,9 19,22 5,22 2,9" /> },
  { key: 'hexagon', label: 'Hexagon', preview: <polygon points="6,2 18,2 23,12 18,22 6,22 1,12" /> },
  { key: 'star', label: 'Star', preview: <polygon points="12,2 14.5,9 22,9 16,14 18,22 12,17.5 6,22 8,14 2,9 9.5,9" /> },
  { key: 'arrow', label: 'Arrow', preview: <polygon points="12,2 20,10 15,10 15,22 9,22 9,10 4,10" /> },
  { key: 'heart', label: 'Heart', preview: <path d="M12,21 C8,17 2,13 2,8 C2,4 5,2 8,2 C9.5,2 11,3 12,5 C13,3 14.5,2 16,2 C19,2 22,4 22,8 C22,13 16,17 12,21 Z" /> },
  { key: 'cross', label: 'Cross', preview: <polygon points="8,2 16,2 16,8 22,8 22,16 16,16 16,22 8,22 8,16 2,16 2,8 8,8" /> },
];

function ShapeMenu({ onAddShape }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <IconBtn onClick={() => setOpen(!open)} title="Add Shape">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
        </svg>
      </IconBtn>

      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 4, zIndex: 50, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', padding: 8, width: 208 }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', padding: '0 4px 6px' }}>Shapes</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
            {SHAPES.map(({ key, label, preview }) => (
              <button
                key={key}
                onClick={() => { onAddShape(key); setOpen(false); }}
                className="pl-iconbtn"
                style={{ width: 36, height: 36 }}
                title={label}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--rule-3)" stroke="var(--fg-2)" strokeWidth="1.5" strokeLinejoin="round">
                  {preview}
                </svg>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
