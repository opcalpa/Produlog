/* Per-element body panels (text / image / logo / card / section / free / cover)
   for the catalog Inspector. Extracted verbatim from EditorInspector.jsx —
   no behaviour change. */

import useCatalogPageStore from '../../../store/useCatalogPageStore';
import useTableStore from '../../../store/useTableStore';
import useProfileStore from '../../../store/useProfileStore';
import useCatalogSelectionStore from '../../../hooks/useCatalogSelection';
import useAutoScrim from '../../../hooks/useAutoScrim';
import PageImagePicker from '../PageImagePicker';
import ColorField from '../ColorField';
import ImageColorControl from '../ImageColorControl';
import FontPicker from '../FontPicker';
import { templatePresetKey } from '../../../lib/coverTreatments';
import {
  ROW, LABEL, FIELD, FONT_TRIGGER, CHROME_HEAD, ChromeToggle, ChromeSelect,
} from '../panelControls';
import { FONT_WEIGHTS, preloadAllFonts } from '../../../hooks/useGoogleFonts';
import {
  supportedFields,
  effectiveControls,
  globalPatch,
  overridePatch,
} from '../../../lib/inspectorTextStyle';
import { pickRenderer } from '../../../lib/layoutNormalize';
import { roleLabel, rowIdFromElementId, findFreeElement } from './helpers';
import { CardFeaturedControl, SectionFormatControl, PageTextField } from './controls';

// Cover composition archetypes — the same flip the left panel used to own,
// now living next to the cover in the Inspector (click the front page → here).
const COVER_STYLE_OPTS = [
  { v: '', label: 'Template default' },
  { v: 'center-low', label: 'Full image · centered' },
  { v: 'bottom-left', label: 'Full image · bottom left' },
  { v: 'top-left', label: 'Typographic · top left' },
  { v: 'panel', label: 'Panel · framed image' },
  { v: 'split-left', label: 'Split · image + text band' },
];
const BRAND_LAYOUT_OPTS = [
  { v: 'image-top', label: 'Image on top' },
  { v: 'text-only', label: 'Text only' },
  { v: 'full-bleed', label: 'Full-bleed image' },
];

// Per-page-type config for the one SpecialPageBody. Each composed special page
// (Front / Back / Brand / Collection) selects as role `cover`; the body adapts
// which controls + which data source (page vs profile) to use. Text on the
// Brand / Collection pages lives in the Profile (one source of truth), so those
// fields write straight to the profile — same value used everywhere.
const PAGE_CFG = {
  front: {
    archetype: 'cover',
    image: { src: 'page', key: 'heroImage', focus: true, scrim: true },
    text: [
      { label: 'Eyebrow', src: 'page', key: 'frontEyebrow', ph: 'Catalogue · 2026' },
      { label: 'Title', src: 'page', key: 'frontTitle', phProfile: 'brandName', phFallback: 'Cover title' },
    ],
    logo: true,
    contact: true,
  },
  back: {
    image: { src: 'page', key: 'heroImage', focus: true, scrim: false },
    text: [
      { label: 'Heading', src: 'page', key: 'backHeading', ph: 'Thank you' },
      { label: 'Message', src: 'page', key: 'backMessage', ph: 'A closing note…', multiline: true },
    ],
    logo: true,
    contact: true,
  },
  brand: {
    archetype: 'brand',
    image: { src: 'profile', key: 'brandImage', focus: false, scrim: false },
    text: [
      { label: 'Name', src: 'profile', key: 'brandName', ph: 'Brand name' },
      { label: 'Story', src: 'profile', key: 'brandStory', ph: 'Tell your brand story…', multiline: true },
    ],
    logo: false,
  },
  season: {
    image: { src: 'profile', key: 'seasonImage', focus: false, scrim: false },
    text: [
      { label: 'Subtitle', src: 'profile', key: 'seasonSubtitle', ph: 'Collection subtitle' },
      { label: 'Title', src: 'profile', key: 'seasonTitle', ph: 'Collection title' },
      { label: 'Description', src: 'profile', key: 'seasonDescription', ph: 'Collection description', multiline: true },
    ],
    logo: false,
  },
  toc: {
    // Contents has no image/archetype/logo — just its title, what the list
    // shows, and the divider. All page-level booleans (default ON → !== false).
    text: [
      { label: 'Title', src: 'page', key: 'tocTitle', ph: 'Contents' },
    ],
    toggles: [
      { label: 'Subcategories', key: 'tocShowSub' },
      { label: 'Page numbers', key: 'tocShowPageNumbers' },
    ],
    logo: false,
  },
};

