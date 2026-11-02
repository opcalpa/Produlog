import { useState } from 'react';
import { readImageFiles } from '../../lib/imageUpload';
import { useShallow } from 'zustand/react/shallow';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useImageStore from '../../store/useImageStore';
import { socialIcons } from '../icons/SocialIcons';
import { COVER_SOCIAL_OBJECTS, socialDisplay } from '../../lib/coverObjects';
import { useT } from '../../i18n/useI18n';
import PixabaySearchModal from '../images/PixabaySearchModal';
import { ensureFolder } from '../../lib/imageFolders';

function SubMenu({ label, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center justify-between">
        {label}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-2 text-gray-400">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-full top-0 -ml-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[200px] z-50">
          {children}
        </div>
      )}
    </div>
  );
}

function MenuItem({ label, onClick, icon, disabled }) {
  return (
    <button
      className={`w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 ${disabled ? 'text-gray-300 cursor-default' : 'text-gray-700 hover:bg-gray-50'}`}
      onClick={disabled ? undefined : onClick}
    >
      {icon && <span className="w-4 h-4 flex items-center justify-center text-gray-400">{icon}</span>}
      {label}
    </button>
  );
}

function Divider() {
  return <div className="border-t border-gray-100 my-1" />;
}

function SectionLabel({ label }) {
  return <div className="px-3 py-1 text-[10px] font-medium text-gray-400 uppercase tracking-wider">{label}</div>;
}

