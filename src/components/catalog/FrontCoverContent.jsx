import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pickTextColor } from '../../utils/contrast';
import { pageTextStyle } from '../../lib/pageTextStyle';
import EditablePageText from './EditablePageText';

const EID = { frontEyebrow: 'front-eyebrow', frontTitle: 'front-title' };
// Field (page-data key) → universal semantic text-role. Each text keeps a
// unique eid (per-element override) but a shared role (one Title / Eyebrow
// style across all special pages).
const ROLE = { frontEyebrow: 'pageEyebrow', frontTitle: 'pageTitle' };

/**
 * Auto-rendered Front cover. Adaptive:
 *  - a page background image (set via the sidebar) → full-bleed cover with a
 *    legibility gradient + white logo/title/eyebrow overlay;
 *  - no image → a refined type cover (logo + title + eyebrow + accent rule)
 *    on the page background colour, contrast-aware.
 * Title / eyebrow are click-to-edit (persisted on the page via setPageColors).
 */
export default function FrontCoverContent({ documentStyles, pageColors = {}, bareMode = false }) {
  const ds = documentStyles || {};
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const brandName = useProfileStore((s) => s.brandName);
  const companyName = useProfileStore((s) => s.companyName);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const select = useCatalogSelectionStore((s) => s.select);

  const [editingField, setEditingField] = useState(null);
  const startEdit = (f) => { if (bareMode) return; setEditingField(f); select(EID[f], ROLE[f]); };
  const stopEdit = () => setEditingField(null);
  const commit = (f, v) => setPageColors(pageColors.id, { [f]: v });

  const bodyFont = ds.fontFamily || 'Arial, sans-serif';

  const hasImage = Boolean(pageColors.heroImage);
  const bgColor = pageColors.customBg || ds.catalogBgColor || '#ffffff';
  // Cover logo: per-page swap + scale ride the override map (keyed 'front-logo')
  // just like a swapped product image — selectable on canvas, edited in the
  // right inspector (pageLogo body). Defaults to the brand logo from Profile.
  const logoEntry = overrides['front-logo'];
  const logoSrc = logoEntry?.imgSrc || brandLogo;
  const logoScale = logoEntry?.overrides?.logoScale ?? 1;
  const showLogo = pageColors.includeLogo !== false && Boolean(logoSrc);

  // Contrast: white over an image, otherwise a colour derived from the page bg
  // (a pinned customTextColor always wins).
  const onDark = hasImage; // image always gets the legibility gradient below
  const headingColor = pageColors.customTextColor
    || (onDark ? '#ffffff' : (ds.headerColor || pickTextColor(bgColor)));
  const eyebrowColor = onDark ? 'rgba(255,255,255,0.82)'
    : (pageColors.customTextColor || pickTextColor(bgColor, { lightColor: 'rgba(255,255,255,0.82)', darkColor: '#64748b' }));
  const ruleColor = pageColors.ruleColor || (onDark ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'));
  const showRule = pageColors.showRule !== false;
  const shadow = onDark ? '0 2px 8px rgba(0,0,0,0.35)' : undefined;

  const eyebrow = pageColors.frontEyebrow ?? '';
  const title = pageColors.frontTitle || brandName || companyName || '';

  const hasAnything = Boolean(title || showLogo || hasImage || eyebrow);
  if (!hasAnything && !bareMode) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          Add a cover title, logo or image in the sidebar to compose this cover.
        </p>
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {/* Full-bleed hero image + legibility gradient */}
      {hasImage && (
        <>
          <img src={pageColors.heroImage} alt="" data-style-target="image" data-style-label="Cover image" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.15) 45%, rgba(0,0,0,0.25) 100%)', pointerEvents: 'none' }} />
        </>
      )}

      <div style={{ position: 'relative', textAlign: 'center', padding: '48px', maxWidth: '82%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {showLogo && (
          <img
            src={logoSrc}
            alt=""
            data-element-id="front-logo" data-role="pageLogo"
            data-style-target="image" data-style-label="Cover logo"
            style={{ maxHeight: 70 * logoScale, maxWidth: '60%', width: 'auto', objectFit: 'contain', marginBottom: 28, filter: onDark ? 'brightness(0) invert(1)' : undefined }}
          />
        )}

        {(eyebrow || editingField === 'frontEyebrow') && (
          <EditablePageText
            value={eyebrow}
            editing={editingField === 'frontEyebrow'}
            onStartEdit={() => startEdit('frontEyebrow')}
            onCommit={(v) => commit('frontEyebrow', v)}
            onStopEdit={stopEdit}
            placeholder="Catalogue · 2026"
            bareMode={bareMode}
            eid={EID.frontEyebrow} role={ROLE.frontEyebrow}
            dataStyleTarget="body" dataStyleLabel="Cover eyebrow"
            style={{ ...pageTextStyle('pageEyebrow', ds, overrides[EID.frontEyebrow]?.overrides, { defaultVariant: 'M', fallbackColor: eyebrowColor }), marginBottom: 14, textShadow: shadow, textAlign: 'center' }}
          />
        )}

        <EditablePageText
          value={title}
          editing={editingField === 'frontTitle'}
          onStartEdit={() => startEdit('frontTitle')}
          onCommit={(v) => commit('frontTitle', v)}
          onStopEdit={stopEdit}
          placeholder="Cover title"
          bareMode={bareMode}
          eid={EID.frontTitle} role={ROLE.frontTitle}
          dataStyleTarget="header" dataStyleLabel="Cover title"
          style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.frontTitle]?.overrides, { defaultVariant: 'L', fallbackColor: headingColor }), textShadow: shadow, textAlign: 'center' }}
        />

        {showRule && <div style={{ width: 54, height: 2, backgroundColor: ruleColor, margin: '22px auto 0' }} />}
      </div>
    </div>
  );
}
