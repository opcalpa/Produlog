import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pickTextColor, luminance } from '../../utils/contrast';
import { pageTextStyle } from '../../lib/pageTextStyle';
import EditablePageText from './EditablePageText';
import CoverContactBlock from './CoverContactBlock';
import { coverContactGroups, coverTransform, logoMaxWidth, logoHeightStyle, logoToneFilter } from '../../lib/coverObjects';
import useCoverDrag from '../../hooks/useCoverDrag';
import useAutoScrim from '../../hooks/useAutoScrim';
import useCoverCrop from '../../hooks/useCoverCrop';
import CoverImageCrop from './CoverImageCrop';
import { coverImageFilterFor } from '../../lib/coverTreatments';
import { resolveDividerStyle } from '../../lib/dividerStyle';
import CoverDivider, { dividerColorFor } from './CoverDivider';
import { layoutOf } from '../../lib/pageLayouts';

const EID = { backHeading: 'back-heading', backMessage: 'back-message' };
// Field → universal semantic text-role (shared across all special pages).
const ROLE = { backHeading: 'pageTitle', backMessage: 'pageDescription' };

/**
 * Auto-rendered Back cover / closing page. A real sign-off page (replaces the
 * old blank placeholder): logo, editable sign-off + message, an accent rule,
 * and a contact block (website / address / social) pulled from the profile.
 * Adaptive over a page background image like the Front cover; contrast-aware;
 * clean in export/present (bareMode).
 */
