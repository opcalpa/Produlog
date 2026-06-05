import { useState, useRef, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNavigate } from 'react-router-dom';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import { socialIcons } from '../icons/SocialIcons';
import { COVER_COMPANY_OBJECTS, COVER_SOCIAL_OBJECTS } from '../../lib/coverObjects';
import ToggleSwitch from './ToggleSwitch';
import LibraryPickerModal from '../images/LibraryPickerModal';
import useAutoScrim from '../../hooks/useAutoScrim';
import { useT } from '../../i18n/useI18n';

function EditPopover({ label, value, field, onClose }) {
  const setField = useProfileStore((s) => s.setField);
  const [draft, setDraft] = useState(value || '');
  const inputRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  // Close on click outside
  useEffect(() => {
    function handleClick(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  function save() {
    setField(field, draft.trim());
    onClose();
  }

  return (
    <div
      ref={popoverRef}
      className="absolute left-0 top-full mt-1 z-50 bg-white rounded-xl shadow-lg border border-gray-200 p-3 w-56"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="text-xs font-medium text-gray-700 mb-1.5">{label}</div>
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') onClose();
        }}
        className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 w-full outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-300"
        placeholder="Enter value..."
      />
      <div className="flex justify-end gap-1.5 mt-2">
        <button
          onClick={onClose}
          className="text-xs px-2.5 py-1 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={save}
          className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500 text-white hover:bg-indigo-600 transition-colors"
        >
          Save
        </button>
      </div>
    </div>
  );
}

function AddressEditPopover({ onClose }) {
  const setField = useProfileStore((s) => s.setField);
  const companyAddress = useProfileStore((s) => s.companyAddress);
  const addressLine2 = useProfileStore((s) => s.addressLine2);
  const postalCode = useProfileStore((s) => s.postalCode);
  const city = useProfileStore((s) => s.city);
  const country = useProfileStore((s) => s.country);

  const [form, setForm] = useState({
    companyAddress: companyAddress || '',
    addressLine2: addressLine2 || '',
    postalCode: postalCode || '',
    city: city || '',
    country: country || '',
  });
  const popoverRef = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) onClose();
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  function save() {
    setField('companyAddress', form.companyAddress.trim());
    setField('addressLine2', form.addressLine2.trim());
    setField('postalCode', form.postalCode.trim());
    setField('city', form.city.trim());
    setField('country', form.country.trim());
    onClose();
  }

  const inputCls = 'text-xs border border-gray-200 rounded-lg px-2 py-1.5 w-full outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-300';

  return (
    <div
      ref={popoverRef}
      className="absolute left-0 top-full mt-1 z-50 bg-white rounded-xl shadow-lg border border-gray-200 p-3 w-64"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="text-xs font-medium text-gray-700 mb-2">Company Address</div>
      <div className="space-y-1.5">
        <input
          type="text"
          value={form.companyAddress}
          onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
          className={inputCls}
          placeholder="Gatuadress"
          autoFocus
        />
        <input
          type="text"
          value={form.addressLine2}
          onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
          className={inputCls}
          placeholder="Gatuadress rad 2 (valfritt)"
        />
        <div className="flex gap-1.5">
          <input
            type="text"
            value={form.postalCode}
            onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
            className={`${inputCls} w-24`}
            placeholder="Postnr"
          />
          <input
            type="text"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className={`${inputCls} flex-1`}
            placeholder="Stad"
          />
        </div>
        <input
          type="text"
          value={form.country}
          onChange={(e) => setForm({ ...form, country: e.target.value })}
          className={inputCls}
          placeholder="Land"
        />
      </div>
      <div className="flex justify-end gap-1.5 mt-2">
        <button onClick={onClose} className="text-xs px-2.5 py-1 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors">
          Cancel
        </button>
        <button onClick={save} className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500 text-white hover:bg-indigo-600 transition-colors">
          Save
        </button>
      </div>
    </div>
  );
}