// Whole-page composition controls. Selected by clicking the empty area of a
// composed special page on the canvas (role `cover`). Everything that decides
// "how the page looks" lives here so the left panel can stay about
// presence/content. Page-level styling persists via setPageColors; Brand /
// Collection text persists to the Profile (its single source of truth).
export function CoverBody({ single, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const profile = useProfileStore();
  const setField = useProfileStore((s) => s.setField);

  const pageId = single.id.replace(/::cover$/, '');
  const page = specialPages?.[pageId] || {};
  const cfg = PAGE_CFG[page.type] || PAGE_CFG.front;
  const set = (patch) => { onSnapshot?.(); setPageColors(pageId, patch); };
  const setProfile = (k, v) => { onSnapshot?.(); setField(k, v); };

  // Image source — page (front/back hero) or profile (brand/season). Some
  // pages (Contents) have no image at all → img is undefined, section hidden.
  const img = cfg.image;
  const imgVal = img ? ((img.src === 'profile' ? profile[img.key] : page[img.key]) || '') : '';
  const setImg = (d) => { if (!img) return; if (img.src === 'profile') setProfile(img.key, d); else set({ [img.key]: d }); };
  const hasImage = Boolean(imgVal);

  // Front-only archetype + scrim.
  const cl = page.coverLayout || '';
  const onPhoto = cl !== 'panel' && cl !== 'split-left';
  const showScrim = !!(img && img.scrim) && hasImage && onPhoto;
  const autoScrim = useAutoScrim(showScrim ? imgVal : null, showScrim);
  const scrim = page.coverScrim;
  const effectiveScrim = scrim ?? autoScrim;

  const px = page.heroPosX ?? 50;
  const py = page.heroPosY ?? 50;
  const focusCells = [0, 50, 100];

  const colorRow = (label, key, emptyLabel) => (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ColorField value={page[key] || (key === 'customBg' ? '#ffffff' : '#1e293b')} onChange={(hex) => set({ [key]: hex })} title={label} />
        {page[key]
          ? <button onClick={() => set({ [key]: '' })} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>reset</button>
          : <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>{emptyLabel}</span>}
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* Composition archetype / layout */}
        {cfg.archetype && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>
              {cfg.archetype === 'brand' ? 'Layout' : 'Cover style'}
            </div>
            {cfg.archetype === 'brand' ? (
              <select value={page.brandLayout || (hasImage ? 'image-top' : 'text-only')} onChange={(e) => set({ brandLayout: e.target.value })}
                style={{ ...FIELD, marginBottom: 6, cursor: 'pointer' }}>
                {BRAND_LAYOUT_OPTS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
            ) : (
              <select value={cl} onChange={(e) => set({ coverLayout: e.target.value })}
                style={{ ...FIELD, marginBottom: 6, cursor: 'pointer' }}>
                {COVER_STYLE_OPTS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
            )}
          </>
        )}

        {/* Image + focal point */}
        {img && <div className="pl-mono pl-caps" style={CHROME_HEAD}>Image</div>}
        {img && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Photo</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PageImagePicker value={imgVal} onChange={setImg} onClear={() => setImg('')} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
                {hasImage ? 'Change / remove' : 'Add a photo'}
              </span>
            </div>
          </div>
        )}
        {img && hasImage && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Color</span>
            <ImageColorControl value={page.imgColor} src={imgVal} templatePreset={templatePresetKey(documentStyles)} onChange={(c) => set({ imgColor: c })} />
          </div>
        )}
        {img && img.focus && hasImage && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Focus</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 18px)', gap: 3 }}>
              {focusCells.flatMap((y) => focusCells.map((x) => {
                const active = px === x && py === y;
                return (
                  <button key={`${x}-${y}`} type="button" title={`Focus ${x}% / ${y}%`}
                    onClick={() => set({ heroPosX: x, heroPosY: y })}
                    style={{
                      width: 18, height: 18, cursor: 'pointer', padding: 0,
                      border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                      background: active ? 'var(--accent)' : 'var(--bg-3)',
                    }} />
                );
              }))}
            </div>
          </div>
        )}
        {showScrim && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Dim</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0} max={0.7} step={0.02} value={effectiveScrim ?? 0.3}
                onChange={(e) => set({ coverScrim: parseFloat(e.target.value) })}
                style={{ flex: 1, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 44, textAlign: 'right' }}>
                {scrim == null
                  ? (autoScrim != null ? `auto ${Math.round(autoScrim * 100)}` : 'auto')
                  : `${Math.round(scrim * 100)}%`}
              </span>
              {scrim != null && (
                <button onClick={() => set({ coverScrim: null })} className="pl-mono pl-caps"
                  style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>auto</button>
              )}
            </div>
          </div>
        )}

        {/* Text content */}
        {(cfg.text || []).length > 0 && <div className="pl-mono pl-caps" style={CHROME_HEAD}>Text</div>}
        {(cfg.text || []).map((f) => {
          const val = f.src === 'profile' ? profile[f.key] : page[f.key];
          const ph = f.phProfile ? (profile[f.phProfile] || f.phFallback) : f.ph;
          const onChange = (v) => (f.src === 'profile' ? setProfile(f.key, v) : set({ [f.key]: v }));
          return <PageTextField key={f.key} label={f.label} value={val} placeholder={ph} multiline={f.multiline} onChange={onChange} />;
        })}

        {/* Colours */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Colours</div>
        {colorRow('Background', 'customBg', 'theme')}
        {colorRow('Text', 'customTextColor', 'auto')}

        {/* Elements — show/hide toggles (reachable even when off; click the part
            itself for its detailed styling). */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Elements</div>
        {cfg.logo && (
          <>
            <ChromeToggle label="Logo" on={page.includeLogo !== false && !!brandLogo}
              onChange={(v) => set({ includeLogo: v })} />
            {!brandLogo && (
              <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 8, lineHeight: 1.5 }}>
                Add a brand logo in Profile to show it here.
              </div>
            )}
          </>
        )}
        {/* Contact block show/hide — same pattern as Logo. Off removes the whole
            module (incl. the empty "+ Contact details" placeholder) from the
            cover; flipping it back on is the discoverable re-add path. Values
            stay in Profile, so toggling is lossless. */}
        {cfg.contact && (
          <ChromeToggle label="Contact" on={page.includeContact !== false}
            onChange={(v) => set({ includeContact: v })} />
        )}
        {/* Page-type-specific show/hide toggles (e.g. Contents list options). */}
        {(cfg.toggles || []).map((tg) => (
          <ChromeToggle key={tg.key} label={tg.label} on={page[tg.key] !== false}
            onChange={(v) => set({ [tg.key]: v })} />
        ))}
        <ChromeToggle label="Divider" on={page.showRule !== false}
          onChange={(v) => set({ showRule: v })} />

        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 12, lineHeight: 1.5 }}>
          Click the title or divider on the page to style each one.{img ? ' Click the contact block to choose which details show.' : ''}
        </div>
      </div>
    </div>
  );
}

