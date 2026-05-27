import { useState, useRef, useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNavigate } from 'react-router-dom';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import { socialIcons } from '../icons/SocialIcons';
import ToggleSwitch from './ToggleSwitch';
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

function CheckboxRow({ source, label, fontSize, fontWeight, y, icon, profileFields, elementBySource, updateElement, addElement, seedColor }) {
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

function ImageUploadButton({ hasImage, onUpload, onClear }) {
  return (
    <span className="flex items-center gap-1.5">
      {hasImage ? (
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Image set" />
          <button onClick={onClear} className="text-[10px] text-red-400 hover:text-red-600">Remove</button>
        </>
      ) : (
        <button
          className="text-[10px] text-indigo-500 hover:text-indigo-700 italic"
          onClick={() => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => onUpload(reader.result);
              reader.readAsDataURL(file);
            };
            input.click();
          }}
        >
          Upload...
        </button>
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

export default function PageListPanel({ onEditPage, tocCategories, onScrollToPage }) {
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
  const addFreePage = useCatalogPageStore((s) => s.addFreePage);
  const removeFreePage = useCatalogPageStore((s) => s.removeFreePage);
  const reorderPage = useCatalogPageStore((s) => s.reorderPage);
  const addElement = useCatalogPageStore((s) => s.addElement);
  const removeElement = useCatalogPageStore((s) => s.removeElement);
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

  const frontElements = specialPages.page_front?.elements || [];
  const elementBySource = useMemo(() => {
    const map = {};
    for (const el of frontElements) {
      if (el._source) map[el._source] = el;
    }
    return map;
  }, [frontElements]);

  const backElements = specialPages.page_back?.elements || [];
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
  const visibleEntries = pageOrder.filter((entry) => {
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

          {/* Logo checkbox */}
          <label className="flex items-center gap-2 text-xs text-gray-500">
            <input
              type="checkbox"
              checked={!!elementBySource.brandLogo && !elementBySource.brandLogo.hidden}
              disabled={!profileFields.brandLogo}
              onChange={(e) => {
                const store = useCatalogPageStore.getState();
                store.snapshot();
                const currentEl = store.specialPages.page_front?.elements.find((x) => x._source === 'brandLogo');
                if (e.target.checked) {
                  if (currentEl) {
                    store.updateElement('page_front', currentEl.id, { hidden: false, src: profileFields.brandLogo });
                  } else {
                    store.addElement('page_front', {
                      type: 'image',
                      _source: 'brandLogo',
                      src: profileFields.brandLogo,
                      x: 317,
                      y: 80,
                      width: 160,
                      height: 100,
                    });
                  }
                } else {
                  if (currentEl) store.updateElement('page_front', currentEl.id, { hidden: true });
                }
              }}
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

              {/* Logo on back page */}
              <label className="flex items-center gap-2 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={!!backElementBySource.brandLogo && !backElementBySource.brandLogo.hidden}
                  disabled={!profileFields.brandLogo}
                  onChange={(e) => {
                    const store = useCatalogPageStore.getState();
                    store.snapshot();
                    const currentEl = store.specialPages.page_back?.elements.find((x) => x._source === 'brandLogo');
                    if (e.target.checked) {
                      if (currentEl) {
                        store.updateElement('page_back', currentEl.id, { hidden: false, src: profileFields.brandLogo });
                      } else {
                        store.addElement('page_back', {
                          type: 'image',
                          _source: 'brandLogo',
                          src: profileFields.brandLogo,
                          x: 317,
                          y: 60,
                          width: 160,
                          height: 100,
                        });
                      }
                    } else {
                      if (currentEl) store.updateElement('page_back', currentEl.id, { hidden: true });
                    }
                  }}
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

function ProfileLink({ navigate, basePath, children }) {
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
            <ImageUploadButton
              hasImage={!!profileFields.brandImage}
              onUpload={(dataUrl) => useProfileStore.getState().setField('brandImage', dataUrl)}
              onClear={() => useProfileStore.getState().setField('brandImage', '')}
            />
          </label>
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

function SeasonCard({ specialPages, profileFields, onEditPage, togglePage, navigate, basePath, collapsed, onToggleCollapsed }) {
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
            <ImageUploadButton
              hasImage={!!profileFields.seasonImage}
              onUpload={(dataUrl) => useProfileStore.getState().setField('seasonImage', dataUrl)}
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
        </div>
      )}
    </div>
  );
}

function DraggablePageList({ entries, specialPages, pageOrder, onEditPage, onScrollToPage, removeFreePage }) {
  const t = useT();
  const [dragIdx, setDragIdx] = useState(null);
  const [dropIdx, setDropIdx] = useState(null);
  const dragStartY = useRef(null);

  function handleDragStart(e, idx) {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
    // Make drag image slightly transparent
    if (e.target) {
      setTimeout(() => e.target.style.opacity = '0.5', 0);
    }
  }

  function handleDragEnd(e) {
    if (e.target) e.target.style.opacity = '1';
    if (dragIdx !== null && dropIdx !== null && dragIdx !== dropIdx) {
      // Map visible entry indices back to pageOrder indices
      const fromEntry = entries[dragIdx];
      const toEntry = entries[dropIdx] || entries[entries.length - 1];
      const fromId = fromEntry?.type === 'data' ? '__data_pages__' : fromEntry?.id;
      const toId = toEntry?.type === 'data' ? '__data_pages__' : toEntry?.id;
      if (fromId && toId) {
        const order = [...pageOrder];
        const fromOrderIdx = order.findIndex((e) => e.id === fromId);
        let toOrderIdx = order.findIndex((e) => e.id === toId);
        if (fromOrderIdx >= 0 && toOrderIdx >= 0 && fromOrderIdx !== toOrderIdx) {
          const [moved] = order.splice(fromOrderIdx, 1);
          // Adjust target index after removal
          if (toOrderIdx > fromOrderIdx) toOrderIdx--;
          const insertAt = dropIdx > dragIdx ? toOrderIdx + 1 : toOrderIdx;
          order.splice(insertAt, 0, moved);
          useCatalogPageStore.getState().setPageOrder?.(order);
        }
      }
    }
    setDragIdx(null);
    setDropIdx(null);
  }

  function handleDragOver(e, idx) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    // Determine if we're in the top or bottom half of the item
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const insertIdx = e.clientY < midY ? idx : idx + 1;
    setDropIdx(insertIdx);
  }

  function handleClick(e, idx, entry) {
    // Only handle clicks on the row itself, not on buttons
    if (e.target.closest('button')) return;
    if (onScrollToPage) onScrollToPage(idx);
  }

  return (
    <div
      className="flex flex-col gap-1.5"
      onDragLeave={(e) => {
        // Only clear if leaving the container entirely
        if (!e.currentTarget.contains(e.relatedTarget)) setDropIdx(null);
      }}
    >
      {entries.map((entry, idx) => {
        const isData = entry.type === 'data';
        const page = isData ? null : specialPages[entry.id];
        const isDragging = dragIdx === idx;

        return (
          <div key={isData ? '__data_pages__' : entry.id}>
            {/* Drop indicator line — before this item */}
            {dropIdx === idx && dragIdx !== idx && dragIdx !== idx - 1 && (
              <div className="h-0.5 bg-blue-500 mx-1 rounded-full" />
            )}
            <div
              draggable
              onDragStart={(e) => handleDragStart(e, idx)}
              onDragEnd={handleDragEnd}
              onDragOver={(e) => handleDragOver(e, idx)}
              onClick={(e) => handleClick(e, idx, entry)}
              className={`flex items-center gap-1 px-3 py-2.5 text-xs transition-all rounded-lg border border-gray-100
                ${isDragging ? 'opacity-50' : ''}
                ${isData ? 'bg-gray-50' : 'bg-white hover:border-gray-200 hover:shadow-sm cursor-pointer'}
                group/item`}
            >
              {/* Drag handle */}
              <div className="cursor-grab active:cursor-grabbing p-0.5 -ml-0.5 mr-0.5 rounded hover:bg-gray-200 transition-colors">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" className="text-gray-300 group-hover/item:text-gray-400">
                  <circle cx="5" cy="3" r="1.3" /><circle cx="11" cy="3" r="1.3" />
                  <circle cx="5" cy="8" r="1.3" /><circle cx="11" cy="8" r="1.3" />
                  <circle cx="5" cy="13" r="1.3" /><circle cx="11" cy="13" r="1.3" />
                </svg>
              </div>
              <span className={`flex-1 truncate select-none ${isData ? 'text-gray-500 font-medium' : ''}`}>
                {isData ? t('dataPages') : page?.label}
              </span>
              {!isData && (
                <div className="flex items-center gap-0.5 opacity-0 group-hover/item:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); onEditPage(entry.id); }}
                    className="text-gray-400 hover:text-blue-600 p-1 rounded hover:bg-blue-50"
                    title="Edit page"
                  >
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
                  </button>
                  {page?.type === 'free' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); removeFreePage(entry.id); }}
                      className="text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50"
                      title="Delete page"
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  )}
                </div>
              )}
            </div>
            {/* Drop indicator line — after last item */}
            {idx === entries.length - 1 && dropIdx === entries.length && dragIdx !== idx && (
              <div className="h-0.5 bg-blue-500 mx-1 rounded-full" />
            )}
          </div>
        );
      })}
    </div>
  );
}