// Page-level text-color picker shown at the top of the front/back page cards.
// One control covers every auto-seeded text element on the page (anything with
// a _source set) so users don't have to enter edit mode and recolor each text
// individually. Persists as page.customTextColor; the same value is pushed to
// existing _source elements so the change is visible immediately.
function TextColorRow({ pageId, value, themeFallback, setPageColors, page }) {
  const t = useT();
  const current = value || themeFallback;
  function applyColor(newColor) {
    const store = useCatalogPageStore.getState();
    store.snapshot();
    setPageColors(pageId, { customTextColor: newColor });
    // Mass-update auto-seeded text elements so the change is visible without
    // the user having to also enter edit mode. Manually-added elements (no
    // _source) keep their per-element color.
    const elements = store.specialPages[pageId]?.elements || [];
    for (const el of elements) {
      if (el._source && el.type === 'text') {
        store.updateElement(pageId, el.id, { color: newColor });
      }
    }
  }
  function clearColor() {
    setPageColors(pageId, { customTextColor: undefined });
    const store = useCatalogPageStore.getState();
    const elements = store.specialPages[pageId]?.elements || [];
    for (const el of elements) {
      if (el._source && el.type === 'text') {
        store.updateElement(pageId, el.id, { color: themeFallback });
      }
    }
  }
  return (
    <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
      <input
        type="color"
        value={current}
        onChange={(e) => applyColor(e.target.value)}
        className="w-6 h-6 p-0 border border-gray-200 rounded cursor-pointer shrink-0"
        title={t('textColor') || 'Text color'}
      />
      <span className="select-none">{t('textColor') || 'Text color'}</span>
      <span className="font-mono text-[10px] text-gray-400">{current}</span>
      {page?.customTextColor && (
        <button
          type="button"
          onClick={clearColor}
          className="text-[10px] text-gray-400 hover:text-indigo-600 ml-auto"
          title="Reset to theme"
        >
          {t('reset') || 'Reset'}
        </button>
      )}
    </div>
  );
}

function CheckboxRow({ pageId, source, label, icon, profileFields, coverFields }) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const Icon = icon ? socialIcons[icon] : null;
  const isAddress = source === 'companyAddress';
  const hasValue = isAddress
    ? Boolean(profileFields.companyAddress || profileFields.postalCode || profileFields.city)
    : Boolean(profileFields[source]);
  // The structured cover renders this object when its flag is on; values come
  // live from the profile (no element / no duplication). Shared Front + Back.
  const isVisible = !!coverFields[source];

  return (
    <div key={source} className="relative flex items-center gap-2 text-xs text-gray-500">
      <input
        type="checkbox"
        checked={isVisible}
        disabled={!hasValue}
        onChange={(e) => {
          const store = useCatalogPageStore.getState();
          store.snapshot();
          store.setCoverField(pageId, source, e.target.checked);
        }}
        className="rounded"
      />
      {Icon && <Icon className="w-3.5 h-3.5 text-gray-400" />}
      <span
        className="cursor-pointer hover:text-indigo-600 hover:underline select-none"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPopoverOpen(true); }}
        title={hasValue ? 'Klicka för att redigera' : 'Klicka för att ange värde'}
      >
        {label}
      </span>
      {hasValue && (
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" title="Har värde" />
      )}
      {popoverOpen && (
        isAddress ? (
          <AddressEditPopover onClose={() => setPopoverOpen(false)} />
        ) : (
          <EditPopover
            label={label}
            value={profileFields[source]}
            field={source}
            onClose={() => setPopoverOpen(false)}
          />
        )
      )}
    </div>
  );
}

// Per-page decorative-rule control: show/hide the hairline divider + recolour
// it. The divider is a 2px line shared across the special pages — a sidebar
// toggle is a far more usable target than clicking the line on the canvas.
// Components read pageColors.showRule / pageColors.ruleColor.
function RuleControl({ pageId, page }) {
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const show = page?.showRule !== false;
  // Presence only — colour / thickness / length live in the inspector when the
  // divider is selected on the canvas (Phase 2: format → inspector).
  return (
    <label className="flex items-center gap-2 text-xs text-gray-500">
      <input
        type="checkbox"
        checked={show}
        onChange={(e) => setPageColors(pageId, { showRule: e.target.checked })}
        className="rounded"
      />
      Divider line
    </label>
  );
}