// Controls for a free user-added overlay object (text / shape / image). Writes
// straight to the element via updateElement; per-element only (no global scope).
export function FreeElementBody({ single, onSnapshot }) {
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const removeElement = useCatalogPageStore((s) => s.removeElement);
  const clearSel = useCatalogSelectionStore((s) => s.clear);
  const found = findFreeElement(specialPages, single.id);
  if (!found) return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>Object not found.</div>;
  const { pageId, el } = found;
  const set = (patch) => { onSnapshot?.(); updateElement(pageId, single.id, patch); };
  const del = () => { onSnapshot?.(); removeElement(pageId, single.id); clearSel(); };
  const slider = (label, key, min, max, val) => (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="range" min={min} max={max} value={Math.round(val)} onChange={(e) => set({ [key]: Number(e.target.value) })} style={{ flex: 1, accentColor: 'var(--accent)' }} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 34, textAlign: 'right' }}>{Math.round(val)}</span>
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {el.type === 'text' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Text</div>
            <textarea value={el.content || ''} placeholder="Type…" onChange={(e) => set({ content: e.target.value })} rows={2} style={{ ...FIELD, resize: 'vertical', marginBottom: 8 }} />
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Font</span>
              <FontPicker value={el.fontFamily || 'Arial'} onChange={(v) => set({ fontFamily: v })} triggerClassName="" triggerStyle={FONT_TRIGGER} />
            </div>
            {slider('Size', 'fontSize', 8, 96, el.fontSize || 16)}
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Weight</span>
              <select value={String(el.fontWeight || 400)} onChange={(e) => set({ fontWeight: Number(e.target.value) })} className="pl-mono" style={FIELD}>{FONT_WEIGHTS.map((w) => <option key={w.value} value={String(w.value)}>{w.label}</option>)}</select>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Align</span>
              <div style={{ display: 'flex', gap: 4 }}>{['left', 'center', 'right'].map((a) => (
                <button key={a} onClick={() => set({ textAlign: a })} className="pl-mono" style={{ flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer', background: el.textAlign === a ? 'var(--accent)' : 'transparent', color: el.textAlign === a ? 'var(--bg)' : 'var(--fg-3)', border: '1px solid ' + (el.textAlign === a ? 'var(--accent)' : 'var(--rule-2)') }}>{a[0].toUpperCase()}</button>
              ))}</div>
            </div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Color</span><ColorField value={el.color || '#111111'} onChange={(hex) => set({ color: hex })} /></div>
          </>
        )}
        {el.type === 'shape' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Shape</div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Fill</span><ColorField value={el.fill || '#3B82F6'} onChange={(hex) => set({ fill: hex })} /></div>
            {slider('Border', 'strokeWidth', 0, 12, el.strokeWidth || 0)}
            {(el.strokeWidth || 0) > 0 && <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Stroke</span><ColorField value={el.stroke || '#000000'} onChange={(hex) => set({ stroke: hex })} /></div>}
            {el.shape !== 'circle' && slider('Radius', 'borderRadius', 0, 60, el.borderRadius || 0)}
          </>
        )}
        {el.type === 'image' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Image</div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>Photo</span><PageImagePicker value={el.src || ''} onChange={(d) => set({ src: d })} onClear={() => set({ src: '' })} /></div>
          </>
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>Size</div>
        {/* Width up to 1300 so a free line can span a landscape-A4 page
            (~1123px); height down to 1 for hairline rules. */}
        {slider('Width', 'width', 1, 1300, el.width || 100)}
        {slider('Height', 'height', 1, 900, el.height || 100)}
        <button onClick={del} className="pl-mono pl-caps" style={{ marginTop: 14, width: '100%', padding: 8, fontSize: 10, cursor: 'pointer', background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' }}>Delete object</button>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 10, lineHeight: 1.5 }}>Drag to move; drag a handle to resize (hold Shift to keep proportions); use the top knob to rotate.{el.type === 'text' ? ' Double-click to edit the text.' : ''}</div>
      </div>
    </div>
  );
}

export function SectionBody({ single, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  const m = /^cat-(cat|sub)::(.*)$/.exec(single.id);
  const value = m ? m[2] : single.id;
  const isSub = m && m[1] === 'sub';

  // Per-level keys. Sub falls through to Main, Main falls through to the
  // generic header* — same chain CategoryHeader.jsx reads. Lets Vanessa
  // restyle one level without bleeding into the other.
  const prefix = isSub ? 'subGroupHeader' : 'groupHeader';
  const family = isSub
    ? (documentStyles?.subGroupHeaderFontFamily ?? documentStyles?.groupHeaderFontFamily ?? documentStyles?.headerFontFamily ?? documentStyles?.fontFamily ?? 'Arial')
    : (documentStyles?.groupHeaderFontFamily ?? documentStyles?.headerFontFamily ?? documentStyles?.fontFamily ?? 'Arial');
  const size = isSub
    ? (documentStyles?.subGroupHeaderFontSize ?? documentStyles?.groupHeaderFontSize ?? documentStyles?.headerFontSize ?? 13)
    : (documentStyles?.groupHeaderFontSize ?? documentStyles?.headerFontSize ?? 13);
  const color = isSub
    ? (documentStyles?.subGroupHeaderColor ?? documentStyles?.groupHeaderColor ?? documentStyles?.headerColor ?? '#1a1a1a')
    : (documentStyles?.groupHeaderColor ?? documentStyles?.headerColor ?? '#1a1a1a');
  const bg = isSub
    ? (documentStyles?.subGroupHeaderBg ?? documentStyles?.groupHeaderBg ?? '#ffffff')
    : (documentStyles?.groupHeaderBg ?? '#ffffff');

  // Description keys — parallel chain. Null color means "follow title
  // color with 0.7 opacity" (the default), so we show a placeholder
  // value but mark the field empty.
  const descFamily = isSub
    ? (documentStyles?.subGroupHeaderDescFontFamily ?? documentStyles?.groupHeaderDescFontFamily ?? documentStyles?.fontFamily ?? 'Arial')
    : (documentStyles?.groupHeaderDescFontFamily ?? documentStyles?.fontFamily ?? 'Arial');
  const descSize = isSub
    ? (documentStyles?.subGroupHeaderDescFontSize ?? documentStyles?.groupHeaderDescFontSize ?? documentStyles?.fontSize ?? 11)
    : (documentStyles?.groupHeaderDescFontSize ?? documentStyles?.fontSize ?? 11);
  const descColorRaw = isSub
    ? (documentStyles?.subGroupHeaderDescColor ?? documentStyles?.groupHeaderDescColor ?? '')
    : (documentStyles?.groupHeaderDescColor ?? '');
  const descColorShown = descColorRaw || color;

  const setKey = (suffix, val) => { onSnapshot?.(); setDocumentStyle({ [`${prefix}${suffix}`]: val }); };

  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>{isSub ? 'Sub Category' : 'Main Category'}</div>
      <div style={{ padding: '8px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', fontSize: 13, color: 'var(--fg)', marginBottom: 16, wordBreak: 'break-word' }}>
        {value}
      </div>

      <SectionFormatControl value={value} onSnapshot={onSnapshot} />

      {/* Presentation — how this category level is laid out on the page. Moved
          here from the left Layout panel (scope = what you select). Main gets the
          full set; Sub maps to its two real treatments (compact row / divider)
          and writes its own key so it can differ from Main. */}
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 4 }}>Presentation</div>
      <ChromeSelect
        label="Style"
        value={isSub ? (documentStyles?.subCategoryHeaderStyle ?? 'inline') : (documentStyles?.categoryHeaderStyle ?? 'inline')}
        options={isSub
          ? [{ value: 'inline', label: 'Inline row' }, { value: 'banner', label: 'Divider' }]
          : [
              { value: 'inline', label: 'Inline' },
              { value: 'banner', label: 'Banner' },
              { value: 'editorial', label: 'Editorial' },
              { value: 'overlay', label: 'Overlay' },
              { value: 'full-page', label: 'Full Page' },
            ]}
        onChange={(v) => { onSnapshot?.(); setDocumentStyle({ [isSub ? 'subCategoryHeaderStyle' : 'categoryHeaderStyle']: v }); }}
      />

      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 14 }}>Title</div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Family</span>
        <FontPicker value={family} onChange={(v) => setKey('FontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Size</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="range" min={8} max={48} value={size}
            onChange={(e) => setKey('FontSize', Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }} />
          <input type="number" min={8} max={72} value={size}
            onChange={(e) => setKey('FontSize', Number(e.target.value) || 13)}
            className="pl-mono" style={{ ...FIELD, width: 48, padding: '4px 6px' }} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Color</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#1a1a1a'} onChange={(hex) => setKey('Color', hex)} title="Text color" />
          <input value={color} onChange={(e) => setKey('Color', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>BG</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff'} onChange={(hex) => setKey('Bg', hex)} title="Background" />
          <input value={bg} onChange={(e) => setKey('Bg', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>

      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 14 }}>Description</div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Family</span>
        <FontPicker value={descFamily} onChange={(v) => setKey('DescFontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Size</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="range" min={8} max={32} value={descSize}
            onChange={(e) => setKey('DescFontSize', Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }} />
          <input type="number" min={8} max={48} value={descSize}
            onChange={(e) => setKey('DescFontSize', Number(e.target.value) || 11)}
            className="pl-mono" style={{ ...FIELD, width: 48, padding: '4px 6px' }} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>Color</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(descColorShown) ? descColorShown : '#666666'} onChange={(hex) => setKey('DescColor', hex)} title="Description color" />
          <input value={descColorRaw} placeholder="follows title @ 70%"
            onChange={(e) => setKey('DescColor', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>

      <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 14, lineHeight: 1.55 }}>
        Edits apply to every {isSub ? 'sub-' : ''}category header in the catalog. Switch to <strong>Data</strong> above to rename, swap image, or edit the description text.
      </div>
    </div>
  );
}

export function TextBody({ single, extraIds = [], scope, hasOverride, onSnapshot }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const role = single.role;
  const ids = [single.id, ...extraIds];
  const overridePartial = overrides[single.id] && overrides[single.id].overrides;
  const eff = effectiveControls(role, scope, documentStyles, overridePartial);
  const fields = supportedFields(role, scope);
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';
  const metaNoGlobal = !isOverride && fields.length === 0;

  const apply = (field, value) => {
    onSnapshot?.();
    if (field === 'fontFamily') preloadAllFonts();
    if (isOverride) {
      const patch = overridePatch(field, value);
      if (patch) ids.forEach((id) => setOverride(id, role, patch));
    } else {
      const patch = globalPatch(role, field, value);
      if (patch) setDocumentStyle(patch); // document-wide — affects all
    }
  };

  const onClear = () => {
    onSnapshot?.();
    ids.forEach((id) => clearOverride(id));
  };

  if (metaNoGlobal) {
    return (
      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--warn)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 6 }}>↳ No global style</div>
          <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
            {roleLabel(role)} has no document-wide style of its own. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override it per element.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* The product title is the most guessable place (besides the image) to
            make ONE card bigger — so when a title is selected with "Just this"
            scope, surface the same per-card featured sizes. */}
        {role === 'productName' && isOverride && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Card size</div>
            <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 16px', lineHeight: 1.5 }}>
              Feature this card{ids.length > 1 ? ` (${ids.length} selected)` : ''}. Large = 2×2, Full = whole row.
            </div>
          </>
        )}

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Typography</div>

        {fields.includes('fontFamily') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Family</span>
            <FontPicker value={eff.fontFamily} onChange={(v) => apply('fontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
          </div>
        )}

        {fields.includes('sizeVariant') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Size step</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {['S', 'M', 'L'].map((v) => {
                const on = eff.sizeVariant === v;
                return (
                  <button key={v} onClick={() => apply('sizeVariant', v)} className="pl-mono pl-caps"
                    style={{
                      flex: 1, padding: '6px 0', fontSize: 10, cursor: 'pointer',
                      background: on ? accent : 'transparent',
                      color: on ? 'var(--bg)' : 'var(--fg-3)',
                      border: '1px solid ' + (on ? accent : 'var(--rule-2)'),
                      fontWeight: on ? 600 : 400,
                    }}>{v}</button>
                );
              })}
            </div>
          </div>
        )}

        {fields.includes('fontSize') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{fields.includes('sizeVariant') ? 'Exact px' : 'Size'}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={6} max={72} value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <input type="number" value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                className="pl-mono" style={{ ...FIELD, width: 52 }} />
            </div>
          </div>
        )}

        {fields.includes('fontWeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Weight</span>
            <select className="pl-mono" style={FIELD} value={eff.fontWeight}
              onChange={(e) => apply('fontWeight', e.target.value)}>
              {FONT_WEIGHTS.map((w) => (
                <option key={w.value} value={String(w.value)}>{w.label}</option>
              ))}
            </select>
          </div>
        )}

        {fields.includes('color') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Color</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ColorField value={/^#[0-9a-f]{6}$/i.test(eff.color) ? eff.color : '#000000'} onChange={(hex) => apply('color', hex)} title="Text color" />
              <input value={eff.color} onChange={(e) => apply('color', e.target.value)}
                className="pl-mono" style={FIELD} />
            </div>
          </div>
        )}

        {fields.includes('italic') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Italic</span>
            <button onClick={() => apply('italic', !eff.italic)} className="pl-mono"
              style={{
                width: 34, height: 28, fontStyle: 'italic', fontSize: 14, cursor: 'pointer',
                background: eff.italic ? accent : 'transparent',
                color: eff.italic ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (eff.italic ? accent : 'var(--rule-2)'),
              }}>I</button>
          </div>
        )}

        {fields.includes('lineHeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Line ht</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0.8} max={2.4} step={0.05} value={eff.lineHeight}
                onChange={(e) => apply('lineHeight', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 32, textAlign: 'right' }}>{Number(eff.lineHeight).toFixed(2)}</span>
            </div>
          </div>
        )}

        {fields.includes('letterSpacing') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Letter</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={-3} max={12} step={0.5} value={eff.letterSpacing}
                onChange={(e) => apply('letterSpacing', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{eff.letterSpacing}px</span>
            </div>
          </div>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This element has an override</div>
          <button onClick={onClear} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}

      {!isOverride && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
            Editing the catalog-wide {roleLabel(role).toLowerCase()} style — same field as "Per role" in the left Design panel. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override only this element.
          </div>
        </div>
      )}
    </div>
  );
}

