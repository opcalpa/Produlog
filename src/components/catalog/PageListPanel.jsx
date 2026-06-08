import { useShallow } from 'zustand/react/shallow';
import { useNavigate } from 'react-router-dom';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import ToggleSwitch from './ToggleSwitch';

// Direction-B page cards. Each card is just title + on/off toggle now — the
// old per-card "click the preview to edit…" paragraphs were near-identical on
// every card (redundant), and the collapse chevron only existed to hide that
// body. One overarching hint sits at the top of the panel; the specific detail
// is a hover tooltip on each card (the card's `title`). Contextual setup hints
// (Story/Collection → "Set up in Profile") stay because they're actionable.
const CARD = { background: 'var(--bg-2)', border: '1px solid var(--rule)' };
const TITLE = { color: 'var(--fg)' };
const HINT = { fontSize: 10, color: 'var(--fg-4)', lineHeight: 1.5 };

function PageCard({ id, title, enabled, onToggle, hint, children }) {
  return (
    <div id={id} className="rounded-xl p-3 mb-3" style={CARD} title={hint}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium" style={TITLE}>{title}</span>
        <ToggleSwitch checked={enabled} onChange={onToggle} />
      </div>
      {children}
    </div>
  );
}

const HINTS = {
  front: 'Click the front page in the preview to edit its style, image, text and contact details.',
  index: 'Click the contents page in the preview to edit its title, list options and style.',
  story: 'Click the brand page in the preview to edit its layout, image, story and style.',
  collection: 'Click the collection page in the preview to edit its image, title, description and style.',
  back: 'Click the back page in the preview to edit its style, image, text and contact details.',
};

export default function PageListPanel({ onEditPage: _onEditPage, tocCategories: _tocCategories, onScrollToPage: _onScrollToPage }) {
  const navigate = useNavigate();
  const isDemo = window.location.pathname.startsWith('/demo');
  const basePath = isDemo ? '/demo' : '';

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
      {/* One overarching hint — replaces the redundant per-card paragraphs. */}
      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, margin: '0 2px 10px' }}>
        Toggle pages on or off. Click a page in the preview to edit its content and style in the Inspector.
      </p>

      <PageCard id="page-card-front" title="Front" hint={HINTS.front}
        enabled={specialPages.page_front?.enabled || false}
        onToggle={() => togglePage('page_front')} />

      <PageCard id="page-card-toc" title="Index" hint={HINTS.index}
        enabled={specialPages.page_toc?.enabled || false}
        onToggle={() => togglePage('page_toc')} />

      <BrandCard specialPages={specialPages} profileFields={profileFields} togglePage={togglePage} navigate={navigate} basePath={basePath} />

      <SeasonCard specialPages={specialPages} profileFields={profileFields} togglePage={togglePage} />

      <PageCard id="page-card-back" title="Back" hint={HINTS.back}
        enabled={specialPages.page_back?.enabled || false}
        onToggle={() => togglePage('page_back')} />
    </div>
  );
}

function ProfileLink({ children }) {
  return (
    <button
      onClick={() => useProfileDrawer.getState().openProfile()}
      className="underline underline-offset-2"
      style={{ fontSize: 10, color: 'var(--accent)' }}
    >
      {children}
    </button>
  );
}

function BrandCard({ specialPages, profileFields, togglePage, navigate, basePath }) {
  const hasBrandData = Boolean(profileFields.brandStory || profileFields.brandImage);
  const enabled = specialPages.page_brand?.enabled || false;

  return (
    <PageCard id="page-card-brand" title="Story" hint={HINTS.story}
      enabled={enabled} onToggle={() => togglePage('page_brand')}>
      {/* Actionable setup hint — only when there's nothing to show yet. */}
      {!hasBrandData && (
        <p style={{ ...HINT, marginTop: 6 }}>
          <ProfileLink navigate={navigate} basePath={basePath}>Set up in Profile</ProfileLink> to add your brand story and image.
        </p>
      )}
    </PageCard>
  );
}

function SeasonCard({ specialPages, profileFields, togglePage }) {
  const hasSeasonData = Boolean(profileFields.seasonTitle || profileFields.seasonImage);
  const enabled = specialPages.page_season?.enabled || false;

  return (
    <PageCard id="page-card-season" title="Collection" hint={HINTS.collection}
      enabled={enabled} onToggle={() => togglePage('page_season')}>
      {!hasSeasonData && (
        <p style={{ ...HINT, marginTop: 6 }}>
          Add a season title, image and description in the Inspector to showcase your collection.
        </p>
      )}
    </PageCard>
  );
}