// Thumbnail image picker for page hero/brand images: shows the current image
// as a clickable swatch, and lets the user pick an existing image from the
// library OR upload a new one from scratch. Replaces the upload-only button.
function PageImagePicker({ value, onChange, onClear }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) setMenuOpen(false); }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  function uploadFromScratch() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => onChange(reader.result);
      reader.readAsDataURL(file);
    };
    input.click();
  }

  return (
    <span className="relative inline-flex items-center" ref={ref}>
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="w-9 h-9 rounded-md border border-gray-200 overflow-hidden flex items-center justify-center bg-gray-50 hover:border-indigo-300 transition-colors"
        title={value ? 'Change image' : 'Add image'}
      >
        {value ? (
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        )}
      </button>
      {menuOpen && (
        <div className="absolute z-50 right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 w-44">
          <button onClick={() => { setLibraryOpen(true); setMenuOpen(false); }} className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            Choose from library
          </button>
          <button onClick={() => { uploadFromScratch(); setMenuOpen(false); }} className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            Upload…
          </button>
          {value && (
            <button onClick={() => { onClear(); setMenuOpen(false); }} className="w-full text-left px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
              Remove
            </button>
          )}
        </div>
      )}
      {libraryOpen && (
        <LibraryPickerModal
          onSelect={(img) => { if (img?.src) onChange(img.src); setLibraryOpen(false); }}
          onClose={() => setLibraryOpen(false)}
        />
      )}
    </span>
  );
}

// Front & Back cover objects come from the shared library (src/lib/coverObjects)
// — ONE definition (company + social), no duplicate sets per page.

// Focal-point picker for a full-bleed cover hero image (objectFit: cover). A
// 3×3 grid sets heroPosX/heroPosY (objectPosition %), so the user can choose
// which part of the photo stays in frame — the in-place replacement for the
// old edit-mode background pan, with no mode to enter. Only shown once a hero
// image exists.
function HeroFocusControl({ pageId, page, setPageColors }) {
  if (!page?.heroImage) return null;
  const px = page.heroPosX ?? 50;
  const py = page.heroPosY ?? 50;
  const cells = [0, 50, 100];
  return (
    <div>
      <label className="text-[10px] text-gray-400 mb-0.5 block">Bildposition</label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 16px)', gap: 2 }}>
        {cells.flatMap((y) => cells.map((x) => {
          const active = px === x && py === y;
          return (
            <button
              key={`${x}-${y}`}
              type="button"
              onClick={() => setPageColors(pageId, { heroPosX: x, heroPosY: y })}
              title={`Fokus ${x}% / ${y}%`}
              style={{
                width: 16, height: 16, borderRadius: 3, cursor: 'pointer', padding: 0,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--rule-2)'}`,
                background: active ? 'var(--accent)' : 'var(--bg-3)',
              }}
            />
          );
        }))}
      </div>
    </div>
  );
}