export default function CanvasContextMenu({
  contextMenu,
  editor,
  onClose,
  onRequestReplaceImage,
}) {
  const t = useT();
  const [showPixabay, setShowPixabay] = useState(false);
  const folders = useImageStore((s) => s.folders);
  const addFolder = useImageStore((s) => s.addFolder);
  const addImage = useImageStore((s) => s.addImage);
  const setFolderTypes = useImageStore((s) => s.setFolderTypes);
  const profileFields = useProfileStore(useShallow((s) => ({
    companyName: s.companyName,
    companyAddress: s.companyAddress,
    brandName: s.brandName,
    brandLogo: s.brandLogo,
    websiteUrl: s.websiteUrl,
    email: s.email,
    instagram: s.instagram,
    facebook: s.facebook,
    twitter: s.twitter,
    linkedin: s.linkedin,
    youtube: s.youtube,
    tiktok: s.tiktok,
    pinterest: s.pinterest,
  })));

  if (!contextMenu) return null;

  const ctxIds = contextMenu.effectiveIds ?? [];
  const ctxHasSelection = ctxIds.length > 0;
  const ctxMultiSelect = ctxIds.length >= 2;
  const { canvasX, canvasY } = contextMenu;

  // Identify single selected element for typespecific actions (image replace)
  const singleSelectedElement = ctxIds.length === 1
    ? editor.page?.elements.find((el) => el.id === ctxIds[0])
    : null;
  const isImageElement = singleSelectedElement?.type === 'image';

  function addTextElement(content, opts = {}) {
    const { addElement } = useCatalogPageStore.getState();
    const pageId = editor.page?.id;
    if (!pageId) return;
    addElement(pageId, {
      type: 'text',
      content,
      x: canvasX,
      y: canvasY,
      width: 320,
      height: Math.round((opts.fontSize || 14) * 1.8),
      fontFamily: opts.fontFamily || 'Georgia',
      fontSize: opts.fontSize || 14,
      fontWeight: opts.fontWeight || 'normal',
      fontStyle: 'normal',
      textAlign: opts.textAlign || 'center',
      color: opts.color || '#1e293b',
      ...(opts._source ? { _source: opts._source } : {}),
    });
    onClose();
  }

  function addProfileText(source, fontSize = 14, fontWeight = 'normal') {
    const value = profileFields[source];
    if (!value) return;
    // Samma korta kanal-form som kontaktblocket sätter (socialDisplay) — ett
    // fritt objekt får inte säga "https://www.instagram.com/…" när blocket
    // bredvid säger "@handle". Bara kanalfälten formas; namn och adress är text
    // och skulle bara ta skada av en handtags-tolkning.
    const isChannel = COVER_SOCIAL_OBJECTS.some((o) => o.source === source);
    addTextElement(isChannel ? (socialDisplay(source, value) || value) : value, { fontSize, fontWeight, _source: source });
  }

  function handleAddBackgroundImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const [hit] = await readImageFiles([file], { maxSize: 2400 });
      if (!hit) return;
      const { dataUrl, width, height } = hit;
      if (width) { editor.setBackground(dataUrl, width, height); return; }
      const img = new Image();
      img.onload = () => editor.setBackground(dataUrl, img.width, img.height);
      img.src = dataUrl;
    };
    input.click();
    onClose();
  }

  const socialItems = [
    { source: 'websiteUrl', label: t('ctxWebsite'), icon: 'websiteUrl' },
    { source: 'email', label: 'E-mail', icon: 'email' },
    { source: 'instagram', label: 'Instagram', icon: 'instagram' },
    { source: 'facebook', label: 'Facebook', icon: 'facebook' },
    { source: 'twitter', label: 'X (Twitter)', icon: 'twitter' },
    { source: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
    { source: 'youtube', label: 'YouTube', icon: 'youtube' },
    { source: 'tiktok', label: 'TikTok', icon: 'tiktok' },
    { source: 'pinterest', label: 'Pinterest', icon: 'pinterest' },
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-50"
        onClick={onClose}
        onContextMenu={(e) => { e.preventDefault(); onClose(); }}
      />
      <div
        className="pl-grid-menu fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[200px]"
        style={{
          left: Math.min(contextMenu.clientX, window.innerWidth - 240),
          top: Math.min(contextMenu.clientY, window.innerHeight - 500),
        }}
      >
        {/* Universal clipboard actions — only when selection or clipboard present */}
        {(ctxHasSelection || editor.hasClipboard?.()) && (
          <>
            {ctxHasSelection && (
              <>
                <MenuItem
                  label={`${t('copy')}${ctxIds.length > 1 ? ` (${ctxIds.length})` : ''}`}
                  onClick={() => { editor.copySelection(ctxIds); onClose(); }}
                  icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>}
                />
                <MenuItem
                  label={`${t('cut')}${ctxIds.length > 1 ? ` (${ctxIds.length})` : ''}`}
                  onClick={() => { editor.cutSelection(ctxIds); onClose(); }}
                  icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" /><line x1="8.12" y1="8.12" x2="12" y2="12" /></svg>}
                />
                <MenuItem
                  label={`${t('duplicate')}${ctxIds.length > 1 ? ` (${ctxIds.length})` : ''}`}
                  onClick={() => { editor.duplicateSelection(ctxIds); onClose(); }}
                  icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>}
                />
              </>
            )}
            {editor.hasClipboard?.() && (
              <MenuItem
                label={t('paste')}
                onClick={() => { editor.pasteFromClipboard(); onClose(); }}
                icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" /></svg>}
              />
            )}
            <Divider />
          </>
        )}

        {/* Type-specific: image element */}
        {isImageElement && (
          <>
            <MenuItem
              label={t('replaceImage')}
              onClick={() => { onRequestReplaceImage?.(singleSelectedElement); onClose(); }}
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /><path d="M16 3l4 4-4 4" /></svg>}
            />
            <Divider />
          </>
        )}

        {/* Add elements */}
        <MenuItem
          label={t('ctxAddText')}
          onClick={() => { editor.handleAddTextAt(canvasX, canvasY); onClose(); }}
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7V4h16v3M9 20h6M12 4v16" /></svg>}
        />
        <MenuItem
          label={t('ctxAddImage')}
          onClick={() => { editor.handleAddImageAt(canvasX, canvasY); onClose(); }}
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>}
        />
        <MenuItem
          label={t('ctxSetBgImage')}
          onClick={handleAddBackgroundImage}
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 16l5-5 5 5" /><path d="M14 14l3-3 4 4" /></svg>}
        />
        <MenuItem
          label={t('ctxPixabayBg')}
          onClick={() => setShowPixabay(true)}
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>}
        />

        {/* Re-add the structured contact MODULE on a cover once it's been
            removed (× on canvas / Contact toggle off). Only shown when relevant. */}
        {['front', 'back'].includes(editor.page?.type) && editor.page?.includeContact === false && (
          <MenuItem
            label={t('ctxAddContactBlock')}
            onClick={() => {
              const { setPageColors } = useCatalogPageStore.getState();
              if (editor.page?.id) setPageColors(editor.page.id, { includeContact: true });
              onClose();
            }}
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16v12H5.17L4 17.17V4z" /><path d="M8 9h8M8 12h5" /></svg>}
          />
        )}

        <Divider />

        {/* Company Details submenu */}
        <SubMenu label={t('ctxCompanyDetails')}>
          <MenuItem
            label={t('ctxCompanyName')}
            onClick={() => addProfileText('companyName', 24, 'bold')}
            disabled={!profileFields.companyName}
          />
          <MenuItem
            label={t('ctxBrandName')}
            onClick={() => addProfileText('brandName', 32, 'bold')}
            disabled={!profileFields.brandName}
          />
          <MenuItem
            label={t('ctxCompanyAddress')}
            onClick={() => addProfileText('companyAddress', 12)}
            disabled={!profileFields.companyAddress}
          />

          <Divider />
          <SectionLabel label={t('ctxSocialMedia')} />

          {socialItems.map(({ source, label, icon }) => {
            const Icon = socialIcons[icon];
            return (
              <MenuItem
                key={source}
                label={label}
                onClick={() => addProfileText(source, 12)}
                disabled={!profileFields[source]}
                icon={Icon ? <Icon className="w-3.5 h-3.5" /> : null}
              />
            );
          })}
        </SubMenu>

        {/* Brand Logo */}
        {profileFields.brandLogo && (
          <MenuItem
            label={t('ctxAddBrandLogo')}
            onClick={() => {
              const { addElement } = useCatalogPageStore.getState();
              const pageId = editor.page?.id;
              if (!pageId) return;
              addElement(pageId, {
                type: 'image',
                _source: 'brandLogo',
                src: profileFields.brandLogo,
                x: canvasX, y: canvasY,
                width: 160, height: 100,
              });
              onClose();
            }}
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" /></svg>}
          />
        )}

        {/* Selection-dependent options */}
        {ctxHasSelection && (
          <>
            <Divider />
            <SectionLabel label={t('ctxAlignToPage')} />
            <div className="px-2 py-1 flex gap-1">
              {[
                { dir: 'left', label: t('alignLeft'), icon: 'M4 4v16M7 6h10M7 12h7' },
                { dir: 'centerH', label: t('alignCenter'), icon: 'M12 4v16M6 6h12M7 12h10' },
                { dir: 'right', label: t('alignRight'), icon: 'M20 4v16M7 6h10M10 12h7' },
              ].map(({ dir, label, icon }) => (
                <button
                  key={dir}
                  title={label}
                  onClick={() => editor.alignToPage(dir)}
                  className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-gray-600 flex items-center justify-center"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={icon} /></svg>
                </button>
              ))}
            </div>
            <div className="px-2 pb-1 flex gap-1">
              {[
                { dir: 'top', label: t('alignTop'), icon: 'M4 4h16M6 7v10M12 7v7' },
                { dir: 'centerV', label: t('alignMiddle'), icon: 'M4 12h16M6 6v12M12 7v10' },
                { dir: 'bottom', label: t('alignBottom'), icon: 'M4 20h16M6 7v10M12 10v7' },
              ].map(({ dir, label, icon }) => (
                <button
                  key={dir}
                  title={label}
                  onClick={() => editor.alignToPage(dir)}
                  className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-gray-600 flex items-center justify-center"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={icon} /></svg>
                </button>
              ))}
            </div>
          </>
        )}

        {ctxMultiSelect && (
          <>
            <Divider />
            <SectionLabel label={t('ctxAlignToEachOther')} />
            <div className="px-2 py-1 flex gap-1">
              {[['left', 'alignLeft'], ['centerH', 'alignCenter'], ['right', 'alignRight']].map(([dir, k]) => (
                <button
                  key={dir}
                  title={t(k)}
                  onClick={() => editor.alignToSelection(dir)}
                  className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-xs text-gray-600"
                >
                  {t(k)}
                </button>
              ))}
            </div>
            <div className="px-2 pb-1 flex gap-1">
              {[['top', 'alignTop'], ['centerV', 'alignMiddle'], ['bottom', 'alignBottom']].map(([dir, k]) => (
                <button
                  key={dir}
                  title={t(k)}
                  onClick={() => editor.alignToSelection(dir)}
                  className="flex-1 py-1 rounded border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 text-xs text-gray-600"
                >
                  {t(k)}
                </button>
              ))}
            </div>
          </>
        )}

        {ctxHasSelection && (
          <>
            <Divider />
            <SectionLabel label={t('orderSection')} />
            <MenuItem
              label={t('bringToFrontLabel')}
              onClick={() => { editor.handleLayerAction('bringToFront'); onClose(); }}
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12" rx="1" /><path d="M2 10V4a2 2 0 0 1 2-2h6" /></svg>}
            />
            <MenuItem
              label={t('moveForwardLabel')}
              onClick={() => { editor.handleLayerAction('moveForward'); onClose(); }}
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="17 11 12 6 7 11" /><polyline points="17 18 12 13 7 18" /></svg>}
            />
            <MenuItem
              label={t('moveBackLabel')}
              onClick={() => { editor.handleLayerAction('moveBack'); onClose(); }}
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="7 13 12 18 17 13" /><polyline points="7 6 12 11 17 6" /></svg>}
            />
            <MenuItem
              label={t('sendToBackLabel')}
              onClick={() => { editor.handleLayerAction('sendToBack'); onClose(); }}
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="12" height="12" rx="1" /><path d="M22 14v6a2 2 0 0 1-2 2h-6" /></svg>}
            />

            <Divider />
            <button
              className="w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
              onClick={() => { editor.handleDelete(); onClose(); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
              {t('delete')}{ctxIds.length > 1 ? ` (${ctxIds.length})` : ''}
            </button>
          </>
        )}
      </div>

      {showPixabay && (
        <PixabaySearchModal
          mode="design"
          onClose={() => setShowPixabay(false)}
          onPick={(payload) => {
            // 1) Set as the page background — same flow as the file-upload path.
            editor.setBackground(payload.src, payload.width, payload.height);
            // 2) Mirror a copy into the canonical "Catalog Assets" folder
            //    (auto-typed 'catalog' so it surfaces in the ASSETS panel)
            //    so the user's library accrues even when they search ad-hoc
            //    from Design.
            const assetsId = ensureFolder(folders, addFolder, 'Catalog Assets', { types: ['catalog'], setFolderTypes });
            const cat = payload.category || 'mood';
            addImage(assetsId, {
              name: payload.name,
              src: payload.src,
              source: payload.source,
              sourceId: payload.sourceId,
              fetchedAt: payload.fetchedAt,
              naturalWidth: payload.width,
              naturalHeight: payload.height,
              tags: { roles: [], skus: [], categories: [], tags: [cat], autoTagged: false },
            });
            onClose();
          }}
        />
      )}
    </>
  );
}