const IMG_RATIOS = ['1:1', '3:4', '4:3', '16:9'];
const RATIO_CSS = { '1:1': '1 / 1', '3:4': '3 / 4', '4:3': '4 / 3', '16:9': '16 / 9' };
const CSS_RATIO = { '1 / 1': '1:1', '3 / 4': '3:4', '4 / 3': '4:3', '16 / 9': '16:9' };

export function ImageBody({ single, extraIds = [], scope, hasOverride, onSnapshot, onReplaceImage }) {
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const ids = [single.id, ...extraIds];
  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';

  // Effective values (override wins when in override scope).
  const ratio = isOverride && ov.aspectRatio
    ? (CSS_RATIO[ov.aspectRatio] || documentStyles.productImageRatio || '3:4')
    : (documentStyles.productImageRatio || '3:4');

  let fx = documentStyles.productImageFocalX ?? 50;
  let fy = documentStyles.productImageFocalY ?? 50;
  if (isOverride && typeof ov.objectPosition === 'string') {
    const m = ov.objectPosition.match(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/);
    if (m) { fx = parseFloat(m[1]); fy = parseFloat(m[2]); }
  }
  const opacity = ov.opacity != null ? Math.round(Number(ov.opacity) * 100) : 100;
  const bw = typeof ov.filter === 'string' && ov.filter.includes('grayscale');
  // The rendered photo URL for the filter-gallery thumbnails. Selection is
  // already DOM-resolved in this app, so reading the live <img> by element-id
  // is consistent and avoids re-deriving the image cascade here. Prefer a
  // replaced image, else the on-canvas <img>'s src.
  const liveSrc = (overrides[single.id] && overrides[single.id].imgSrc)
    || (typeof document !== 'undefined'
      && document.querySelector(`[data-element-id="${single.id}"]`)?.getAttribute('src'))
    || undefined;

  const before = () => onSnapshot?.();
  const setGlobal = (patch) => { before(); setDocumentStyle(patch); };
  const setOv = (patch) => { before(); ids.forEach((id) => setOverride(id, single.role, patch)); };

  const onRatio = (v) => {
    if (isOverride) setOv({ aspectRatio: RATIO_CSS[v] });
    else setGlobal({ productImageRatio: v });
  };
  const onFocus = (nx, ny) => {
    if (isOverride) setOv({ objectPosition: `${nx}% ${ny}%` });
    else setGlobal({ productImageFocalX: nx, productImageFocalY: ny });
  };

  // Image SIZE — the lever differs by layout. In Table, it's the literal image
  // column width (px). In the Visual grid there is no per-image width (each
  // image fills its card), so "size" is the column count, inverted: a bigger
  // image ⇒ fewer per row. We surface BOTH on one intuitive Size slider and
  // echo the resulting "/ row" so it ties back to the left Layout panel. This
  // is a catalog-wide layout setting, so it always writes globally (the grid
  // can't make one card a different width without the Featured mechanism).
  const renderer = pickRenderer(documentStyles);
  const isTableLayout = renderer === 'table';
  const cpr = documentStyles.cardsPerRow ?? 3;
  const pis = documentStyles.productImageSize ?? 40;

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Source</div>
        <button onClick={() => onReplaceImage?.(single.id, single.role)} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
          Replace image…
        </button>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Size</div>
        {isTableLayout ? (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>Size</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={24} max={140} step={2} value={pis}
                onChange={(e) => setGlobal({ productImageSize: Number(e.target.value) })}
                style={{ flex: 1, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 42, textAlign: 'right' }}>{pis}px</span>
            </div>
          </div>
        ) : isOverride ? (
          // "Just this" in the visual grid = make THIS card bigger (featured).
          // A single image can't have its own width without spanning cells.
          <>
            <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: -2, lineHeight: 1.5 }}>
              Feature this card{ids.length > 1 ? ` (${ids.length} selected)` : ''}. Large = 2×2, Full = whole row.
            </div>
          </>
        ) : (
          <>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Size</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {/* Higher slider = bigger image = fewer columns (value = 7 − cardsPerRow). */}
                <input type="range" min={1} max={6} step={1} value={7 - cpr}
                  onChange={(e) => setGlobal({ cardsPerRow: 7 - Number(e.target.value) })}
                  style={{ flex: 1, accentColor: 'var(--accent)' }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 42, textAlign: 'right' }}>{cpr}/row</span>
              </div>
            </div>
            <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: -2, lineHeight: 1.5 }}>
              Catalog-wide grid. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to feature one card.
            </div>
          </>
        )}

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Crop &amp; fit</div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Ratio</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {IMG_RATIOS.map((r) => (
              <button key={r} onClick={() => onRatio(r)} className="pl-mono"
                style={{
                  flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
                  background: ratio === r ? accent : 'transparent',
                  color: ratio === r ? 'var(--bg)' : 'var(--fg-3)',
                  border: '1px solid ' + (ratio === r ? accent : 'var(--rule-2)'),
                }}>{r}</button>
            ))}
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Focus X</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fx}
              onChange={(e) => onFocus(Number(e.target.value), fy)}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fx}%</span>
          </div>
        </div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Focus Y</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fy}
              onChange={(e) => onFocus(fx, Number(e.target.value))}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fy}%</span>
          </div>
        </div>

        {isOverride && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Treatment</div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Opacity</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="range" min={0} max={100} value={opacity}
                  onChange={(e) => setOv({ opacity: Number(e.target.value) / 100 })}
                  style={{ flex: 1, accentColor: accent }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{opacity}%</span>
              </div>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>Color</span>
              {/* Per-image colour — preset row (B&W/Sepia/Warm/…) + fine sliders.
                  Replaces the catalog-wide photo tone for just this image; clears
                  any legacy grayscale filter so the two controls never fight. */}
              <ImageColorControl
                value={ov.imgColor}
                src={liveSrc}
                templatePreset={documentStyles.photoBW ? 'bw' : 'true'}
                onChange={(c) => setOv({ imgColor: c, filter: bw ? null : ov.filter })}
              />
            </div>
          </>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This image has an override</div>
          <button onClick={() => { before(); ids.forEach((id) => clearOverride(id)); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}

      {!isOverride && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
            Editing the catalog-wide image style — same field as "Images" in the left Design panel. Switch to <span style={{ color: 'var(--warn)' }}>Just this</span> to override only this image.
          </div>
        </div>
      )}
    </div>
  );
}

