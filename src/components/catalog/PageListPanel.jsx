import { useState, useRef, useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNavigate } from 'react-router-dom';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import { socialIcons } from '../icons/SocialIcons';
import ToggleSwitch from './ToggleSwitch';
import LibraryPickerModal from '../images/LibraryPickerModal';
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

// Format the full address from profile fields for display on the page
function formatAddress(profile) {
  const lines = [];
  if (profile.companyAddress) lines.push(profile.companyAddress);
  if (profile.addressLine2) lines.push(profile.addressLine2);
  const cityLine = [profile.postalCode, profile.city].filter(Boolean).join(' ');
  if (cityLine) lines.push(cityLine);
  if (profile.country) lines.push(profile.country);
  return lines.join('\n');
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

function CheckboxRow({ source, label, fontSize, fontWeight, y, icon, profileFields, elementBySource, updateElement: _updateElement, addElement: _addElement, seedColor }) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const Icon = icon ? socialIcons[icon] : null;
  const isAddress = source === 'companyAddress';
  const value = isAddress ? formatAddress(profileFields) : profileFields[source];
  const hasValue = isAddress
    ? Boolean(profileFields.companyAddress || profileFields.postalCode || profileFields.city)
    : Boolean(value);
  const el = elementBySource[source];
  const isVisible = el ? !el.hidden : false;

  return (
    <div key={source} className="relative flex items-center gap-2 text-xs text-gray-500">
      <input
        type="checkbox"
        checked={!!isVisible}
        disabled={!hasValue}
        onChange={(e) => {
          const store = useCatalogPageStore.getState();
          store.snapshot();
          const currentEl = store.specialPages.page_front?.elements.find((x) => x._source === source);
          const content = isAddress ? formatAddress(profileFields) : value;
          if (e.target.checked) {
            if (currentEl) {
              store.updateElement('page_front', currentEl.id, { hidden: false, content });
            } else {
              store.addElement('page_front', {
                type: 'text',
                _source: source,
                content,
                x: 24,
                y,
                width: 746,
                height: isAddress ? Math.round(fontSize * 1.8 * 3) : Math.round(fontSize * 1.8),
                fontFamily: 'Georgia',
                fontSize,
                fontWeight,
                fontStyle: 'normal',
                textAlign: 'center',
                color: seedColor || '#1e293b',
              });
            }
          } else {
            if (currentEl) store.updateElement('page_front', currentEl.id, { hidden: true });
          }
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
  return (
    <label className="flex items-center gap-2 text-xs text-gray-500">
      <input
        type="checkbox"
        checked={show}
        onChange={(e) => setPageColors(pageId, { showRule: e.target.checked })}
        className="rounded"
      />
      Divider line
      {show && (
        <>
          <input
            type="color"
            value={page?.ruleColor || '#cbd5e1'}
            onChange={(e) => setPageColors(pageId, { ruleColor: e.target.value })}
            className="w-5 h-5 p-0 border rounded cursor-pointer"
          />
          {page?.ruleColor && (
            <button onClick={() => setPageColors(pageId, { ruleColor: '' })} className="text-[10px] text-gray-400 hover:text-gray-600">reset</button>
          )}
        </>
      )}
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

const brandQuickAdds = [
  { source: 'companyName', label: 'Company Name', fontSize: 24, fontWeight: 'bold', y: 160 },
  { source: 'brandName', label: 'Brand Name', fontSize: 32, fontWeight: 'bold', y: 200 },
];

const companyDetailAdds = [
  { source: 'companyAddress', label: 'Company Address', fontSize: 14, fontWeight: 'normal', y: 270 },
];

const socialQuickAdds = [
  { source: 'websiteUrl', label: 'Website URL', fontSize: 12, fontWeight: 'normal', y: 310, icon: 'websiteUrl' },
  { source: 'instagram', label: 'Instagram', fontSize: 12, fontWeight: 'normal', y: 340, icon: 'instagram' },
  { source: 'facebook', label: 'Facebook', fontSize: 12, fontWeight: 'normal', y: 360, icon: 'facebook' },
  { source: 'twitter', label: 'X (Twitter)', fontSize: 12, fontWeight: 'normal', y: 380, icon: 'twitter' },
  { source: 'linkedin', label: 'LinkedIn', fontSize: 12, fontWeight: 'normal', y: 400, icon: 'linkedin' },
  { source: 'youtube', label: 'YouTube', fontSize: 12, fontWeight: 'normal', y: 420, icon: 'youtube' },
  { source: 'tiktok', label: 'TikTok', fontSize: 12, fontWeight: 'normal', y: 440, icon: 'tiktok' },
  { source: 'pinterest', label: 'Pinterest', fontSize: 12, fontWeight: 'normal', y: 460, icon: 'pinterest' },
];

// Back page quick-adds — contact / CTA elements positioned for a closing page
const backCtaAdds = [
  { source: '_cta_headline', label: 'CTA Headline', fontSize: 28, fontWeight: 'bold', y: 180, defaultContent: 'Get in Touch' },
  { source: '_cta_body', label: 'CTA Body Text', fontSize: 14, fontWeight: 'normal', y: 230, defaultContent: 'We would love to hear from you. Reach out for orders, partnerships, or inquiries.' },
];

const backContactAdds = [
  { source: 'companyName', label: 'Company Name', fontSize: 18, fontWeight: 'bold', y: 320 },
  { source: 'companyAddress', label: 'Company Address', fontSize: 12, fontWeight: 'normal', y: 350 },
  { source: 'websiteUrl', label: 'Website', fontSize: 12, fontWeight: 'normal', y: 420, icon: 'websiteUrl' },
  { source: 'instagram', label: 'Instagram', fontSize: 12, fontWeight: 'normal', y: 445, icon: 'instagram' },
  { source: 'facebook', label: 'Facebook', fontSize: 12, fontWeight: 'normal', y: 465, icon: 'facebook' },
  { source: 'linkedin', label: 'LinkedIn', fontSize: 12, fontWeight: 'normal', y: 485, icon: 'linkedin' },
];

export default function PageListPanel({ onEditPage, tocCategories: _tocCategories, onScrollToPage: _onScrollToPage }) {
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
  const addElement = useCatalogPageStore((s) => s.addElement);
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

  const updateElement = useCatalogPageStore((s) => s.updateElement);

  const frontElements = useMemo(() => specialPages.page_front?.elements || [], [specialPages]);
  const elementBySource = useMemo(() => {
    const map = {};
    for (const el of frontElements) {
      if (el._source) map[el._source] = el;
    }
    return map;
  }, [frontElements]);

  const backElements = useMemo(() => specialPages.page_back?.elements || [], [specialPages]);
  const backElementBySource = useMemo(() => {
    const map = {};
    for (const el of backElements) {
      if (el._source) map[el._source] = el;
    }
    return map;
  }, [backElements]);

  // Effective text color for auto-seeded elements: page override → theme default.
  // Used both for the picker's initial display value and as the seed color for
  // newly-added elements so they match the user's intent from the first click.
  const frontTextColor = specialPages.page_front?.customTextColor || themeTextColor;
  const backTextColor = specialPages.page_back?.customTextColor || themeTextColor;

  function renderTextCheckboxes(items) {
    return items.map(({ source, label, fontSize, fontWeight, y, icon }) => (
      <CheckboxRow
        key={source}
        source={source}
        label={label}
        fontSize={fontSize}
        fontWeight={fontWeight}
        y={y}
        icon={icon}
        profileFields={profileFields}
        elementBySource={elementBySource}
        updateElement={updateElement}
        addElement={addElement}
        seedColor={frontTextColor}
      />
    ));
  }

  function renderBackPageCheckboxes(items) {
    return items.map(({ source, label, fontSize, fontWeight, y, icon, defaultContent }) => {
      const isCta = source.startsWith('_cta_');
      const isAddress = source === 'companyAddress';
      const value = isCta ? defaultContent : (isAddress ? formatAddress(profileFields) : profileFields[source]);
      const hasValue = isCta ? true : (isAddress
        ? Boolean(profileFields.companyAddress || profileFields.postalCode || profileFields.city)
        : Boolean(value));
      const el = backElementBySource[source];
      const isVisible = el ? !el.hidden : false;
      const Icon = icon ? socialIcons[icon] : null;

      return (
        <label key={source} className="flex items-center gap-2 text-xs text-gray-500">
          <input
            type="checkbox"
            checked={!!isVisible}
            disabled={!hasValue}
            onChange={(e) => {
              const store = useCatalogPageStore.getState();
              store.snapshot();
              const currentEl = store.specialPages.page_back?.elements.find((x) => x._source === source);
              const content = isCta ? defaultContent : (isAddress ? formatAddress(profileFields) : value);
              if (e.target.checked) {
                if (currentEl) {
                  store.updateElement('page_back', currentEl.id, { hidden: false, content });
                } else {
                  store.addElement('page_back', {
                    type: 'text',
                    _source: source,
                    content,
                    x: 24,
                    y,
                    width: 746,
                    height: isAddress ? Math.round(fontSize * 1.8 * 3) : Math.round(fontSize * 1.8),
                    fontFamily: 'Georgia',
                    fontSize,
                    fontWeight,
                    fontStyle: 'normal',
                    textAlign: 'center',
                    color: backTextColor || '#1e293b',
                  });
                }
              } else {
                if (currentEl) store.updateElement('page_back', currentEl.id, { hidden: true });
              }
            }}
            className="rounded"
          />
          {Icon && <Icon className="w-3.5 h-3.5 text-gray-400" />}
          {label}
        </label>
      );
    });
  }

  function handleTocEdit() {
    onEditPage('page_toc');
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
            {specialPages.page_front?.enabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); onEditPage('page_front'); }}
                className="text-gray-300 hover:text-indigo-500 transition-colors"
                title="Edit page"
              >
                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
              </span>
            )}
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
              {renderTextCheckboxes(brandQuickAdds)}
              {renderTextCheckboxes(companyDetailAdds)}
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
              {renderTextCheckboxes(socialQuickAdds)}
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
            {specialPages.page_toc?.enabled && (
              <button
                onClick={handleTocEdit}
                className="text-gray-300 hover:text-indigo-500 transition-colors"
                title="Edit page"
              >
                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
              </button>
            )}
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
        onEditPage={onEditPage}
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
        onEditPage={onEditPage}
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
            {specialPages.page_back?.enabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); onEditPage('page_back'); }}
                className="text-gray-300 hover:text-indigo-500 transition-colors"
                title="Edit page"
              >
                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
              </span>
            )}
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

              {/* CTA Elements */}
              <details className="group" open>
                <summary className="text-xs font-medium text-gray-500 cursor-pointer select-none flex items-center gap-1 hover:text-gray-700">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" className="shrink-0 text-gray-400 transition-transform duration-150 -rotate-90 group-open:rotate-0">
                    <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Call to Action
                </summary>
                <div className="ml-3 mt-1 flex flex-col gap-1.5">
                  {renderBackPageCheckboxes(backCtaAdds)}
                </div>
              </details>

              {/* Contact Details */}
              <details className="group/contact">
                <summary className="text-xs font-medium text-gray-500 cursor-pointer select-none flex items-center gap-1 hover:text-gray-700">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" className="shrink-0 text-gray-400 transition-transform duration-150 -rotate-90 group-open/contact:rotate-0">
                    <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Contact & Social
                </summary>
                <div className="ml-3 mt-1 flex flex-col gap-1.5">
                  {renderBackPageCheckboxes(backContactAdds)}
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

function BrandCard({ specialPages, profileFields, onEditPage, togglePage, navigate, basePath, collapsed, onToggleCollapsed }) {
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
          {enabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onEditPage('page_brand'); }}
              className="text-gray-300 hover:text-indigo-500 transition-colors"
              title="Edit page"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
            </span>
          )}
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

function SeasonCard({ specialPages, profileFields, onEditPage, togglePage, navigate: _navigate, basePath: _basePath, collapsed, onToggleCollapsed }) {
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
          {enabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onEditPage('page_season'); }}
              className="text-gray-300 hover:text-indigo-500 transition-colors"
              title="Edit page"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
            </span>
          )}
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
