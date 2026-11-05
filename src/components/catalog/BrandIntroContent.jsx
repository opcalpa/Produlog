import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pickTextColor } from '../../utils/contrast';
import { pageTextStyle } from '../../lib/pageTextStyle';
import { coverTransform } from '../../lib/coverObjects';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import EditablePageText from './EditablePageText';
import useCoverDrag from '../../hooks/useCoverDrag';
import useAutoScrim from '../../hooks/useAutoScrim';
import { coverImageFilterFor } from '../../lib/coverTreatments';
import { resolveDividerStyle } from '../../lib/dividerStyle';
import CoverDivider, { dividerColorFor } from './CoverDivider';
import { layoutOf } from '../../lib/pageLayouts';
import { useT } from '../../i18n/useI18n';

const EID = { brandName: 'brand-name', brandStory: 'brand-story' };
// Field → universal semantic text-role (shared across all special pages).
const ROLE = { brandName: 'pageTitle', brandStory: 'pageDescription' };

/**
 * Auto-rendered Brand Introduction page content.
 * Pulls data from profile store and styles from documentStyles.
 * Brand name + story are click-to-edit on the canvas (parity with the
 * Collection / Front / Back pages); suppressed in bareMode (export/present).
 */
export default function BrandIntroContent({ documentStyles, pageColors = {}, bareMode = false, editable = false, zoom = 1 }) {
  const ds = documentStyles || {};
  const companyName = useProfileStore((s) => s.companyName);
  const brandName = useProfileStore((s) => s.brandName);
  const brandStory = useProfileStore((s) => s.brandStory);
  const t = useT();
  const brandImage = useProfileStore((s) => s.brandImage);
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const setField = useProfileStore((s) => s.setField);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const select = useCatalogSelectionStore((s) => s.select);

  const [editingField, setEditingField] = useState(null);
  const startEdit = (f) => { if (bareMode) return; setEditingField(f); select(EID[f], ROLE[f]); };
  const stopEdit = () => setEditingField(null);
  const commit = (f, v) => setField(f, v);

  // Drag-to-move — one hook per movable object (fixed set, so unconditional).
  // Single click selects, double click edits, drag repositions (offset stored
  // non-destructively in the object's override). Mirrors the Front/Back covers.
  const canDrag = editable && !bareMode;
  const dName = useCoverDrag({ eid: EID.brandName, role: ROLE.brandName, zoom, enabled: canDrag });
  const dStory = useCoverDrag({ eid: EID.brandStory, role: ROLE.brandStory, zoom, enabled: canDrag });
  const dLogo = useCoverDrag({ eid: 'brand-logo', role: 'pageLogo', zoom, enabled: canDrag });
  const dDivider = useCoverDrag({ eid: 'brand-divider', role: 'coverDivider', zoom, enabled: canDrag });
  // Per-template image treatment + auto-darkening (parity with the Front cover).
  // brandImage drives both; hooks kept above the early return below.
  const treatFilter = coverImageFilterFor(ds, pageColors.imgColor);
  const autoScrim = useAutoScrim(brandImage, Boolean(brandImage));
  // A click that ends a real drag must not also select/edit — swallow it once.
  const guard = (d, fn) => () => {
    if (d.wasDragged.current) { d.wasDragged.current = false; return; }
    fn();
  };
  // Per-object position offset (drag / arrow-key nudge), stored in the override.
  const offOf = (eid) => coverTransform(overrides[eid]?.overrides);

  const bodyFont = ds.fontFamily || 'Arial, sans-serif';
  const pageBg = pageColors.customBg || '';
  // When the page has a custom background and the user hasn't pinned an
  // explicit text color, derive a readable color from the bg luminance so
  // the brand name doesn't vanish on a dark cover. No bg → keep the
  // template defaults (white/unknown page reads as light).
  const autoText = pageBg ? pickTextColor(pageBg) : null;
  const headingColor = pageColors.customTextColor || autoText || ds.headerColor || '#1e293b';
  const bodyColor = pageColors.customTextColor || autoText || ds.cellColor || '#475569';
  const accentColor = pageColors.customTextColor || autoText || ds.groupHeaderColor || ds.headerColor || '#64748b';
  const displayName = brandName || companyName || 'Our Story';

  const hasImage = Boolean(brandImage);
  const hasContent = Boolean(brandStory || displayName);
  // Layout preset (selectable on the page card). Default keeps the classic
  // image-top layout when there's an image, else a centred text page.
  // Via registret, så MALLEN kan sätta sidtypens default (ds.brandLayout) och
  // sidans eget val ändå vinner. Förut lästes bara sidans nyckel, vilket gjorde
  // att en mall inte kunde ha en egen brand story-form.
  const layout = layoutOf('brand', pageColors, ds, hasImage ? 'image-top' : 'text-only');
  const fullBleed = layout === 'full-bleed' && hasImage;
  // PORTRÄTT — bild till vänster, text till höger (Aesop-arketypen ur de 19
  // referenserna). Skiljer sig strukturellt från image-top: vertikal delning i
  // stället för horisontell, texten vertikalt centrerad i sin egen spalt, och
  // vänsterställd oavsett mallens `coverAlign` (en smal textspalt som centreras
  // läser som en inbjudan, inte som en berättelse). Utan bild finns inget att
  // dela på, så den faller tillbaka på text-only.
  const isPortrait = layout === 'portrait' && hasImage;
  // The active template's alignment wins when set; otherwise fall back to the
  // layout's natural alignment (image-top = left, others = centred).
  const accent = ds.coverAccent || 'rule';
  const center = ds.coverAlign ? ds.coverAlign === 'center' : (layout !== 'image-top');

  // Tomrums-texten är en REDIGERINGS-affordance, inte innehåll. Front- och
  // baksidan hade redan `&& !bareMode`; den här och Collection-sidan hade det
  // inte, så "Add your brand story… in the sidebar" följde med rakt ut i
  // PDF:en och i delningslänken (Cowork, allvarligt). En tom sida läser som
  // luft; en instruktion till någon annan läser som att katalogen inte var
  // färdig när den skickades.
  if (!hasContent && !hasImage && !bareMode) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          {t('pageEmptyBrand')}
        </p>
      </div>
    );
  }

  const hColor = fullBleed ? '#ffffff' : headingColor;
  const bColor = fullBleed ? 'rgba(255,255,255,0.85)' : bodyColor;
  // Divider as a shared object type (see resolveDividerStyle / FrontCover).
  const dv = resolveDividerStyle({
    ds, override: overrides['brand-divider']?.overrides, page: pageColors,
    fallbackColor: fullBleed ? 'rgba(255,255,255,0.4)' : accentColor,
    fallbackLength: 44,
  });
  const ruleColor = dv.color;
  const showRule = pageColors.showRule !== false;
  // Ingen text-skugga: en suddig skugga rastreras till en platta i PDF:en
  // (kort `pdf-text-shadow-rasters-as-plate`). Läsbarheten bär scrimmen.
  const shadow = undefined;
  const ta = (center && !isPortrait) ? 'center' : 'left';
  const showLogo = brandLogo && (layout !== 'image-top');
  // The compact image-top layout keeps a smaller title (S); the roomier
  // text-only / full-bleed layouts use the role's natural M base. Users can
  // bump any instance via the inspector's S/M/L control.
  const titleVariant = layout === 'image-top' ? 'S' : 'M';

  const textGroup = () => (
    <>
      {showLogo && (
        <img
          src={brandLogo}
          alt=""
          data-element-id="brand-logo" data-role="pageLogo"
          data-style-target="image" data-style-label="Brand logo"
          onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
          onClick={canDrag ? guard(dLogo, () => select('brand-logo', 'pageLogo')) : undefined}
          style={{ height: 44, width: 'auto', objectFit: 'contain', marginBottom: 22, cursor: canDrag ? 'move' : undefined, ...(center ? { marginLeft: 'auto', marginRight: 'auto' } : {}), ...(fullBleed ? { filter: 'brightness(0) invert(1)' } : {}), ...offOf('brand-logo') }}
        />
      )}
      <EditablePageText
        value={displayName}
        editing={editingField === 'brandName'}
        onStartEdit={() => startEdit('brandName')}
        onCommit={(v) => commit('brandName', v)}
        onStopEdit={stopEdit}
        onSelect={canDrag ? guard(dName, () => { if (!bareMode) select(EID.brandName, ROLE.brandName); }) : undefined}
        onPointerDown={canDrag ? dName.onPointerDown : undefined}
        placeholder="Brand name"
        bareMode={bareMode}
        eid={EID.brandName} role={ROLE.brandName}
        dataStyleTarget="header" dataStyleLabel="Brand name"
        style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.brandName]?.overrides, { defaultVariant: titleVariant, fallbackColor: hColor }), marginBottom: 12, textShadow: shadow, textAlign: ta, ...offOf(EID.brandName) }}
      />
      {showRule && (
        <div
          data-element-id="brand-divider" data-role="coverDivider"
          data-style-target="rule" data-style-label="Brand divider"
          onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
          onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('brand-divider', 'coverDivider')) : () => select('brand-divider', 'coverDivider'))}
          style={{
            marginBottom: 16,
            cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
            display: 'block',
            width: 'fit-content',
            ...(center ? { marginLeft: 'auto', marginRight: 'auto' } : {}),
            ...offOf('brand-divider'),
          }}
        >
          <CoverDivider variant={accent} color={dividerColorFor(accent, ruleColor, fullBleed ? 'rgba(255,255,255,0.85)' : (ds.accentColor || ruleColor))} thickness={dv.thickness} length={dv.length} />
        </div>
      )}
      {(brandStory || editingField === 'brandStory') && (
        <EditablePageText
          value={brandStory}
          editing={editingField === 'brandStory'}
          onStartEdit={() => startEdit('brandStory')}
          onCommit={(v) => commit('brandStory', v)}
          onStopEdit={stopEdit}
          onSelect={canDrag ? guard(dStory, () => { if (!bareMode) select(EID.brandStory, ROLE.brandStory); }) : undefined}
          onPointerDown={canDrag ? dStory.onPointerDown : undefined}
          placeholder="Tell your brand story…"
          multiline
          bareMode={bareMode}
          eid={EID.brandStory} role={ROLE.brandStory}
          dataStyleTarget="body" dataStyleLabel="Brand story"
          style={{ ...pageTextStyle('pageDescription', ds, overrides[EID.brandStory]?.overrides, { defaultVariant: 'M', fallbackColor: bColor }), lineHeight: 1.75, whiteSpace: 'pre-wrap', textShadow: shadow, textAlign: ta, ...(center ? { maxWidth: 460, marginLeft: 'auto', marginRight: 'auto' } : {}), ...offOf(EID.brandStory) }}
        />
      )}
    </>
  );

  // Full-bleed: image fills page + legibility gradient + centred white text.
  if (fullBleed) {
    return (
      <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontFamily: bodyFont }}>
        <img src={brandImage} alt={displayName} data-style-target="image" data-style-label="Brand image" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: treatFilter }} />
        {autoScrim > 0 && <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${autoScrim})`, pointerEvents: 'none' }} />}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0.3) 100%)' }} />
        <div style={{ position: 'relative', textAlign: 'center', padding: 48, maxWidth: '82%' }}>{textGroup()}</div>
      </div>
    );
  }

  // Porträtt: bilden äger vänstra halvan hela vägen ut i kanten, texten står i
  // sin egen spalt med generös marginal. Samma `textGroup()` som de andra
  // uppläggen — ett upplägg är en KOMPOSITION av samma objekt, aldrig en egen
  // renderare med egen data (skyddsräcke 1).
  if (isPortrait) {
    return (
      <div data-cover-root data-cover-zoom={zoom} style={{ width: '100%', height: '100%', display: 'flex', overflow: 'hidden', fontFamily: bodyFont, backgroundColor: pageBg || undefined }}>
        <div style={{ flex: '0 0 48%', position: 'relative', overflow: 'hidden' }}>
          <img src={brandImage} alt={displayName} data-style-target="image" data-style-label="Brand image" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: treatFilter }} />
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'stretch', padding: '48px 42px', overflow: 'hidden' }}>
          {textGroup()}
        </div>
      </div>
    );
  }

  // Image-top (classic) or text-only.
  return (
    <div data-cover-root data-cover-zoom={zoom} style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: bodyFont, backgroundColor: pageBg || undefined }}>
      {layout === 'image-top' && hasImage && (
        <div style={{ flex: '0 0 55%', position: 'relative', overflow: 'hidden' }}>
          <img src={brandImage} alt={displayName} data-style-target="image" data-style-label="Brand image" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: treatFilter }} />
        </div>
      )}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: layout === 'image-top' ? 'flex-start' : 'center', alignItems: center ? 'center' : 'stretch', padding: layout === 'image-top' ? '28px 40px 32px' : '40px', overflow: 'hidden' }}>
        {textGroup()}
      </div>
    </div>
  );
}
