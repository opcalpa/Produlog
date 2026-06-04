import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pickTextColor, luminance } from '../../utils/contrast';
import { pageTextStyle } from '../../lib/pageTextStyle';
import EditablePageText from './EditablePageText';
import CoverContactBlock from './CoverContactBlock';
import { coverContactGroups } from '../../lib/coverObjects';
import useCoverDrag from '../../hooks/useCoverDrag';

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
export default function FrontCoverContent({ documentStyles, pageColors = {}, bareMode = false, editable = false, zoom = 1 }) {
  const ds = documentStyles || {};
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const brandName = useProfileStore((s) => s.brandName);
  const companyName = useProfileStore((s) => s.companyName);
  // Whole profile so the shared contact block can read each enabled value live.
  const profile = useProfileStore();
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
  // Per-template special-page composition. align: where the type block sits;
  // accent: the motif under the title (thin rule / filled dot / asterisk).
  const align = ds.coverAlign === 'left' ? 'left' : 'center';
  const accent = ds.coverAccent || 'rule';
  // Cover logo: per-page swap + scale ride the override map (keyed 'front-logo')
  // just like a swapped product image — selectable on canvas, edited in the
  // right inspector (pageLogo body). Defaults to the brand logo from Profile.
  const logoEntry = overrides['front-logo'];
  const logoSrc = logoEntry?.imgSrc || brandLogo;
  const logoScale = logoEntry?.overrides?.logoScale ?? 1;
  const showLogo = pageColors.includeLogo !== false && Boolean(logoSrc);

  // Contrast: white over an image OR a dark page background (e.g. Luxury Noir),
  // otherwise a colour derived from the page bg (a pinned customTextColor wins).
  const onDark = hasImage || luminance(bgColor) < 0.45; // image gets the gradient below
  const headingColor = pageColors.customTextColor
    || (onDark ? '#ffffff' : (ds.headerColor || pickTextColor(bgColor)));
  const eyebrowColor = onDark ? 'rgba(255,255,255,0.82)'
    : (pageColors.customTextColor || pickTextColor(bgColor, { lightColor: 'rgba(255,255,255,0.82)', darkColor: '#64748b' }));
  const ruleColor = pageColors.ruleColor || (onDark ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'));
  const ruleThickness = pageColors.ruleThickness ?? 2;
  const ruleWidth = pageColors.ruleWidth ?? 54;
  const showRule = pageColors.showRule !== false;
  // Dot / asterisk motifs lean on the template's saturated accent (e.g. the
  // Editorial red) so the mark reads as intentional — the muted rule tone would
  // wash it out. Over an image / dark page they go light for legibility.
  const motifColor = onDark ? 'rgba(255,255,255,0.85)' : (ds.accentColor || ds.borderColor || '#cbd5e1');
  const shadow = onDark ? '0 2px 8px rgba(0,0,0,0.35)' : undefined;

  // Contact block colour mirrors the eyebrow/sub logic (white over an image).
  const bodyColor = onDark ? 'rgba(255,255,255,0.85)'
    : (pageColors.customTextColor || pickTextColor(bgColor, { lightColor: 'rgba(255,255,255,0.85)', darkColor: '#475569' }));

  // Structured contact block — shared with the Back cover (CoverContactBlock).
  // Toggled via the sidebar (coverFields); values read LIVE from the profile.
  const coverFields = pageColors.coverFields || {};
  const contact = coverContactGroups(coverFields, profile);
  const hasContact = contact.companyLines.length > 0 || contact.socials.length > 0;

  // Per-object position offset (drag / arrow-key nudge), stored in the element's
  // override. Template layout = zero offset; this just translates off the anchor.
  const offOf = (eid) => {
    const o = overrides[eid]?.overrides;
    return o && (o.dx || o.dy) ? { transform: `translate(${o.dx || 0}px, ${o.dy || 0}px)` } : null;
  };

  // Drag-to-move — one hook per movable object (fixed set, so unconditional).
  const canDrag = editable && !bareMode;
  const dLogo = useCoverDrag({ eid: 'front-logo', role: 'pageLogo', zoom, enabled: canDrag });
  const dEyebrow = useCoverDrag({ eid: EID.frontEyebrow, role: ROLE.frontEyebrow, zoom, enabled: canDrag });
  const dTitle = useCoverDrag({ eid: EID.frontTitle, role: ROLE.frontTitle, zoom, enabled: canDrag });
  const dDivider = useCoverDrag({ eid: 'front-divider', role: 'coverDivider', zoom, enabled: canDrag });
  // A click that ends a real drag must not also select/edit — swallow it once.
  const guard = (d, fn) => () => {
    if (d.wasDragged.current) { d.wasDragged.current = false; return; }
    fn();
  };
  const selectField = (f) => { if (!bareMode) select(EID[f], ROLE[f]); };

  const eyebrow = pageColors.frontEyebrow ?? '';
  const title = pageColors.frontTitle || brandName || companyName || '';

  const hasAnything = Boolean(title || showLogo || hasImage || eyebrow || hasContact);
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
    <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {/* Full-bleed hero image + legibility gradient */}
      {hasImage && (
        <>
          <img src={pageColors.heroImage} alt="" data-style-target="image" data-style-label="Cover image" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${pageColors.heroPosX ?? 50}% ${pageColors.heroPosY ?? 50}%`, display: 'block' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.15) 45%, rgba(0,0,0,0.25) 100%)', pointerEvents: 'none' }} />
        </>
      )}

      <div style={{ position: 'relative', textAlign: align, padding: '48px', maxWidth: align === 'left' ? '74%' : '82%', marginRight: align === 'left' ? 'auto' : undefined, display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center' }}>
        {showLogo && (
          <img
            src={logoSrc}
            alt=""
            data-element-id="front-logo" data-role="pageLogo"
            data-style-target="image" data-style-label="Cover logo"
            onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
            onClick={canDrag ? guard(dLogo, () => select('front-logo', 'pageLogo')) : undefined}
            style={{ maxHeight: 70 * logoScale, maxWidth: '60%', width: 'auto', objectFit: 'contain', marginBottom: 28, filter: onDark ? 'brightness(0) invert(1)' : undefined, cursor: canDrag ? 'move' : undefined, ...offOf('front-logo') }}
          />
        )}

        {(eyebrow || editingField === 'frontEyebrow') && (
          <EditablePageText
            value={eyebrow}
            editing={editingField === 'frontEyebrow'}
            onStartEdit={() => startEdit('frontEyebrow')}
            onCommit={(v) => commit('frontEyebrow', v)}
            onStopEdit={stopEdit}
            onSelect={canDrag ? guard(dEyebrow, () => selectField('frontEyebrow')) : undefined}
            onPointerDown={canDrag ? dEyebrow.onPointerDown : undefined}
            placeholder="Catalogue · 2026"
            bareMode={bareMode}
            eid={EID.frontEyebrow} role={ROLE.frontEyebrow}
            dataStyleTarget="body" dataStyleLabel="Cover eyebrow"
            style={{ ...pageTextStyle('pageEyebrow', ds, overrides[EID.frontEyebrow]?.overrides, { defaultVariant: 'M', fallbackColor: eyebrowColor }), marginBottom: 14, textShadow: shadow, textAlign: align, ...offOf(EID.frontEyebrow) }}
          />
        )}

        <EditablePageText
          value={title}
          editing={editingField === 'frontTitle'}
          onStartEdit={() => startEdit('frontTitle')}
          onCommit={(v) => commit('frontTitle', v)}
          onStopEdit={stopEdit}
          onSelect={canDrag ? guard(dTitle, () => selectField('frontTitle')) : undefined}
          onPointerDown={canDrag ? dTitle.onPointerDown : undefined}
          placeholder="Cover title"
          bareMode={bareMode}
          eid={EID.frontTitle} role={ROLE.frontTitle}
          dataStyleTarget="header" dataStyleLabel="Cover title"
          style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.frontTitle]?.overrides, { defaultVariant: 'L', fallbackColor: headingColor }), textShadow: shadow, textAlign: align, ...offOf(EID.frontTitle) }}
        />

        {showRule && (
          <div
            data-element-id="front-divider" data-role="coverDivider"
            data-style-target="rule" data-style-label="Cover divider"
            onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
            onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('front-divider', 'coverDivider')) : () => select('front-divider', 'coverDivider'))}
            style={{
              margin: align === 'left' ? '24px 0 0' : '22px auto 0',
              cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
              // Motif per template: a filled dot, a typographic asterisk, or the
              // default fine rule. Thickness scales dot/asterisk so the divider
              // inspector still tunes their weight.
              ...(accent === 'dot'
                ? { width: Math.max(ruleThickness * 6, 12), height: Math.max(ruleThickness * 6, 12), borderRadius: '50%', backgroundColor: motifColor }
                : accent === 'asterisk'
                  ? { fontSize: Math.max(ruleThickness * 13, 28), lineHeight: 1, color: motifColor }
                  : { width: ruleWidth, height: ruleThickness, backgroundColor: ruleColor }),
              ...offOf('front-divider'),
            }}
          >
            {accent === 'asterisk' ? '✳' : null}
          </div>
        )}

        {/* Shared contact / social block (same component on the Back cover). */}
        <CoverContactBlock eid="front-contact" coverFields={coverFields} profile={profile} ds={ds} bodyColor={bodyColor} shadow={shadow} bareMode={bareMode} editable={editable} zoom={zoom} />
      </div>
    </div>
  );
}
