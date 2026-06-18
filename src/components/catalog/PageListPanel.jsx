import { useState } from 'react';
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

export default function PageListPanel({ onEditPage, tocCategories: _tocCategories, onScrollToPage: _onScrollToPage }) {
  const navigate = useNavigate();
  const isDemo = window.location.pathname.startsWith('/demo');
  const basePath = isDemo ? '/demo' : '';

  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const pageOrder = useCatalogPageStore((s) => s.pageOrder);
  const togglePage = useCatalogPageStore((s) => s.togglePage);
  const addFreePage = useCatalogPageStore((s) => s.addFreePage);
  const removeFreePage = useCatalogPageStore((s) => s.removeFreePage);
  const updatePageLabel = useCatalogPageStore((s) => s.updatePageLabel);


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



  // User-added blank pages, in their catalog order (pageOrder). These carry no
  // structured template — just free objects (text / images / brand assets) on a
  // blank surface. Reordering them lives in the page rail; here we just add,
  // open, rename and delete.
  const freePages = pageOrder
    .map((entry) => specialPages[entry.id])
    .filter((p) => p && p.type === 'free');

  // Add a blank page, open it for editing and scroll it into view once rendered.
  const onAddPage = () => {
    const id = addFreePage();
    onEditPage?.(id);
    setTimeout(() => {
      document.querySelector(`[data-special-page-id="${id}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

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

      {/* Custom blank pages — only shown once at least one exists. */}
      {freePages.length > 0 && (
        <>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', letterSpacing: '0.08em', margin: '14px 2px 8px' }}>
            Custom pages
          </div>
          {freePages.map((p) => (
            <FreePageCard
              key={p.id}
              page={p}
              onOpen={() => {
                onEditPage?.(p.id);
                document.querySelector(`[data-special-page-id="${p.id}"]`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              onRename={(label) => updatePageLabel(p.id, label)}
              onDelete={() => { if (window.confirm(`Delete "${p.label}"?`)) removeFreePage(p.id); }}
            />
          ))}
        </>
      )}

      {/* Add a blank page to populate with free text / images / brand assets. */}
      <button
        onClick={onAddPage}
        className="w-full rounded-xl p-3 mt-3 flex items-center justify-center gap-2 transition-colors"
        style={{ border: '1px dashed var(--rule-2)', color: 'var(--fg-3)', background: 'transparent' }}
        title="Add a blank page — drop in free text, images or brand assets. Reorder it in the page rail."
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <span className="text-[13px] font-medium">Add empty page</span>
      </button>
    </div>
  );
}

// A user-added blank page row: click to open it on the canvas, double-click the
// title to rename, × to delete. No on/off toggle — a custom page exists only
// while the user wants it (delete removes it). Reordering is in the page rail.
function FreePageCard({ page, onOpen, onRename, onDelete }) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(page.label);

  const commit = () => {
    const v = draft.trim();
    if (v && v !== page.label) onRename(v);
    else setDraft(page.label);
    setRenaming(false);
  };

  return (
    <div className="rounded-xl p-3 mb-3 flex items-center justify-between gap-2" style={CARD}>
      {renaming ? (
        <input
          autoFocus value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setDraft(page.label); setRenaming(false); } }}
          className="text-[13px] font-medium flex-1 min-w-0 bg-transparent outline-none"
          style={{ color: 'var(--fg)', borderBottom: '1px solid var(--accent)' }}
        />
      ) : (
        <button
          onClick={onOpen}
          onDoubleClick={() => { setDraft(page.label); setRenaming(true); }}
          className="text-[13px] font-medium flex-1 min-w-0 text-left truncate"
          style={{ color: 'var(--fg)' }}
          title="Click to open · double-click to rename"
        >
          {page.label}
        </button>
      )}
      <button
        onClick={onDelete}
        className="flex-shrink-0 opacity-50 hover:opacity-100 transition-opacity"
        style={{ color: 'var(--fg-3)' }}
        title="Delete page"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        </svg>
      </button>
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