// Cover logo (Front / Back). The brand logo is the default; a swap and a size
// scale ride the SAME per-element override map as product images (imgSrc +
// overrides.logoScale), so no page-context plumbing is needed and undo/persist
// cover it for free. Components render `overrides[id]?.imgSrc || brandLogo` at
// `overrides[id]?.overrides.logoScale`.
export function LogoBody({ single, hasOverride, onSnapshot, onReplaceImage }) {
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const entry = overrides[single.id];
  const scale = entry?.overrides?.logoScale ?? 1;
  const swapped = !!entry?.imgSrc;

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Source</div>
        <button onClick={() => onReplaceImage?.(single.id, 'pageLogo')} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
          {swapped ? 'Replace logo…' : 'Use a different logo…'}
        </button>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 8, lineHeight: 1.5 }}>
          {swapped ? 'A custom logo is set for this page.' : 'Showing your brand logo from Profile.'}
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>Size</div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Scale</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={50} max={220} value={Math.round(scale * 100)}
              onChange={(e) => { onSnapshot?.(); setOverride(single.id, 'pageLogo', { logoScale: Number(e.target.value) / 100 }); }}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{Math.round(scale * 100)}%</span>
          </div>
        </div>
      </div>

      {hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This logo is customised</div>
          <button onClick={() => { onSnapshot?.(); clearOverride(single.id); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Reset · use brand logo
          </button>
        </div>
      )}
    </div>
  );
}

