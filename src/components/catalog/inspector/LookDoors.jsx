import { useState, useEffect, useRef } from 'react';
import LayoutModeToggle from '../LayoutModeToggle';
import SizeControls from '../SizeControls';
import MasterElementsPanel from '../MasterElementsPanel';
import DocumentStylePanel from '../DocumentStylePanel';
import TemplatePickerPanel from '../TemplatePickerPanel';
import BrandLogoPanel from '../BrandLogoPanel';
import BrandColorsPanel from '../BrandColorsPanel';
import BrandKit from '../BrandKit';
import PaletteLibrary from '../PaletteLibrary';
import TextScaleRow from './TextScaleRow';
import RegiButtons from './RegiButtons';
import ColourDoor from './ColourDoor';
import { ChromeSlider, ChromeSeg } from '../panelControls';
import { normalizeLayout } from '../../../lib/layoutNormalize';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../../data/catalogTemplates';
import useUiPrefsStore from '../../../store/useUiPrefsStore';
import useCatalogSelectionStore from '../../../hooks/useCatalogSelection';
import useCatalogPageStore from '../../../store/useCatalogPageStore';
import useProfileStore from '../../../store/useProfileStore';
import useGoogleFonts from '../../../hooks/useGoogleFonts';
import { useT } from '../../../i18n/useI18n';

/* Dörrarna under "Din katalog i dag" (kort `insp-what-then-how`, dom 2026-12-14:
   Finjustera stryks). Varje rad säger vad katalogen har i dag; klick öppnar
   dörren på samma plats och visar valen direkt. Formen i varje dörr: rutor för
   de stora valen (musen över = katalogen visar valet, klick behåller det),
   sedan reglagen och delarna. Samma komponenter och nycklar som förut
   (skyddsräcke 1): skalet och rutorna är nya, inga nya nycklar.

   Fästena data-tour="section-template" / "section-brand" / "section-format"
   bor på dörrarnas skal, med data-collapsible som förut: rundturen, Design ▾
   och testerna hittar samma ställen. */

// Titt: skriver valet utan ångra-steg och lägger tillbaka det som stod där
// när musen går. Klick tar ett riktigt steg (onPick), så Ångra fungerar.
function usePeek() {
  const orig = useRef(null);
  const end = () => {
    if (!orig.current) return;
    const back = orig.current;
    orig.current = null;
    useCatalogPageStore.getState().setDocumentStyle(back);
  };
  const start = (patch) => {
    end();
    const ds = useCatalogPageStore.getState().documentStyles || {};
    orig.current = Object.fromEntries(Object.keys(patch).map((k) => [k, ds[k]]));
    useCatalogPageStore.getState().setDocumentStyle(patch);
  };
  useEffect(() => end, []);
  return { start, end };
}

