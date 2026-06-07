import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNavigate } from 'react-router-dom';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import ToggleSwitch from './ToggleSwitch';
import { useT } from '../../i18n/useI18n';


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
  const togglePage = useCatalogPageStore((s) => s.togglePage);
  const _addFreePage = useCatalogPageStore((s) => s.addFreePage);
  const _removeFreePage = useCatalogPageStore((s) => s.removeFreePage);
  const _reorderPage = useCatalogPageStore((s) => s.reorderPage);
  const _removeElement = useCatalogPageStore((s) => s.removeElement);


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

      {/* Front Page — appearance now lives in the right Inspector. The left
          panel keeps only the on/off (which pages are active); clicking the
          cover on the canvas opens its full composition controls. */}
      {specialPages.page_front?.enabled && !collapsedCards.page_front && (
        <div className="ml-3 mt-1 mb-1">
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Click the front page in the preview to edit its style, image, text and contact details in the Inspector.
          </p>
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
          <div className="ml-1 mt-2">
            <p className="text-[11px] text-gray-400 leading-relaxed">
              Click the contents page in the preview to edit its title, list options and style in the Inspector.
            </p>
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
          <div className="ml-3 mt-1 mb-1">
            <p className="text-[11px] text-gray-400 leading-relaxed">
              Click the back page in the preview to edit its style, image, text and contact details in the Inspector.
            </p>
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

      {/* When enabled: appearance + story live in the right Inspector. */}
      {enabled && !collapsed && (
        <div className="ml-1 mt-2">
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Click the brand page in the preview to edit its layout, image, story and style in the Inspector.
            {!hasBrandData && <> Or <ProfileLink navigate={navigate} basePath={basePath}>set it up in Profile</ProfileLink>.</>}
          </p>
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

      {/* When enabled: appearance + text live in the right Inspector. */}
      {enabled && !collapsed && (
        <div className="ml-1 mt-2">
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Click the collection page in the preview to edit its image, title, description and style in the Inspector.
          </p>
        </div>
      )}
    </div>
  );
}