export function CardBody({ single, extraIds = [], hasOverride, onSnapshot }) {
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);
  const rows = useTableStore((s) => s.rows);

  const ids = [single.id, ...extraIds];
  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};

  // Linked-product readout — show a representative cell value without
  // re-deriving column semantics (first non-empty, non-image cell).
  const rid = rowIdFromElementId(single.id);
  const row = (rows || []).find((r) => String(r.id) === String(rid));
  const label = row
    ? (row.cells || []).map((c) => (c == null ? '' : String(c).trim()))
        .find((c) => c && !/^https?:|^data:image|\.(png|jpe?g|webp|gif|svg)$/i.test(c)) || `Row ${rid}`
    : `Row ${rid}`;

  const bg = ov.backgroundColor || '#ffffff';
  const borderC = (typeof ov.border === 'string' && (ov.border.match(/#[0-9a-fA-F]{3,8}|rgb[a]?\([^)]+\)/) || [])[0]) || '#e5e7eb';
  const radius = ov.borderRadius != null ? parseFloat(ov.borderRadius) || 0 : 0;
  const pad = ov.padding != null ? parseFloat(ov.padding) || 0 : 0;

  const setOv = (patch) => { onSnapshot?.(); ids.forEach((id) => setOverride(id, 'productCard', patch)); };

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Linked product</div>
        <div style={{ padding: '8px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', fontSize: 12, color: 'var(--fg)', marginBottom: 16, wordBreak: 'break-word' }}>
          {extraIds.length ? `${ids.length} cards selected` : label}
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Size</div>
        <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 16px', lineHeight: 1.5 }}>
          Feature this card{ids.length > 1 ? ` (${ids.length} selected)` : ''}. Large = 2×2, Full = whole row.
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>Card style · override</div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Fill</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff'} onChange={(hex) => setOv({ backgroundColor: hex })} title="Card fill" />
            <input value={bg} onChange={(e) => setOv({ backgroundColor: e.target.value })}
              className="pl-mono" style={FIELD} />
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Border</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(borderC) ? borderC : '#e5e7eb'} onChange={(hex) => setOv({ border: `1px solid ${hex}` })} title="Card border" />
            <input value={borderC} onChange={(e) => setOv({ border: `1px solid ${e.target.value}` })}
              className="pl-mono" style={FIELD} />
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Radius</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={32} value={radius}
              onChange={(e) => setOv({ borderRadius: `${e.target.value}px` })}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{radius}px</span>
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>Padding</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={40} value={pad}
              onChange={(e) => setOv({ padding: `${e.target.value}px` })}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{pad}px</span>
          </div>
        </div>
      </div>

      {hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>● This card has an override</div>
          <button onClick={() => { onSnapshot?.(); ids.forEach((id) => clearOverride(id)); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            Clear override · revert to global
          </button>
        </div>
      )}
    </div>
  );
}