// Cover-style flip — lets the user switch the composition archetype inside any
// template (Full image / Panel / Split / Type-led), plus a scrim slider that
// darkens a bright, loud photo so the title + logo on top always read. The
// override lives on the page (coverLayout / coverScrim), so it wins over the
// template default in FrontCoverContent.
const COVER_STYLES = [
  { v: '', label: 'Mall-standard' },
  { v: 'center-low', label: 'Helbild · centrerad' },
  { v: 'bottom-left', label: 'Helbild · nere vänster' },
  { v: 'top-left', label: 'Typografisk · uppe vänster' },
  { v: 'panel', label: 'Panel · inramad bild' },
  { v: 'split-left', label: 'Delad · bild + textband' },
];
function CoverStyleControl({ pageId, page, setPageColors }) {
  const cl = page?.coverLayout || '';
  // Scrim only applies to full-bleed photo archetypes (not the framed panel or
  // the split band, where the type never sits on the photo).
  const onPhoto = cl !== 'panel' && cl !== 'split-left';
  const showScrim = Boolean(page?.heroImage) && onPhoto;
  const scrim = page?.coverScrim;
  // The auto value the cover is using when the user hasn't overridden — so the
  // slider thumb + readout reflect the live auto-darkening, not a guess.
  const autoScrim = useAutoScrim(page?.heroImage, showScrim);
  const effective = scrim ?? autoScrim;
  return (
    <div className="flex flex-col gap-1.5">
      <div>
        <label className="text-[10px] text-gray-400 mb-0.5 block">Omslagsstil</label>
        <select
          value={cl}
          onChange={(e) => setPageColors(pageId, { coverLayout: e.target.value })}
          className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400 bg-white"
        >
          {COVER_STYLES.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
        </select>
      </div>
      {showScrim && (
        <div>
          <label className="text-[10px] text-gray-400 mb-0.5 flex items-center justify-between">
            <span>Nedtoning av bild</span>
            <span className="flex items-center gap-1.5">
              <span className="tabular-nums text-gray-500">
                {scrim == null
                  ? (autoScrim != null ? `auto · ${Math.round(autoScrim * 100)}%` : 'auto')
                  : `${Math.round(scrim * 100)}%`}
              </span>
              {scrim != null && (
                <button onClick={() => setPageColors(pageId, { coverScrim: null })} className="text-[10px] text-gray-400 hover:text-gray-600 underline">auto</button>
              )}
            </span>
          </label>
          <input
            type="range"
            min={0}
            max={0.7}
            step={0.02}
            value={effective ?? 0.3}
            onChange={(e) => setPageColors(pageId, { coverScrim: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>
      )}
    </div>
  );
}

export default function PageListPanel({ onEditPage: _onEditPage, tocCategories: _tocCategories, onScrollToPage: _onScrollToPage }) {
  const t = useT();
  const navigate = useNavigate();
  const isDemo = window.location.pathname.startsWith('/demo');
  const basePath = isDemo ? '/demo' : '';

  // Per-card collapse state — collapsed cards hide their body even when enabled
  const [collapsedCards, setCollapsedCards] = useState(() => {
    try {
      const raw = localStorage.getItem('produlog-page-cards-collapsed');
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });
  function toggleCollapsed(cardId) {
    setCollapsedCards((prev) => {
      const next = { ...prev, [cardId]: !prev[cardId] };
      try { localStorage.setItem('produlog-page-cards-collapsed', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const pageOrder = useCatalogPageStore((s) => s.pageOrder);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const togglePage = useCatalogPageStore((s) => s.togglePage);
  const _addFreePage = useCatalogPageStore((s) => s.addFreePage);
  const _removeFreePage = useCatalogPageStore((s) => s.removeFreePage);
  const _reorderPage = useCatalogPageStore((s) => s.reorderPage);
  const _removeElement = useCatalogPageStore((s) => s.removeElement);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);

  // Default text color seeded onto new auto-elements — pulled from the document
  // theme (Design Inspector) so newly-checked front/back items respect the user's
  // typography choices instead of a hardcoded slate-900. Per-page override
  // (customTextColor) wins when set via the TextColorRow picker below.
  const themeTextColor = documentStyles?.headerColor || '#1e293b';

  const profileFields = useProfileStore(useShallow((s) => ({
    companyName: s.companyName,
    companyAddress: s.companyAddress,
    addressLine2: s.addressLine2,
    postalCode: s.postalCode,
    city: s.city,
    country: s.country,
    brandName: s.brandName,
    brandLogo: s.brandLogo,
    websiteUrl: s.websiteUrl,
    instagram: s.instagram,
    facebook: s.facebook,
    twitter: s.twitter,
    linkedin: s.linkedin,
    youtube: s.youtube,
    tiktok: s.tiktok,
    pinterest: s.pinterest,
    brandStory: s.brandStory,
    brandImage: s.brandImage,
    seasonTitle: s.seasonTitle,
    seasonSubtitle: s.seasonSubtitle,
    seasonImage: s.seasonImage,
    seasonDescription: s.seasonDescription,
    seasonBgColor: s.seasonBgColor,
  })));


  // Shared cover-object toggles for BOTH Front and Back — one renderer driving
  // the page's coverFields show-flags from the shared object library.
  function renderCoverToggles(pageId, items) {
    const coverFields = specialPages[pageId]?.coverFields || {};
    return items.map(({ source, label, icon }) => (
      <CheckboxRow
        key={source}
        pageId={pageId}
        source={source}
        label={label}
        icon={icon}
        profileFields={profileFields}
        coverFields={coverFields}
      />
    ));
  }

  // Build visible page list: only enabled specials + data sentinel + all free pages
  const _visibleEntries = pageOrder.filter((entry) => {
    if (entry.type === 'data') return true;
    const page = specialPages[entry.id];
    if (!page) return false;
    if (page.type === 'free') return true;
    return page.enabled;
  });

  return (
    <div>
      {/* Front Page card */}
      <div id="page-card-front" className="bg-white rounded-xl border border-gray-100 p-3 mb-3">
        <div className="flex items-center justify-between mb-1">
          <button
            type="button"
            onClick={() => toggleCollapsed('page_front')}
            className="flex items-center gap-2 flex-1 text-left group/cardheader"
          >
            <svg
              width="10" height="10" viewBox="0 0 16 16" fill="none"
              className={`shrink-0 text-gray-400 transition-transform duration-150 ${collapsedCards.page_front ? '-rotate-90' : ''}`}
            >
              <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[13px] font-medium text-gray-800 group-hover/cardheader:text-gray-900">{t('frontPage')}</span>
          </button>
          <ToggleSwitch
            checked={specialPages.page_front?.enabled || false}
            onChange={() => togglePage('page_front')}
          />
        </div>
        <div>

      {/* Front Page quick-add options */}
      {specialPages.page_front?.enabled && !collapsedCards.page_front && (
        <div className="ml-3 mt-1 mb-1 flex flex-col gap-1.5">
          {/* Page-wide text color — recolors every auto-seeded text below in one shot */}
          <TextColorRow
            pageId="page_front"
            value={specialPages.page_front?.customTextColor}
            themeFallback={themeTextColor}
            setPageColors={setPageColors}
            page={specialPages.page_front}
          />

          {/* Cover style — flip the composition archetype inside any template.
              Full-image / Panel / Split / Type-led, plus a scrim slider that
              darkens a bright photo so the text always reads. */}
          <CoverStyleControl pageId="page_front" page={specialPages.page_front} setPageColors={setPageColors} />

          {/* Cover fields — drive the adaptive auto-cover (shown until the page
              is composed into free objects). */}
          <div>
            <label className="text-[10px] text-gray-400 mb-0.5 block">Eyebrow</label>
            <input
              type="text"
              value={specialPages.page_front?.frontEyebrow || ''}
              onChange={(e) => setPageColors('page_front', { frontEyebrow: e.target.value })}
              placeholder="Catalogue · 2026"
              className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="text-[10px] text-gray-400 mb-0.5 block">Cover title</label>
            <input
              type="text"
              value={specialPages.page_front?.frontTitle || ''}
              onChange={(e) => setPageColors('page_front', { frontTitle: e.target.value })}
              placeholder={profileFields.brandName || 'Brand name'}
              className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Hero Image
            <PageImagePicker
              value={specialPages.page_front?.heroImage || ''}
              onChange={(d) => setPageColors('page_front', { heroImage: d })}
              onClear={() => setPageColors('page_front', { heroImage: '' })}
            />
          </label>
          <HeroFocusControl pageId="page_front" page={specialPages.page_front} setPageColors={setPageColors} />
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Background
            <input
              type="color"
              value={specialPages.page_front?.customBg || '#ffffff'}
              onChange={(e) => setPageColors('page_front', { customBg: e.target.value })}
              className="w-5 h-5 p-0 border rounded cursor-pointer"
            />
            {specialPages.page_front?.customBg && (
              <button onClick={() => setPageColors('page_front', { customBg: '' })} className="text-[10px] text-gray-400 hover:text-gray-600">reset</button>
            )}
          </label>

          <RuleControl pageId="page_front" page={specialPages.page_front} />

          {/* Logo checkbox */}
          <label className="flex items-center gap-2 text-xs text-gray-500">
            <input
              type="checkbox"
              checked={specialPages.page_front?.includeLogo !== false}
              disabled={!profileFields.brandLogo}
              onChange={(e) => setPageColors('page_front', { includeLogo: e.target.checked })}
              className="rounded"
            />
            Include Logo
            {!profileFields.brandLogo && (
              <button
                className="text-gray-400 italic hover:text-indigo-500 text-xs"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'image/*';
                  input.onchange = (ev) => {
                    const file = ev.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (re) => {
                      useProfileStore.getState().setBrandLogo(re.target.result);
                    };
                    reader.readAsDataURL(file);
                  };
                  input.click();
                }}
              >
                Ladda upp...
              </button>
            )}
          </label>

          {/* Company Details (collapsed, includes brand fields) */}
          <details className="group" open>
            <summary className="text-xs font-medium text-gray-500 cursor-pointer select-none flex items-center gap-1 hover:text-gray-700">
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" className="shrink-0 text-gray-400 transition-transform duration-150 -rotate-90 group-open:rotate-0">
                <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Company Details
            </summary>
            <div className="ml-3 mt-1 flex flex-col gap-1.5">
              {renderCoverToggles('page_front', COVER_COMPANY_OBJECTS)}
            </div>
          </details>

          {/* Social Media */}
          <details className="group/social">
            <summary className="text-xs font-medium text-gray-500 cursor-pointer select-none flex items-center gap-1 hover:text-gray-700">
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" className="shrink-0 text-gray-400 transition-transform duration-150 -rotate-90 group-open/social:rotate-0">
                <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Social Media
            </summary>
            <div className="ml-3 mt-1 flex flex-col gap-1.5">
              {renderCoverToggles('page_front', COVER_SOCIAL_OBJECTS)}
            </div>
          </details>
        </div>
      )}
        </div>
      </div>

      {/* TOC card */}
      <div id="page-card-toc" className="bg-white rounded-xl border border-gray-100 p-3 mb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-gray-800">{t('tableOfContents')}</span>
          </div>
          <ToggleSwitch
            checked={specialPages.page_toc?.enabled || false}
            onChange={() => togglePage('page_toc')}
          />
        </div>
        {specialPages.page_toc?.enabled && (
          <div className="ml-1 mt-2 flex flex-col gap-2">
            <div>
              <label className="text-[10px] text-gray-400 mb-0.5 block">Title</label>
              <input
                type="text"
                value={specialPages.page_toc?.tocTitle ?? ''}
                onChange={(e) => setPageColors('page_toc', { tocTitle: e.target.value })}
                placeholder={t('tableOfContents')}
                className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-500">
              <input
                type="checkbox"
                checked={specialPages.page_toc?.tocShowSub !== false}
                onChange={(e) => setPageColors('page_toc', { tocShowSub: e.target.checked })}
                className="rounded"
              />
              Show subcategories
            </label>
            <label className="flex items-center gap-2 text-xs text-gray-500">
              <input
                type="checkbox"
                checked={specialPages.page_toc?.tocShowPageNumbers !== false}
                onChange={(e) => setPageColors('page_toc', { tocShowPageNumbers: e.target.checked })}
                className="rounded"
              />
              Show page numbers
            </label>
            <RuleControl pageId="page_toc" page={specialPages.page_toc} />
          </div>
        )}
      </div>

      {/* Brand Introduction card */}
      <BrandCard
        specialPages={specialPages}
        profileFields={profileFields}
        togglePage={togglePage}
        navigate={navigate}
        basePath={basePath}
        collapsed={!!collapsedCards.page_brand}
        onToggleCollapsed={() => toggleCollapsed('page_brand')}
      />

      {/* Season / Collection card */}
      <SeasonCard
        specialPages={specialPages}
        profileFields={profileFields}
        togglePage={togglePage}
        navigate={navigate}
        basePath={basePath}
        collapsed={!!collapsedCards.page_season}
        onToggleCollapsed={() => toggleCollapsed('page_season')}
      />

      {/* Back Page card */}
      <div id="page-card-back" className="bg-white rounded-xl border border-gray-100 p-3 mt-3">
        <div className="flex items-center justify-between mb-1">
          <button
            type="button"
            onClick={() => toggleCollapsed('page_back')}
            className="flex items-center gap-2 flex-1 text-left group/cardheader"
          >
            <svg
              width="10" height="10" viewBox="0 0 16 16" fill="none"
              className={`shrink-0 text-gray-400 transition-transform duration-150 ${collapsedCards.page_back ? '-rotate-90' : ''}`}
            >
              <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[13px] font-medium text-gray-800 group-hover/cardheader:text-gray-900">Back Page</span>
          </button>
          <ToggleSwitch
            checked={specialPages.page_back?.enabled || false}
            onChange={() => togglePage('page_back')}
          />
        </div>
        {specialPages.page_back?.enabled && !collapsedCards.page_back && (
          <div>
            <div className="ml-3 mt-1 mb-1 flex flex-col gap-1.5">
              {/* Page-wide text color */}
              <TextColorRow
                pageId="page_back"
                value={specialPages.page_back?.customTextColor}
                themeFallback={themeTextColor}
                setPageColors={setPageColors}
                page={specialPages.page_back}
              />

              {/* Closing-page fields — drive the auto closing page. */}
              <div>
                <label className="text-[10px] text-gray-400 mb-0.5 block">Sign-off</label>
                <input
                  type="text"
                  value={specialPages.page_back?.backHeading ?? ''}
                  onChange={(e) => setPageColors('page_back', { backHeading: e.target.value })}
                  placeholder="Thank you"
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-400 mb-0.5 block">Message</label>
                <textarea
                  value={specialPages.page_back?.backMessage ?? ''}
                  onChange={(e) => setPageColors('page_back', { backMessage: e.target.value })}
                  placeholder="A closing note to your customer…"
                  rows={2}
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-gray-500">
                Hero Image
                <PageImagePicker
                  value={specialPages.page_back?.heroImage || ''}
                  onChange={(d) => setPageColors('page_back', { heroImage: d })}
                  onClear={() => setPageColors('page_back', { heroImage: '' })}
                />
              </label>
              <HeroFocusControl pageId="page_back" page={specialPages.page_back} setPageColors={setPageColors} />
              <label className="flex items-center gap-2 text-xs text-gray-500">
                Background
                <input
                  type="color"
                  value={specialPages.page_back?.customBg || '#ffffff'}
                  onChange={(e) => setPageColors('page_back', { customBg: e.target.value })}
                  className="w-5 h-5 p-0 border rounded cursor-pointer"
                />
                {specialPages.page_back?.customBg && (
                  <button onClick={() => setPageColors('page_back', { customBg: '' })} className="text-[10px] text-gray-400 hover:text-gray-600">reset</button>
                )}
              </label>

              <RuleControl pageId="page_back" page={specialPages.page_back} />

              <p className="text-[10px] text-gray-400">
                Contact &amp; social are pulled from your <ProfileLink navigate={navigate} basePath={basePath}>Profile</ProfileLink> — edit them there.
              </p>

              {/* Logo on back page */}
              <label className="flex items-center gap-2 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={specialPages.page_back?.includeLogo !== false}
                  disabled={!profileFields.brandLogo}
                  onChange={(e) => setPageColors('page_back', { includeLogo: e.target.checked })}
                  className="rounded"
                />
                Include Logo
              </label>

              {/* Company Details — same shared object library as the Front cover */}
              <details className="group/backcompany" open>
                <summary className="text-xs font-medium text-gray-500 cursor-pointer select-none flex items-center gap-1 hover:text-gray-700">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" className="shrink-0 text-gray-400 transition-transform duration-150 -rotate-90 group-open/backcompany:rotate-0">
                    <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Company Details
                </summary>
                <div className="ml-3 mt-1 flex flex-col gap-1.5">
                  {renderCoverToggles('page_back', COVER_COMPANY_OBJECTS)}
                </div>
              </details>

              {/* Social Media — same shared object library as the Front cover */}
              <details className="group/backsocial">
                <summary className="text-xs font-medium text-gray-500 cursor-pointer select-none flex items-center gap-1 hover:text-gray-700">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" className="shrink-0 text-gray-400 transition-transform duration-150 -rotate-90 group-open/backsocial:rotate-0">
                    <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Social Media
                </summary>
                <div className="ml-3 mt-1 flex flex-col gap-1.5">
                  {renderCoverToggles('page_back', COVER_SOCIAL_OBJECTS)}
                </div>
              </details>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProfileLink({ children }) {
  return (
    <button
      onClick={() => useProfileDrawer.getState().openProfile()}
      className="text-[10px] text-indigo-500 hover:text-indigo-700 underline underline-offset-2"
    >
      {children}
    </button>
  );
}

function BrandCard({ specialPages, profileFields, togglePage, navigate, basePath, collapsed, onToggleCollapsed }) {
  const hasBrandData = Boolean(profileFields.brandStory || profileFields.brandImage);
  const enabled = specialPages.page_brand?.enabled || false;

  return (
    <div id="page-card-brand" className="bg-white rounded-xl border border-gray-100 p-3 mb-3">
      <div className="flex items-center justify-between mb-1">
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="flex items-center gap-2 flex-1 text-left group/cardheader"
        >
          <svg
            width="10" height="10" viewBox="0 0 16 16" fill="none"
            className={`shrink-0 text-gray-400 transition-transform duration-150 ${collapsed ? '-rotate-90' : ''}`}
          >
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[13px] font-medium text-gray-800 group-hover/cardheader:text-gray-900">Brand Introduction</span>
        </button>
        <ToggleSwitch checked={enabled} onChange={() => togglePage('page_brand')} />
      </div>

      {/* When disabled and no data: show hint to set up profile */}
      {!enabled && !hasBrandData && !collapsed && (
        <p className="text-[10px] text-gray-400 mt-1">
          <ProfileLink navigate={navigate} basePath={basePath}>Set up in Profile</ProfileLink> to add your brand story and image.
        </p>
      )}

      {/* When enabled: show inline edit fields */}
      {enabled && !collapsed && (
        <div className="ml-1 mt-2 flex flex-col gap-1.5">
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Brand Image
            <PageImagePicker
              value={profileFields.brandImage || ''}
              onChange={(src) => useProfileStore.getState().setField('brandImage', src)}
              onClear={() => useProfileStore.getState().setField('brandImage', '')}
            />
          </label>
          <div>
            <label className="text-[10px] text-gray-400 mb-0.5 block">Layout</label>
            <div className="flex gap-1">
              {[['image-top', 'Image top'], ['full-bleed', 'Full-bleed'], ['text-only', 'Text only']].map(([val, lbl]) => {
                const active = (specialPages.page_brand?.brandLayout || 'image-top') === val;
                return (
                  <button
                    key={val}
                    onClick={() => useCatalogPageStore.getState().setPageColors('page_brand', { brandLayout: val })}
                    className={`flex-1 text-[10px] px-1.5 py-1 rounded border transition-colors ${active ? 'border-indigo-400 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="text-xs text-gray-500 flex flex-col gap-1">
            Brand Story
            <textarea
              value={profileFields.brandStory || ''}
              onChange={(e) => useProfileStore.getState().setField('brandStory', e.target.value)}
              placeholder="Tell your brand's story..."
              rows={3}
              className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400 focus:border-indigo-300 resize-none"
            />
          </label>
          <RuleControl pageId="page_brand" page={specialPages.page_brand} />
          {!hasBrandData && (
            <p className="text-[10px] text-gray-400">
              Or <ProfileLink navigate={navigate} basePath={basePath}>edit in Profile settings</ProfileLink>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SeasonCard({ specialPages, profileFields, togglePage, navigate: _navigate, basePath: _basePath, collapsed, onToggleCollapsed }) {
  const hasSeasonData = Boolean(profileFields.seasonTitle || profileFields.seasonImage);
  const enabled = specialPages.page_season?.enabled || false;

  return (
    <div id="page-card-season" className="bg-white rounded-xl border border-gray-100 p-3 mb-3">
      <div className="flex items-center justify-between mb-1">
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="flex items-center gap-2 flex-1 text-left group/cardheader"
        >
          <svg
            width="10" height="10" viewBox="0 0 16 16" fill="none"
            className={`shrink-0 text-gray-400 transition-transform duration-150 ${collapsed ? '-rotate-90' : ''}`}
          >
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[13px] font-medium text-gray-800 group-hover/cardheader:text-gray-900">Collection</span>
        </button>
        <ToggleSwitch checked={enabled} onChange={() => togglePage('page_season')} />
      </div>

      {/* When disabled and no data: show hint */}
      {!enabled && !hasSeasonData && !collapsed && (
        <p className="text-[10px] text-gray-400 mt-1">
          Add a season title, image, and description to showcase your collection.
        </p>
      )}

      {/* When enabled: show inline edit fields */}
      {enabled && !collapsed && (
        <div className="ml-1 mt-2 flex flex-col gap-2">
          <div>
            <label className="text-[10px] text-gray-400 mb-0.5 block">Eyebrow / subtitle</label>
            <input
              type="text"
              value={profileFields.seasonSubtitle || ''}
              onChange={(e) => useProfileStore.getState().setField('seasonSubtitle', e.target.value)}
              placeholder="New Collection"
              className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="text-[10px] text-gray-400 mb-0.5 block">Title</label>
            <input
              type="text"
              value={profileFields.seasonTitle || ''}
              onChange={(e) => useProfileStore.getState().setField('seasonTitle', e.target.value)}
              placeholder="Spring / Summer 2026"
              className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Hero Image
            <PageImagePicker
              value={profileFields.seasonImage || ''}
              onChange={(src) => useProfileStore.getState().setField('seasonImage', src)}
              onClear={() => useProfileStore.getState().setField('seasonImage', '')}
            />
          </label>
          <div>
            <label className="text-[10px] text-gray-400 mb-0.5 block">Description</label>
            <textarea
              value={profileFields.seasonDescription || ''}
              onChange={(e) => useProfileStore.getState().setField('seasonDescription', e.target.value)}
              placeholder="Describe this collection..."
              rows={2}
              className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Background
            <input
              type="color"
              value={profileFields.seasonBgColor || '#1e293b'}
              onChange={(e) => useProfileStore.getState().setField('seasonBgColor', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer"
            />
            {profileFields.seasonBgColor && (
              <button onClick={() => useProfileStore.getState().setField('seasonBgColor', '')} className="text-[10px] text-gray-400 hover:text-gray-600">reset</button>
            )}
          </label>
          <RuleControl pageId="page_season" page={specialPages.page_season} />
        </div>
      )}
    </div>
  );
}