function Tiles({ name, label, cols = 2, options, ds, onPick }) {
  const peek = usePeek();
  return (
    <div data-look-tiles={name} style={{ marginBottom: 14 }}>
      {label && <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>{label}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6 }} onMouseLeave={peek.end}>
        {options.map((o) => {
          const on = Object.entries(o.patch).every(([k, v]) => (ds[k] ?? o.defaults?.[k]) === v);
          return (
            <button
              key={o.id}
              type="button"
              data-look-tile={o.id}
              aria-pressed={on}
              title={o.title}
              onMouseEnter={() => { if (!on) peek.start(o.patch); }}
              onClick={() => { peek.end(); onPick(o.patch); }}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 5, padding: 6, cursor: 'pointer',
                background: on ? 'rgba(212,237,31,0.08)' : 'transparent',
                border: `1px solid ${on ? 'var(--accent)' : 'var(--rule-2)'}`, borderRadius: 4, color: on ? 'var(--accent)' : 'var(--fg-2)',
              }}
            >
              {o.swatch}
              <span style={{ fontSize: 11, textAlign: 'left' }}>{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const box = (st) => <span style={{ display: 'block', height: 34, borderRadius: 2, ...st }} />;

const FONT_PAIRS = [
  { id: 'classic', head: 'Playfair Display', body: 'Inter', label: 'lookFontClassic' },
  { id: 'soft', head: 'Cormorant', body: 'Jost', label: 'lookFontSoft' },
  { id: 'clean', head: 'Inter', body: 'Inter', label: 'lookFontClean' },
  { id: 'paper', head: 'DM Serif Display', body: 'DM Sans', label: 'lookFontPaper' },
];
const FILTERS = [
  { id: 'none', label: 'lookFilterNone', patch: { photoBW: false, photoSaturation: 100 }, css: 'none' },
  { id: 'bw', label: 'lookFilterBW', patch: { photoBW: true, photoSaturation: 100 }, css: 'grayscale(1)' },
  { id: 'muted', label: 'lookFilterMuted', patch: { photoBW: false, photoSaturation: 60 }, css: 'saturate(.6)' },
  { id: 'vivid', label: 'lookFilterVivid', patch: { photoBW: false, photoSaturation: 130 }, css: 'saturate(1.3)' },
];
const DENSITY = [
  { id: 'tight', label: 'lookDensityTight', patch: { rowGap: 10, columnGap: 10, imageTextGap: 6, sectionSpacing: 10 }, gap: 2 },
  { id: 'normal', label: 'lookDensityNormal', patch: { rowGap: 20, columnGap: 20, imageTextGap: 10, sectionSpacing: 16 }, gap: 5 },
  { id: 'airy', label: 'lookDensityAiry', patch: { rowGap: 36, columnGap: 36, imageTextGap: 14, sectionSpacing: 32 }, gap: 9 },
];
// Nycklarna varje dörr skriver, för pricken och ↺ (jämförs med mallens värden).
const DOOR_KEYS = {
  colours: ['catalogBgColor', 'accentColor', 'cellColor', 'nameColor', 'descColor', 'priceColor', 'coverAccent', 'groupHeaderBg', 'groupHeaderColor'],
  type: ['fontFamily', 'headerFontFamily', 'nameFontFamily', 'descFontFamily', 'priceFontFamily', 'fontSize', 'headerFontSize', 'nameFontSize', 'nameFontWeight', 'productNameTransform', 'productNameSpacing'],
  images: ['photoBW', 'photoSaturation', 'productImageRatio', 'imageBgMode', 'imageShadow', 'coverImageTreatment'],
  spacing: ['rowGap', 'columnGap', 'sectionSpacing', 'cardDensity'],
  page: ['pageMargin'],
  view: ['cardsPerRow', 'layout', 'featuredMode'],
};

// "Gäller" i Bilder-dörren (Calle 2026-12-15): dörren skriver produktbildernas
// filter. Omslaget och fria bilder har egna nycklar, så de valen markerar den
// bilden i katalogen, och panelen visar dess egna val. Klicket och listan leder
// alltså till samma ställe.
function ImageScopeRow() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const find = (role) => document.querySelector(`.pl-design-canvas [data-role="${role}"]`);
  const opts = [
    { id: 'products', label: t('isProducts') },
    find('cover') && { id: 'cover', label: t('isCover'), role: 'cover' },
    find('freeImage') && { id: 'free', label: t('isFree'), role: 'freeImage' },
  ].filter(Boolean);
  const go = (o) => {
    setOpen(false);
    if (!o.role) return;
    const el = find(o.role);
    const id = el?.getAttribute('data-element-id');
    if (!id) return;
    useCatalogSelectionStore.getState().select(id, o.role);
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch { /* ok */ }
  };
  return (
    <div data-image-scope style={{ marginBottom: 12 }}>
      <button type="button" data-image-scope-toggle aria-expanded={open} onClick={() => setOpen((x) => !x)}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: 30, padding: '0 10px', border: '1px solid var(--rule-2)', borderRadius: 5, background: 'var(--bg-2)', color: 'var(--fg)', fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ color: 'var(--fg-3)' }}>{t('ctlScopeLead')}</span>
        <span style={{ marginLeft: 'auto' }}>{t('isProducts')}</span>
        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--fg-3)', transform: open ? 'rotate(180deg)' : 'none' }}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div style={{ marginTop: 4, padding: 4, border: '1px solid var(--rule-2)', borderRadius: 5, background: 'var(--bg-2)' }}>
          {opts.map((o) => (
            <button key={o.id} type="button" data-image-scope-opt={o.id} onClick={() => go(o)}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              style={{ display: 'flex', alignItems: 'center', width: '100%', height: 28, padding: '0 8px', border: 0, borderRadius: 4, background: 'transparent', color: o.role ? 'var(--fg-2)' : 'var(--fg)', fontWeight: o.role ? 400 : 600, fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
              {o.label}{!o.role && <span aria-hidden="true" style={{ marginLeft: 'auto' }}>✓</span>}{o.role && <span aria-hidden="true" style={{ marginLeft: 'auto', color: 'var(--fg-3)' }}>›</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// "Mer" i en dörr: det som inte behövs för det vanliga, stängt tills man öppnar det.
function DoorMore({ id, children }) {
  const t = useT();
  const openMap = useUiPrefsStore((st) => st.inspectorOpenSections);
  const setPref = useUiPrefsStore((st) => st.setPref);
  const open = !!openMap?.[id];
  return (
    <details data-insp-more={id} open={open}
      onToggle={(e) => { const v = e.currentTarget.open; if (v !== open) setPref('inspectorOpenSections', { ...(openMap || {}), [id]: v }); }}
      style={{ margin: '14px 0 0', borderTop: '1px solid var(--rule)' }}>
      <summary style={{ cursor: 'pointer', listStyle: 'revert', padding: '9px 0', fontSize: 12, color: 'var(--fg-3)' }}>{t('lookMore')}</summary>
      <div style={{ paddingBottom: 8 }}>{children}</div>
    </details>
  );
}
const PHOTO = 'linear-gradient(135deg,#c9bfae,#8d7f6a)';

export default function LookDoors({
  documentStyles, onDocumentStyleChange, size, onSizeChange,
  onApplyTemplate, onApplyFull, onOpenSaveTemplate, onShowInspector,
  request, closeNonce = 0, onOpen,
}) {
  const t = useT();
  const s = documentStyles || {};
  const set = onDocumentStyleChange;
  const [door, setDoor] = useState(null);
  // Design ▾ och rundturen öppnar en dörr: request = { id, n }.
  useEffect(() => { if (request?.n) setDoor(request.id); }, [request?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (closeNonce) setDoor(null); }, [closeNonce]);
  const open = (d) => { setDoor(d); onOpen?.(); };
  const hasLogo = !!useProfileStore((st) => st.brandLogo);
  useGoogleFonts(door === 'type' ? FONT_PAIRS.flatMap((f) => [f.head, f.body]) : []);

  const n = normalizeLayout(s);
  const tplName = CATALOG_TEMPLATES.find((x) => x.id === s.templateId)?.name;
  const paper = s.catalogBgColor || '#ffffff';
  const gapNow = s.rowGap ?? 20;
  const filterNow = s.photoBW ? t('lookFilterBW') : (s.photoSaturation ?? 100) < 100 ? t('lookFilterMuted') : (s.photoSaturation ?? 100) > 100 ? t('lookFilterVivid') : t('lookFilterNone');
  const sw = (c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 2, background: c, border: '1px solid var(--rule-2)', display: 'inline-block' }} />;

  const DOORS = [
    { id: 'template', 'data-tour': 'section-template', name: t('designSecTemplate'), sub: tplName || t('lookNoTemplate'), accent: true },
    { id: 'brand', 'data-tour': 'section-brand', name: t('designSecBrand'), sub: hasLogo ? t('lookHasLogo') : t('lookNoLogo') },
    { id: 'colours', name: t('lookDoorColours'), sub: <span style={{ display: 'inline-flex', gap: 3 }}>{sw(paper)}{sw(s.accentColor || '#111111')}</span> },
    { id: 'type', name: t('lookDoorType'), sub: s.headerFontFamily && s.headerFontFamily !== s.fontFamily ? `${s.headerFontFamily} + ${s.fontFamily || ''}` : (s.fontFamily || '') },
    { id: 'images', name: t('lookDoorImages'), sub: filterNow },
    { id: 'spacing', name: t('lookDoorSpacing'), sub: `${gapNow} px` },
    { id: 'page', 'data-tour': 'section-format', name: t('lookDoorPage'), sub: `${size?.template === 'Custom' ? t('szCustom') : (size?.template || 'A4')}, ${(size?.landscape ? t('szLandscape') : t('szPortrait')).toLowerCase()}` },
    { id: 'view', name: t('lookDoorView'), sub: n.layout === 'table' ? t('lmTable') : `${t('lmVisual')}, ${t('lookPerRow', n.itemsPerRow)}` },
  ];
  const rule = <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />;

  // 🔑 MALLEN HAR REDAN VALT (Calle 2026-12-15, regel 1): en dörr vars värden
  // skiljer sig från mallens får en prick, och den öppna dörren ett ↺ tillbaka.
  // Bara nycklar mallen själv sätter räknas; inget annat säger var ett värde
  // kommer ifrån.
  const tplObj = CATALOG_TEMPLATES.find((x) => x.id === s.templateId) || null;
  const tplStyles = tplObj ? mapTemplateToDocumentStyles(tplObj) : null;
  const changedKeys = (id) => {
    if (!tplStyles) return [];
    return (DOOR_KEYS[id] || []).filter((k) => k in tplStyles && s[k] !== undefined && JSON.stringify(s[k]) !== JSON.stringify(tplStyles[k]));
  };
  const resetDoor = (id) => {
    const keys = changedKeys(id);
    if (keys.length) set(Object.fromEntries(keys.map((k) => [k, tplStyles[k]])));
  };
  const dot = <span data-look-door-changed aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />;

  if (!door) {
    return (
      <>
      <RegiButtons documentStyles={s} onDocumentStyleChange={set} onOpenDoor={open} />
      <div data-look-doors style={{ marginTop: 6 }}>
        {DOORS.map((d) => (
          <div key={d.id} data-tour={d['data-tour']} data-collapsible="closed" {...(d.id === 'page' ? { id: 'collapsible-typography' } : {})}>
            <button
              type="button"
              data-look-door={d.id}
              onClick={() => open(d.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '9px 8px', background: 'transparent', border: 0, borderTop: '1px solid var(--rule)', cursor: 'pointer', textAlign: 'left', color: d.accent ? 'var(--accent)' : 'var(--fg)' }}
            >
              <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{d.name}</span>
              <span className="pl-mono" style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{d.sub}</span>
              {changedKeys(d.id).length > 0 && dot}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, opacity: 0.5 }}><path d="M9 18l6-6-6-6" /></svg>
            </button>
          </div>
        ))}
      </div>
      </>
    );
  }

  const cur = DOORS.find((d) => d.id === door) || DOORS[0];
  return (
    <div data-look-door-open={door} data-tour={cur['data-tour']} data-collapsible="open" {...(door === 'page' ? { id: 'collapsible-typography' } : {})} style={{ marginTop: 6 }}>
      <button
        type="button"
        data-look-door-back
        onClick={() => setDoor(null)}
        style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'transparent', border: 0, padding: '4px 4px', cursor: 'pointer', color: 'var(--fg-3)', fontSize: 11 }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
        {t('lookBack')}
      </button>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, margin: '4px 4px 12px' }}>
        <span style={{ fontSize: 14, color: 'var(--fg)' }}>{cur.name}</span>
        {changedKeys(door).length > 0 && (
          <button type="button" data-look-door-reset onClick={() => resetDoor(door)}
            style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', fontSize: 11, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
            ↺ {t('regiAsTemplate')}
          </button>
        )}
      </div>
      <div style={{ padding: '0 4px' }}>
        {door === 'template' && (
          <>
            <TemplatePickerPanel documentStyles={s} onApply={onApplyTemplate || set} onApplyFull={onApplyFull} onOpenSaveTemplate={onOpenSaveTemplate} />
            <button
              type="button"
              onClick={onShowInspector}
              className="pl-btn pl-btn-line pl-mono w-full mt-2"
              style={{ justifyContent: 'flex-start', gap: 8, fontSize: 11, background: 'rgba(212,237,31,0.06)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
            >
              <span>{t('inspiredBy')}</span>
            </button>
          </>
        )}
        {door === 'brand' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('brandLogo')}</div>
            <BrandLogoPanel />
            {rule}
            <BrandKit documentStyles={s} onDocumentStyleChange={set} onOpenSaveTemplate={onOpenSaveTemplate} />
          </>
        )}
        {door === 'colours' && (
          <>
            <ColourDoor documentStyles={s} onChange={set} />
            <DoorMore id="colours-more">
              <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('cdBrandColours')}</div>
              <BrandColorsPanel />
              {rule}
              <PaletteLibrary documentStyles={s} onDocumentStyleChange={set} />
              {rule}
              <DocumentStylePanel scope="colours" documentStyles={s} onDocumentStyleChange={set} />
            </DoorMore>
          </>
        )}
        {door === 'type' && (
          <>
            <Tiles
              name="fonts"
              ds={s}
              onPick={set}
              options={FONT_PAIRS.map((f) => ({
                id: f.id,
                label: t(f.label),
                title: `${f.head} + ${f.body}`,
                patch: { headerFontFamily: f.head, fontFamily: f.body },
                swatch: (
                  <span style={{ display: 'block', textAlign: 'left', lineHeight: 1.1, color: 'var(--fg)' }}>
                    <span style={{ display: 'block', fontFamily: `'${f.head}', serif`, fontSize: 20 }}>Aa</span>
                    <span style={{ display: 'block', fontFamily: `'${f.body}', sans-serif`, fontSize: 10, color: 'var(--fg-3)' }}>{f.head === f.body ? f.head : `${f.head} + ${f.body}`}</span>
                  </span>
                ),
              }))}
            />
            <TextScaleRow />
            <ChromeSeg
              label={t('lookNameCase')}
              value={s.productNameTransform || 'none'}
              options={[
                { value: 'none', label: t('lookCaseAsTable') },
                { value: 'uppercase', label: 'ABC' },
                { value: 'capitalize', label: 'Abc' },
              ]}
              onChange={(v) => set({ productNameTransform: v })}
            />
            {rule}
            <DocumentStylePanel scope="fonts" documentStyles={s} onDocumentStyleChange={set} />
          </>
        )}
        {door === 'images' && (
          <>
            <ImageScopeRow />
            <Tiles
              name="filter"
              label={t('lookFilter')}
              ds={s}
              onPick={set}
              options={FILTERS.map((f) => ({ id: f.id, label: t(f.label), patch: f.patch, defaults: { photoBW: false, photoSaturation: 100 }, swatch: box({ background: PHOTO, filter: f.css }) }))}
            />
            <DoorMore id="images-more">
              <DocumentStylePanel scope="images" documentStyles={s} onDocumentStyleChange={set} />
            </DoorMore>
          </>
        )}
        {door === 'spacing' && (
          <>
            <Tiles
              name="density"
              cols={3}
              ds={s}
              onPick={set}
              options={DENSITY.map((d) => ({
                id: d.id,
                label: t(d.label),
                patch: d.patch,
                defaults: { rowGap: 20, columnGap: 20, imageTextGap: 10, sectionSpacing: 16 },
                swatch: (
                  <span style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: d.gap, height: 30 }}>
                    {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} style={{ background: 'var(--fg-4)', borderRadius: 1 }} />)}
                  </span>
                ),
              }))}
            />
            <DocumentStylePanel scope="spacing" documentStyles={s} onDocumentStyleChange={set} />
          </>
        )}
        {door === 'page' && (
          <>
            <SizeControls size={size} onSizeChange={onSizeChange} />
            <div style={{ marginTop: 12 }}>
              <ChromeSlider label={t('inspPageMargin')} value={s.pageMargin ?? 24} min={0} max={60}
                onChange={(v) => set(s.gridGapLockToMargin ? { pageMargin: v, rowGap: v, columnGap: v } : { pageMargin: v })} />
            </div>
            {rule}
            <MasterElementsPanel documentStyles={s} onDocumentStyleChange={set} />
          </>
        )}
        {door === 'view' && (
          <>
            <LayoutModeToggle documentStyles={s} onDocumentStyleChange={set} />
            {n.layout !== 'table' && (
              <div style={{ marginTop: 12 }}>
                <ChromeSlider label={t('lookProductsPerRow')} value={n.itemsPerRow} min={1} max={6} suffix=""
                  onChange={(v) => set({ cardsPerRow: v })} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
