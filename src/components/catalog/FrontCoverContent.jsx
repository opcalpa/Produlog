import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pickTextColor, luminance, furnitureColor } from '../../utils/contrast';
import { pageTextStyle } from '../../lib/pageTextStyle';
import EditablePageText from './EditablePageText';
import CoverContactBlock from './CoverContactBlock';
import { coverContactGroups, coverTransform, logoMaxWidth, logoHeightStyle, logoToneFilter, longestWordFontCap } from '../../lib/coverObjects';
import useCoverDrag from '../../hooks/useCoverDrag';
import useAutoScrim from '../../hooks/useAutoScrim';
import useCoverCrop from '../../hooks/useCoverCrop';
import CoverImageCrop from './CoverImageCrop';
import { coverImageFilterFor } from '../../lib/coverTreatments';
import { resolveDividerStyle } from '../../lib/dividerStyle';
import CoverDivider, { dividerColorFor } from './CoverDivider';
import { vectorShadow } from '../../utils/vectorShadow';

// Samma mjuka panelskugga som förr (0 22px 48px), som vektor: PDF:en rastrerar
// annars den suddiga varianten (utils/vectorShadow.js).
const COVER_PANEL_SHADOW = vectorShadow(22, 48, [0, 0, 0], 0.16);
// Fotorutans golv i uppläggen där loggan och fotot delar kolumn (band, panel,
// magasin). Storlek tar plats i sin kolumn, men en mycket stor logga får aldrig
// äta upp fotot: under 30 % sticker loggan i stället ut över det (dom 2026-12-03).
const PHOTO_FLOOR = '30%';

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
  // Per-template special-page composition. coverLayout picks the cover
  // ARCHETYPE — where the type block anchors (top-left, bottom-left,
  // bottom-centre, centre-low) plus two structural variants: a technical
  // `frame` and a `split-left` text-band-beside-image. This is what makes the
  // 7 templates read as genuinely different covers, not one centred clump.
  // accent = the motif under the title (thin rule / filled dot / asterisk).
  // Per-PAGE override wins over the template default, so the user can FLIP a
  // cover between Full-image / Panel / Split / Type-led inside any template.
  const layoutKey = pageColors.coverLayout || ds.coverLayout
    || (ds.coverAlign === 'left' ? 'bottom-left' : 'center');
  const isSplit = layoutKey === 'split-left';
  const isFrame = layoutKey === 'frame';
  const isPanel = layoutKey === 'panel';
  const isBand = layoutKey === 'band-bottom';
  const isTypeLed = layoutKey === 'type-led';
  const L = ({
    'top-left':      { jc: 'flex-start', ai: 'flex-start', ta: 'left',   pad: '8% 9%' },
    'bottom-left':   { jc: 'flex-end',   ai: 'flex-start', ta: 'left',   pad: '9%' },
    'bottom-center': { jc: 'flex-end',   ai: 'center',     ta: 'center', pad: '9%' },
    'center-low':    { jc: 'flex-end',   ai: 'center',     ta: 'center', pad: '0 9% 15%' },
    'frame':         { jc: 'flex-end',   ai: 'flex-start', ta: 'left',   pad: '58px' },
    'split-left':    { jc: 'center',     ai: 'flex-start', ta: 'left',   pad: '9% 8%' },
    'center':        { jc: 'center',     ai: 'center',     ta: 'center', pad: '48px' },
  })[layoutKey] || { jc: 'center', ai: 'center', ta: 'center', pad: '48px' };
  const align = L.ta;
  const accent = ds.coverAccent || 'rule';
  // Split / panel / band / type-led put the type on a solid surface, not on the
  // photo, so they follow their own contrast rules, not the image-overlay logic.
  const textOnImage = hasImage && !isSplit && !isPanel && !isBand && !isTypeLed;
  // Cover logo: per-page swap + scale ride the override map (keyed 'front-logo')
  // just like a swapped product image — selectable on canvas, edited in the
  // right inspector (pageLogo body). Defaults to the brand logo from Profile.
  const logoEntry = overrides['front-logo'];
  const logoSrc = logoEntry?.imgSrc || brandLogo;
  const showLogo = pageColors.includeLogo !== false && Boolean(logoSrc);
  const logoMaxW = (def) => logoMaxWidth(logoEntry?.overrides, def);

  // Contrast: white over an image OR a dark page background (e.g. Luxury Noir),
  // otherwise a colour derived from the page bg (a pinned customTextColor wins).
  const onDark = textOnImage || luminance(bgColor) < 0.45; // image gets the gradient below
  const headingColor = pageColors.customTextColor
    || (onDark ? '#ffffff' : (ds.headerColor || pickTextColor(bgColor)));
  // 🔑 PIGMENT, INTE TRANSPARENS — och mätt, inte antaget.
  //
  // Eyebrown har ALDRIG renderats förut: fältet var tomt som default, så
  // `{(eyebrow || editing) && …}` nedan hoppade över den. Dess färg har därför
  // aldrig kontrastmätts. I samma sekund som omslaget fick riktig text
  // (`seedCoverText`, Calle 2026-09-08) föll SEX av tolv design-lint-fall:
  // 2.32–3.07:1 mot kravet 4.5. Texten avslöjade defekten, den skapade den inte.
  //
  // Två fel i den gamla raden, båda kända sedan tidigare på andra ytor:
  //   · `rgba(255,255,255,0.82)` över en bild är samma fälla som beskrivningens
  //     opacity-dämpning i CategoryHeader: "en färg som ser dämpad ut på skärm
  //     är borta i tryck". Titeln bredvid använder solitt #ffffff. Nu gör
  //     eyebrown det också.
  //   · På ljust papper stod `#64748b` omätt. `furnitureColor` behåller den
  //     tysta tonen när den KLARAR 4.5:1 och sänker den bara annars — alltså
  //     dämpad där det går, läsbar alltid.
  const eyebrowColor = onDark ? '#ffffff'
    : (pageColors.customTextColor || furnitureColor(bgColor, pickTextColor(bgColor, { lightColor: '#ffffff', darkColor: '#64748b' }), 4.5));
  // Divider as a shared object type: per-instance override → catalog global →
  // legacy per-page → template fallback (resolveDividerStyle). showRule stays
  // per-page (presence is a page choice; only the STYLE is catalog-wide).
  const dv = resolveDividerStyle({
    ds, override: overrides['front-divider']?.overrides, page: pageColors,
    fallbackColor: onDark ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'),
    fallbackLength: 54,
  });
  const ruleColor = dv.color;
  const ruleThickness = dv.thickness;
  const ruleWidth = dv.length;
  const showRule = pageColors.showRule !== false;
  // Dot / asterisk motifs lean on the template's saturated accent (e.g. the
  // Editorial red) so the mark reads as intentional — the muted rule tone would
  // wash it out. Over an image / dark page they go light for legibility.
  const motifColor = onDark ? 'rgba(255,255,255,0.85)' : (ds.accentColor || ds.borderColor || '#cbd5e1');
  // Ingen text-skugga: en suddig skugga rastreras till en platta i PDF:en
  // (kort `pdf-text-shadow-rasters-as-plate`). Läsbarheten bär scrimmen.
  const shadow = undefined;

  // Contact block colour mirrors the eyebrow/sub logic (white over an image).
  const bodyColor = onDark ? 'rgba(255,255,255,0.85)'
    : (pageColors.customTextColor || pickTextColor(bgColor, { lightColor: 'rgba(255,255,255,0.85)', darkColor: '#475569' }));

  // Structured contact block — shared with the Back cover (CoverContactBlock).
  // Toggled via the sidebar (coverFields); values read LIVE from the profile.
  const coverFields = pageColors.coverFields || {};
  const contact = coverContactGroups(coverFields, profile);
  const hasContact = contact.companyLines.length > 0 || contact.socials.length > 0;

  // Per-object transform: drag/nudge offset (dx, dy) + on-canvas rotation.
  // Template layout = zero state; this just shifts/rotates off the anchor.
  const offOf = (eid) => coverTransform(overrides[eid]?.overrides);

  // Drag-to-move — one hook per movable object (fixed set, so unconditional).
  const canDrag = editable && !bareMode;
  // Beskärningsläget för den här sidans bild (kort cover-image-crop-zoom).
  const cropping = useCoverCrop((st) => st.pageId) === pageColors.id && canDrag;
  const startCrop = useCoverCrop((st) => st.start);
  const dLogo = useCoverDrag({ eid: 'front-logo', role: 'pageLogo', zoom, enabled: canDrag });
  const dEyebrow = useCoverDrag({ eid: EID.frontEyebrow, role: ROLE.frontEyebrow, zoom, enabled: canDrag });
  const dTitle = useCoverDrag({ eid: EID.frontTitle, role: ROLE.frontTitle, zoom, enabled: canDrag });
  const dDivider = useCoverDrag({ eid: 'front-divider', role: 'coverDivider', zoom, enabled: canDrag });
  // Auto image-darkening for full-bleed covers (hook kept above the early
  // returns below). Drives `scrim` further down; a manual override still wins.
  const autoScrim = useAutoScrim(pageColors.heroImage, textOnImage);
  // A click that ends a real drag must not also select/edit — swallow it once.
  const guard = (d, fn) => () => {
    if (d.wasDragged.current) { d.wasDragged.current = false; return; }
    fn();
  };
  const selectField = (f) => { if (!bareMode) select(EID[f], ROLE[f]); };

  // Ingen överrubrik vald än → varumärkets slogan (kort brand-tagline-harvested-but-dropped).
  // En tömd överrubrik ('') förblir tom: det är hennes val.
  const eyebrow = pageColors.frontEyebrow ?? (profile.tagline || '');
  // 🔑 TITELN GÅR ATT SLÄCKA — och det gick den inte förut.
  // Fallback-kedjan nedan är rätt när titeln SKA visas: en tom titel ska falla
  // tillbaka på varumärkets namn i stället för att lämna omslaget namnlöst.
  // Men den gjorde också att fältet inte gick att TÖMMA: raderade man texten
  // kom varumärkesnamnet tillbaka. För Calles goatlane, vars logotyp bär
  // ordmärket "GOATLANE", stod namnet därför två gånger på omslaget utan väg
  // ur (mätt 2026-09-05).
  // `includeTitle` skiljer nu "tom" från "avstängd", precis som `includeLogo`
  // gör för logotypen — default PÅ (`!== false`), så inget befintligt omslag
  // ändras. Värdet i fältet står kvar: att slå på växeln igen ger tillbaka
  // titeln, alltså förstörelsefritt.
  const showTitle = pageColors.includeTitle !== false;
  const title = showTitle ? (pageColors.frontTitle || brandName || companyName || '') : '';
  // Smal kolumn: det längsta ordet ska rymmas på en rad (mätt 2026-12-11, se
  // longestWordFontCap). Kolumnen är 44 % av sidan; luften (8 % per sida) räknas mot hela sidan.
  const splitTitleCap = (st) => {
    if (!isSplit) return st;
    const cap = longestWordFontCap(title, 794 * (0.44 - 2 * 0.08));
    if (!cap) return st;
    const base = typeof st.fontSize === 'number' ? `${st.fontSize}px` : st.fontSize;
    return base ? { ...st, fontSize: `min(${base}, ${cap}px)` } : st;
  };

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

  // Per-template image treatment, with a per-image colour override (Inspector
  // Color popup) taking precedence over the template default.
  const treatFilter = coverImageFilterFor(ds, pageColors.imgColor);

  // SCRIM — a uniform darkening veil over a full-bleed photo. The fix for a
  // bright / loud user image clashing with the text + logo on top. Resolution:
  //   1. a manual per-page value (the sidebar slider) always wins;
  //   2. otherwise AUTO — sampled from the photo's brightness (bright → darker);
  //   3. otherwise a fixed per-template / per-layout fallback (auto unavailable).
  const scrimDefault = ds.coverScrim ?? ({ 'center-low': 0.3, 'bottom-left': 0.28, 'bottom-center': 0.28, 'top-left': 0.34, 'center': 0.2 })[layoutKey] ?? 0.25;
  const scrim = pageColors.coverScrim ?? autoScrim ?? scrimDefault;
  // Uppläggen där bilden har en egen ruta (delat, band, panel, magasin) lägger
  // ingen text på fotot, så de mörkar inte av sig själva. Men en flyttad logga
  // eller rubrik kan ligga där, så "Mörka bilden" gäller dem också; förval 0,
  // så inget befintligt omslag ändras (Calle 2026-12-03).
  // EN bildtagg för alla upplägg: utsnitt (heroPosX/Y) och zoom (heroScale),
  // samma geometri som BgCropOverlay räknar med (scale kring fokuspunkten).
  const heroX = pageColors.heroPosX ?? 50;
  const heroY = pageColors.heroPosY ?? 50;
  const heroScale = pageColors.heroScale ?? 1;
  const heroImg = (
    <img src={pageColors.heroImage} alt="" data-style-target="image" data-style-label="Cover image"
      onDoubleClick={canDrag ? () => startCrop(pageColors.id) : undefined}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', objectFit: 'cover', objectPosition: `${heroX}% ${heroY}%`, transform: heroScale !== 1 ? `scale(${heroScale})` : undefined, transformOrigin: `${heroX}% ${heroY}%`, display: 'block', filter: treatFilter }} />
  );
  const cropTool = cropping && pageColors.heroImage
    ? <CoverImageCrop pageId={pageColors.id} src={pageColors.heroImage} posX={heroX} posY={heroY} scale={heroScale} zoom={zoom} />
    : null;
  const heroDimmed = (
    <>
      {heroImg}
      {pageColors.coverScrim > 0 && <div data-cover-dim style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${pageColors.coverScrim})`, pointerEvents: 'none' }} />}
      {cropTool}
    </>
  );

  // Legibility gradient weighted toward the anchor edge so the type always
  // lands on the darkest part of the photo.
  const gradient = layoutKey === 'top-left'
    ? 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.12) 42%, rgba(0,0,0,0.15) 100%)'
    : layoutKey === 'center'
      ? 'linear-gradient(0deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.15) 45%, rgba(0,0,0,0.25) 100%)'
      : 'linear-gradient(0deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.18) 50%, rgba(0,0,0,0.04) 100%)';

  // The type stack — logo, eyebrow, title, accent motif, contact — shared by
  // every archetype. The wrapping element below anchors it per layout.
  const typeBlock = (
    <>
      {showLogo && (
        <img
          src={logoSrc}
          alt=""
          data-element-id="front-logo" data-role="pageLogo"
          data-style-target="image" data-style-label="Cover logo"
          onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
          onClick={canDrag ? guard(dLogo, () => select('front-logo', 'pageLogo')) : undefined}
          style={{ ...logoHeightStyle(logoEntry?.overrides, 70), maxWidth: logoMaxW('60%'), width: 'auto', objectFit: 'contain', marginBottom: 26, filter: logoToneFilter(logoEntry?.overrides, onDark ? 'brightness(0) invert(1)' : undefined), cursor: canDrag ? 'move' : undefined, ...offOf('front-logo') }}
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

      {(title || editingField === 'frontTitle') && (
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
        style={{ ...splitTitleCap(pageTextStyle('pageTitle', ds, overrides[EID.frontTitle]?.overrides, { defaultVariant: 'L', fallbackColor: headingColor })), maxWidth: '100%', overflowWrap: 'break-word', textShadow: shadow, textAlign: align, ...offOf(EID.frontTitle) }}
      />
      )}

      {showRule && (
        <div
          data-element-id="front-divider" data-role="coverDivider"
          data-style-target="rule" data-style-label="Cover divider"
          onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
          onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('front-divider', 'coverDivider')) : () => select('front-divider', 'coverDivider'))}
          style={{
            margin: align === 'left' ? '24px 0 0' : '22px auto 0',
            cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
            display: 'block',
            width: 'fit-content',
            ...offOf('front-divider'),
          }}
        >
          <CoverDivider variant={accent} color={dividerColorFor(accent, ruleColor, motifColor)} thickness={ruleThickness} length={ruleWidth} />
        </div>
      )}

      {/* Shared contact / social block (same component on the Back cover). */}
      <CoverContactBlock eid="front-contact" pageId={pageColors.id} align={align} coverFields={coverFields} profile={profile} ds={ds} bodyColor={bodyColor} shadow={shadow} bareMode={bareMode} editable={editable} zoom={zoom} />
    </>
  );

  // TYPE-LED (Nordic / Tokyo / Rayon): a big title up top on the white page,
  // then a contained, mono-tinted photo below — the type never sits on the
  // photo, so it holds with any image and reads as a clean type cover with
  // none. Tokyo adds a hairline registration frame.
  if (isTypeLed) {
    const ink = pageColors.customTextColor || pickTextColor(bgColor);
    // Samma mätning som eyebrown ovan: #94a3b8 ger ~2.5:1 på vitt papper och
    // 70 % vit över en bild är pigmentlös. Tonen behålls när den klarar 4.5:1.
    const mutedTone = furnitureColor(bgColor, pickTextColor(bgColor, { lightColor: '#ffffff', darkColor: '#94a3b8' }), 4.5);
    const hairline = onDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)';
    const motif = ds.accentColor || ink;
    // Ramen är per SIDA med mallen som fallback — samma kaskad som coverLayout
    // (sidan → mallen), så en tänd/släckt ram överlever ett mallbyte och går
    // att sätta där den syns (`tpl-cover-archetypes-selectable`, spec §9 S3).
    const frameOn = pageColors.coverFrame ?? ds.coverFrame;
    return (
      <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, background: bgColor, display: 'flex', flexDirection: 'column', padding: frameOn ? '54px' : '10% 9%', overflow: 'hidden' }}>
        {frameOn && <div style={{ position: 'absolute', inset: 22, border: `1px solid ${hairline}`, pointerEvents: 'none' }} />}
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
          {showLogo && (
            <img
              src={logoSrc}
              alt=""
              data-element-id="front-logo" data-role="pageLogo"
              data-style-target="image" data-style-label="Cover logo"
              onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
              onClick={canDrag ? guard(dLogo, () => select('front-logo', 'pageLogo')) : undefined}
              style={{ ...logoHeightStyle(logoEntry?.overrides, 40), maxWidth: logoMaxW('55%'), width: 'auto', objectFit: 'contain', marginBottom: 22, filter: logoToneFilter(logoEntry?.overrides, onDark ? 'brightness(0) invert(1)' : undefined), cursor: canDrag ? 'move' : undefined, ...offOf('front-logo') }}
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
              style={{ ...pageTextStyle('pageEyebrow', ds, overrides[EID.frontEyebrow]?.overrides, { defaultVariant: 'M', fallbackColor: mutedTone }), marginBottom: 14, textAlign: 'left', ...offOf(EID.frontEyebrow) }}
            />
          )}
          {(title || editingField === 'frontTitle') && (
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
            style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.frontTitle]?.overrides, { defaultVariant: 'L', fallbackColor: ink }), maxWidth: '100%', overflowWrap: 'break-word', textAlign: 'left', ...offOf(EID.frontTitle) }}
          />
          )}
          {showRule && (
            <div
              data-element-id="front-divider" data-role="coverDivider"
              data-style-target="rule" data-style-label="Cover divider"
              onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
              onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('front-divider', 'coverDivider')) : () => select('front-divider', 'coverDivider'))}
              style={{
                marginTop: 18, cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
                display: 'block',
                width: 'fit-content',
                ...offOf('front-divider'),
              }}
            >
              <CoverDivider variant={accent} color={dividerColorFor(accent, motif, motif)} thickness={ruleThickness} length={ruleWidth} />
            </div>
          )}
        </div>
        {hasImage
          ? (
            <div style={{ flex: '1 1 auto', minHeight: PHOTO_FLOOR, position: 'relative', overflow: 'hidden', marginTop: '8%', border: `1px solid ${hairline}` }}>
              {heroDimmed}
            </div>
          )
          : <div style={{ flex: '1 1 auto' }} />}
        <CoverContactBlock eid="front-contact" pageId={pageColors.id}align="left" coverFields={coverFields} profile={profile} ds={ds} bodyColor={mutedTone} shadow={undefined} bareMode={bareMode} editable={editable} zoom={zoom} />
      </div>
    );
  }

  // BAND-BOTTOM (Editorial): a full-bleed photo with an oversized title in a
  // solid ink band across the bottom — the red dot accent rides the band. The
  // type sits on solid colour (robust to any photo); with no photo the top
  // becomes an accent block so the canvas stays composed.
  if (isBand) {
    const bandBg = '#15110f';
    const bandText = '#ffffff';
    // Bandet är en känd färg — mät mot DEN, inte mot pappret. 70 % vit var en
    // gissning som höll så länge bandet var mörkt.
    const bandEyebrow = furnitureColor(bandBg, '#ffffff', 4.5);
    return (
      <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: bandBg, overflow: 'hidden' }}>
        <div style={{ flex: '1 1 60%', minHeight: PHOTO_FLOOR, position: 'relative', overflow: 'hidden' }}>
          {hasImage
            ? heroDimmed
            : <div style={{ position: 'absolute', inset: 0, background: ds.accentColor || bandBg }} />}
        </div>
        <div style={{ flex: '0 0 auto', background: bandBg, padding: '8% 8% 9%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
          {showLogo && (
            <img
              src={logoSrc}
              alt=""
              data-element-id="front-logo" data-role="pageLogo"
              data-style-target="image" data-style-label="Cover logo"
              onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
              onClick={canDrag ? guard(dLogo, () => select('front-logo', 'pageLogo')) : undefined}
              style={{ ...logoHeightStyle(logoEntry?.overrides, 40), maxWidth: logoMaxW('55%'), width: 'auto', objectFit: 'contain', marginBottom: 18, filter: logoToneFilter(logoEntry?.overrides, 'brightness(0) invert(1)'), cursor: canDrag ? 'move' : undefined, ...offOf('front-logo') }}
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
              style={{ ...pageTextStyle('pageEyebrow', ds, overrides[EID.frontEyebrow]?.overrides, { defaultVariant: 'M', fallbackColor: bandEyebrow }), marginBottom: 12, textAlign: 'left', ...offOf(EID.frontEyebrow) }}
            />
          )}
          {(title || editingField === 'frontTitle') && (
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
            style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.frontTitle]?.overrides, { defaultVariant: 'L', fallbackColor: bandText }), maxWidth: '100%', overflowWrap: 'break-word', textAlign: 'left', ...offOf(EID.frontTitle) }}
          />
          )}
          {showRule && (
            <div
              data-element-id="front-divider" data-role="coverDivider"
              data-style-target="rule" data-style-label="Cover divider"
              onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
              onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('front-divider', 'coverDivider')) : () => select('front-divider', 'coverDivider'))}
              style={{
                marginTop: 18, cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
                display: 'block',
                width: 'fit-content',
                ...offOf('front-divider'),
              }}
            >
              <CoverDivider variant={accent} color={dividerColorFor(accent, ds.accentColor || 'rgba(255,255,255,0.5)', ds.accentColor || bandText)} thickness={ruleThickness} length={ruleWidth} />
            </div>
          )}
          <CoverContactBlock eid="front-contact" pageId={pageColors.id}align="left" coverFields={coverFields} profile={profile} ds={ds} bodyColor={bandEyebrow} shadow={undefined} bareMode={bareMode} editable={editable} zoom={zoom} />
        </div>
      </div>
    );
  }

  // PANEL (Warm Sand): a magazine masthead cover. Logo + issue eyebrow sit on a
  // baseline rule; a FRAMED, palette-tinted photo panel is the hero; a big serif
  // title closes on the solid page. This is the robustness archetype — the type
  // never touches raw photo, the photo is contained + treated, and with no photo
  // the panel becomes an accent colour block so the canvas is never empty.
  if (isPanel) {
    const ink = pageColors.customTextColor || pickTextColor(bgColor);
    const muted = ds.accentColor || ink;
    const onAccent = pickTextColor(muted);
    return (
      <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, background: bgColor, display: 'flex', flexDirection: 'column', padding: '7% 7% 8%', overflow: 'hidden' }}>
        {/* Masthead — logo left, issue eyebrow right */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, minHeight: 24 }}>
          {showLogo ? (
            <img
              src={logoSrc}
              alt=""
              data-element-id="front-logo" data-role="pageLogo"
              data-style-target="image" data-style-label="Cover logo"
              onPointerDown={canDrag ? dLogo.onPointerDown : undefined}
              onClick={canDrag ? guard(dLogo, () => select('front-logo', 'pageLogo')) : undefined}
              style={{ ...logoHeightStyle(logoEntry?.overrides, 42), maxWidth: logoMaxW('55%'), width: 'auto', objectFit: 'contain', filter: logoToneFilter(logoEntry?.overrides, undefined), cursor: canDrag ? 'move' : undefined, ...offOf('front-logo') }}
            />
          ) : (brandName || companyName) ? (
            // No logo image → a compact type wordmark of the brand name keeps the
            // masthead from reading empty (e.g. a member who started from a sample,
            // kept their own brand name, and hasn't uploaded a logo yet). The big
            // serif title still closes the cover below; this mirrors the logo+title
            // structure a brand WITH a logo gets.
            <span style={{ fontFamily: ds.headerFontFamily || ds.fontFamily || bodyFont, fontWeight: 600, fontSize: 15, letterSpacing: '0.14em', textTransform: 'uppercase', color: ink, maxWidth: '60%' }}>
              {brandName || companyName}
            </span>
          ) : <span />}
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
              style={{ ...pageTextStyle('pageEyebrow', ds, overrides[EID.frontEyebrow]?.overrides, { defaultVariant: 'S', fallbackColor: muted }), textAlign: 'right', whiteSpace: 'nowrap', ...offOf(EID.frontEyebrow) }}
            />
          )}
        </div>
        {showRule && (
          <div
            data-element-id="front-divider" data-role="coverDivider"
            data-style-target="rule" data-style-label="Cover divider"
            onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
            onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('front-divider', 'coverDivider')) : () => select('front-divider', 'coverDivider'))}
            style={{ width: '100%', marginTop: 12, cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'), ...offOf('front-divider') }}
          >
            <CoverDivider variant={accent} color={dividerColorFor(accent, muted, ds.accentColor || muted)} thickness={ruleThickness} fullWidth />
          </div>
        )}

        {/* Framed, treated photo panel — or an accent block when no image */}
        <div style={{ flex: '1 1 auto', minHeight: PHOTO_FLOOR, position: 'relative', overflow: 'hidden', margin: '26px 0', boxShadow: COVER_PANEL_SHADOW }}>
          {hasImage ? (
            heroDimmed
          ) : (
            <div style={{ position: 'absolute', inset: 0, background: muted, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 1, height: '38%', background: onAccent, opacity: 0.5 }} />
            </div>
          )}
        </div>

        {/* Title closes the cover, left-anchored on the solid page */}
        {(title || editingField === 'frontTitle') && (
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
          style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.frontTitle]?.overrides, { defaultVariant: 'L', fallbackColor: ink }), maxWidth: '100%', overflowWrap: 'break-word', textAlign: 'left', ...offOf(EID.frontTitle) }}
        />
        )}
        <CoverContactBlock eid="front-contact" pageId={pageColors.id}align="left" coverFields={coverFields} profile={profile} ds={ds} bodyColor={muted} shadow={undefined} bareMode={bareMode} editable={editable} zoom={zoom} />
      </div>
    );
  }

  // SPLIT-LEFT (Aesop): a solid colour band carries the type on the left while
  // the hero photo fills the right — an editorial cover, not text-over-photo.
  if (isSplit) {
    return (
      <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, display: 'flex', overflow: 'hidden', background: bgColor }}>
        {/* minWidth 0: en flexdel krymper annars aldrig under sitt innehåll, så en
            förstorad logga vidgade kolumnen och knuffade bildhalvan 378 px åt höger
            (Calle 2026-12-03). Loggan sticker i stället ut över bilden. */}
        <div style={{ flex: '0 0 44%', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', textAlign: 'left', padding: '11% 8%', position: 'relative', zIndex: 1 }}>
          {typeBlock}
        </div>
        {/* Right side: the photo, or a tonal accent panel so the cover never
            gaps empty when there's no image. */}
        <div style={{ flex: '1 1 56%', minWidth: 0, position: 'relative', overflow: 'hidden', background: hasImage ? undefined : (ds.accentColor || pickTextColor(bgColor)) }}>
          {hasImage
            ? heroDimmed
            : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 1, height: '40%', background: pickTextColor(ds.accentColor || '#000'), opacity: 0.4 }} /></div>}
        </div>
      </div>
    );
  }

  return (
    <div data-cover-root data-cover-zoom={zoom} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: L.jc, alignItems: L.ai, padding: L.pad, overflow: 'hidden' }}>
      {/* Full-bleed hero image + scrim veil + anchor-weighted gradient */}
      {textOnImage && (
        <>
          {heroImg}
          {scrim > 0 && <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${scrim})`, pointerEvents: 'none' }} />}
          <div style={{ position: 'absolute', inset: 0, background: gradient, pointerEvents: 'none' }} />
          {cropTool}
        </>
      )}
      {/* Technical frame motif (Tokyo) */}
      {isFrame && <div style={{ position: 'absolute', inset: 22, border: `1px solid ${onDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.28)'}`, pointerEvents: 'none' }} />}

      <div style={{ position: 'relative', textAlign: align, maxWidth: align === 'left' ? '80%' : '86%', display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center' }}>
        {typeBlock}
      </div>
    </div>
  );
}