export default function BackCoverContent({ documentStyles, pageColors = {}, bareMode = false, editable = false, zoom = 1 }) {
  const ds = documentStyles || {};
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const brandName = useProfileStore((s) => s.brandName);
  const companyName = useProfileStore((s) => s.companyName);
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
  // Per-template composition (mirror of the Front cover).
  const align = ds.coverAlign === 'left' ? 'left' : 'center';
  const accent = ds.coverAccent || 'rule';
  // Cover logo override (keyed 'back-logo'); see FrontCoverContent.
  const logoEntry = overrides['back-logo'];
  const logoSrc = logoEntry?.imgSrc || brandLogo;
  const showLogo = pageColors.includeLogo !== false && Boolean(logoSrc);
  // White over an image OR a dark page background (e.g. Luxury Noir).
  const onDark = hasImage || luminance(bgColor) < 0.45;

  const headingColor = pageColors.customTextColor || (onDark ? '#ffffff' : (ds.headerColor || pickTextColor(bgColor)));
  const bodyColor = onDark ? 'rgba(255,255,255,0.85)'
    : (pageColors.customTextColor || pickTextColor(bgColor, { lightColor: 'rgba(255,255,255,0.85)', darkColor: '#475569' }));
  // Divider as a shared object type (see resolveDividerStyle / FrontCover).
  const dv = resolveDividerStyle({
    ds, override: overrides['back-divider']?.overrides, page: pageColors,
    fallbackColor: onDark ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'),
    fallbackLength: 50,
  });
  const ruleColor = dv.color;
  const ruleThickness = dv.thickness;
  const ruleWidth = dv.length;
  const showRule = pageColors.showRule !== false;
  // Ingen text-skugga: en suddig skugga rastreras till en platta i PDF:en
  // (kort `pdf-text-shadow-rasters-as-plate`). Läsbarheten bär scrimmen.
  const shadow = undefined;
  // Dot / asterisk motifs lean on the template accent; light over dark/image.
  const motifColor = onDark ? 'rgba(255,255,255,0.85)' : (ds.accentColor || ds.borderColor || '#cbd5e1');

  // Per-object position offset (drag / arrow-key nudge) — see FrontCoverContent.
  const offOf = (eid) => coverTransform(overrides[eid]?.overrides);

  // Drag-to-move — one hook per movable object (fixed set, so unconditional).
  const canDrag = editable && !bareMode;
  const dLogo = useCoverDrag({ eid: 'back-logo', role: 'pageLogo', zoom, enabled: canDrag });
  const dHeading = useCoverDrag({ eid: EID.backHeading, role: ROLE.backHeading, zoom, enabled: canDrag });
  const dDivider = useCoverDrag({ eid: 'back-divider', role: 'coverDivider', zoom, enabled: canDrag });
  const dMessage = useCoverDrag({ eid: EID.backMessage, role: ROLE.backMessage, zoom, enabled: canDrag });
  // Same image quality as the Front cover: per-template treatment unifies the
  // photo into the palette, and auto-darkening keeps the sign-off legible over
  // a bright image. Hook kept above the early return below.
  const treatFilter = coverImageFilterFor(ds, pageColors.imgColor);
  const autoScrim = useAutoScrim(pageColors.heroImage, hasImage);
  // "Mörka bilden" i panelen vinner över automatiken, som på framsidan (2026-12-03).
  const backScrim = pageColors.coverScrim ?? autoScrim;
  // Beskärning + zoom, samma som framsidan (kort cover-image-crop-zoom).
  const cropping = useCoverCrop((st) => st.pageId) === pageColors.id && editable && !bareMode;
  const startCrop = useCoverCrop((st) => st.start);
  const heroX = pageColors.heroPosX ?? 50;
  const heroY = pageColors.heroPosY ?? 50;
  const heroScale = pageColors.heroScale ?? 1;
  const guard = (d, fn) => () => {
    if (d.wasDragged.current) { d.wasDragged.current = false; return; }
    fn();
  };
  const selectField = (f) => { if (!bareMode) select(EID[f], ROLE[f]); };

  const heading = pageColors.backHeading ?? 'Thank you';
  const message = pageColors.backMessage ?? '';

  // Shared contact block — toggled via the sidebar (coverFields), values live
  // from the profile. Same object library + component as the Front cover.
  const coverFields = pageColors.coverFields || {};
  const contact = coverContactGroups(coverFields, profile);
  const hasContact = contact.companyLines.length > 0 || contact.socials.length > 0;

  // TYST — bara loggan, centrerad på papperet. Den vanligaste riktiga
  // baksidan i premiumsegmentet: inget tack, ingen adressrad, ingen linje.
  // Fälten raderas INTE, de renderas bara inte — byter man tillbaka till
  // Kontakt står texten kvar precis som den var. Ett upplägg får aldrig äta
  // data (samma regel som mallbytet: form ändras, identitet består).
  const isQuiet = layoutOf('back', pageColors, ds) === 'quiet';

  const hasAnything = Boolean(heading || message || showLogo || hasImage || hasContact || brandName || companyName);
  if (!hasAnything && !bareMode) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          Add a sign-off, contact details or an image in the sidebar to compose the closing page.
        </p>
      </div>
    );
  }

  return (
    <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {hasImage && (
        <>
          <img src={pageColors.heroImage} alt="" data-style-target="image" data-style-label="Closing image"
            onDoubleClick={editable && !bareMode ? () => startCrop(pageColors.id) : undefined}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${heroX}% ${heroY}%`, transform: heroScale !== 1 ? `scale(${heroScale})` : undefined, transformOrigin: `${heroX}% ${heroY}%`, display: 'block', filter: treatFilter }} />
          {backScrim > 0 && <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${backScrim})`, pointerEvents: 'none' }} />}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.18) 50%, rgba(0,0,0,0.28) 100%)', pointerEvents: 'none' }} />
          {cropping && <CoverImageCrop pageId={pageColors.id} src={pageColors.heroImage} posX={heroX} posY={heroY} scale={heroScale} zoom={zoom} />}
        </>
      )}

      <div style={{ position: 'relative', textAlign: align, padding: '48px', maxWidth: align === 'left' ? '74%' : '80%', marginRight: align === 'left' ? 'auto' : undefined, display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center' }}>
        {showLogo && (
          <img
            src={logoSrc}
            alt=""
            data-element-id="back-logo" data-role="pageLogo"
            data-style-target="image" data-style-label="Closing logo"
            onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
            onClick={canDrag ? guard(dLogo, () => select('back-logo', 'pageLogo')) : undefined}
            style={{ ...logoHeightStyle(logoEntry?.overrides, (isQuiet ? 84 : 56)), maxWidth: logoMaxWidth(logoEntry?.overrides, '50%'), width: 'auto', objectFit: 'contain', marginBottom: isQuiet ? 0 : 26, filter: logoToneFilter(logoEntry?.overrides, onDark ? 'brightness(0) invert(1)' : undefined), cursor: canDrag ? 'move' : undefined, ...offOf('back-logo') }}
          />
        )}

        {!isQuiet && (heading || editingField === 'backHeading') && (
          <EditablePageText
            value={heading}
            editing={editingField === 'backHeading'}
            onStartEdit={() => startEdit('backHeading')}
            onCommit={(v) => commit('backHeading', v)}
            onStopEdit={stopEdit}
            onSelect={canDrag ? guard(dHeading, () => selectField('backHeading')) : undefined}
            onPointerDown={canDrag ? dHeading.onPointerDown : undefined}
            placeholder="Thank you"
            bareMode={bareMode}
            eid={EID.backHeading} role={ROLE.backHeading}
            dataStyleTarget="header" dataStyleLabel="Closing heading"
            style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.backHeading]?.overrides, { defaultVariant: 'M', fallbackColor: headingColor }), textShadow: shadow, textAlign: align, ...offOf(EID.backHeading) }}
          />
        )}

        {!isQuiet && showRule && (
          <div
            data-element-id="back-divider" data-role="coverDivider"
            data-style-target="rule" data-style-label="Closing divider"
            onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
            onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('back-divider', 'coverDivider')) : () => select('back-divider', 'coverDivider'))}
            style={{
              margin: align === 'left' ? '18px 0' : '18px auto',
              cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
              display: 'block',
              width: 'fit-content',
              ...offOf('back-divider'),
            }}
          >
            <CoverDivider variant={accent} color={dividerColorFor(accent, ruleColor, motifColor)} thickness={ruleThickness} length={ruleWidth} />
          </div>
        )}

        {!isQuiet && (message || editingField === 'backMessage') && (
          <EditablePageText
            value={message}
            editing={editingField === 'backMessage'}
            onStartEdit={() => startEdit('backMessage')}
            onCommit={(v) => commit('backMessage', v)}
            onStopEdit={stopEdit}
            onSelect={canDrag ? guard(dMessage, () => selectField('backMessage')) : undefined}
            onPointerDown={canDrag ? dMessage.onPointerDown : undefined}
            placeholder="A closing note to your customer…"
            multiline
            bareMode={bareMode}
            eid={EID.backMessage} role={ROLE.backMessage}
            dataStyleTarget="body" dataStyleLabel="Closing message"
            style={{ ...pageTextStyle('pageDescription', ds, overrides[EID.backMessage]?.overrides, { defaultVariant: 'M', fallbackColor: bodyColor }), maxWidth: 420, margin: align === 'left' ? '0 0 8px' : '0 auto 8px', textShadow: shadow, textAlign: align, ...offOf(EID.backMessage) }}
          />
        )}

        {/* Shared contact / social block (same component as the Front cover). */}
        {!isQuiet && <CoverContactBlock eid="back-contact" pageId={pageColors.id}coverFields={coverFields} profile={profile} ds={ds} bodyColor={bodyColor} shadow={shadow} bareMode={bareMode} editable={editable} zoom={zoom} />}
      </div>
    </div>
  );
}
