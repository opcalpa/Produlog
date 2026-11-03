import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pageTextStyle } from '../../lib/pageTextStyle';
import { coverTransform } from '../../lib/coverObjects';
import EditablePageText from './EditablePageText';
import useCoverDrag from '../../hooks/useCoverDrag';
import useAutoScrim from '../../hooks/useAutoScrim';
import { coverImageFilterFor } from '../../lib/coverTreatments';
import { resolveDividerStyle } from '../../lib/dividerStyle';
import CoverDivider, { dividerColorFor } from './CoverDivider';
import { layoutOf } from '../../lib/pageLayouts';
import { useT } from '../../i18n/useI18n';

// Stable element-ids for the three season text fields. One per field, since
// there's only ever a single instance of each on the Collection page.
const SEASON_EID = {
  seasonTitle: 'season-title',
  seasonSubtitle: 'season-subtitle',
  seasonDescription: 'season-description',
};
// Field → universal semantic text-role (shared across all special pages).
const ROLE = {
  seasonTitle: 'pageTitle',
  seasonSubtitle: 'pageEyebrow',
  seasonDescription: 'pageDescription',
};

/**
 * Auto-rendered Season/Collection page content.
 * Full-page hero with text overlay, styled from documentStyles.
 * P1d-followup: title / subtitle / description are click-to-edit on
 * the design canvas (single instance per field, so no "All …" toggle).
 */
export default function SeasonContent({ documentStyles, pageColors = {}, bareMode = false, editable = false, zoom = 1 }) {
  const ds = documentStyles || {};
  const seasonTitle = useProfileStore((s) => s.seasonTitle);
  const t = useT();
  const seasonSubtitle = useProfileStore((s) => s.seasonSubtitle);
  const seasonImage = useProfileStore((s) => s.seasonImage);
  const seasonDescription = useProfileStore((s) => s.seasonDescription);
  const seasonBgColor = useProfileStore((s) => s.seasonBgColor);
  const setField = useProfileStore((s) => s.setField);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const select = useCatalogSelectionStore((s) => s.select);

  // editingField: 'seasonTitle' | 'seasonSubtitle' | 'seasonDescription' | null
  const [editingField, setEditingField] = useState(null);

  const startEdit = (field) => {
    if (bareMode) return;
    setEditingField(field);
    select(SEASON_EID[field], ROLE[field]);
  };
  const stopEdit = () => setEditingField(null);
  const commit = (field, value) => setField(field, value);

  // Drag-to-move — one hook per movable object (fixed set, so unconditional).
  // Single click selects, double click edits, drag repositions. Mirrors covers.
  const canDrag = editable && !bareMode;
  const dTitle = useCoverDrag({ eid: SEASON_EID.seasonTitle, role: ROLE.seasonTitle, zoom, enabled: canDrag });
  const dSubtitle = useCoverDrag({ eid: SEASON_EID.seasonSubtitle, role: ROLE.seasonSubtitle, zoom, enabled: canDrag });
  const dDescription = useCoverDrag({ eid: SEASON_EID.seasonDescription, role: ROLE.seasonDescription, zoom, enabled: canDrag });
  const dDivider = useCoverDrag({ eid: 'season-divider', role: 'coverDivider', zoom, enabled: canDrag });
  // Per-template image treatment + auto-darkening (parity with the Front cover).
  // Hooks kept above the early return below.
  const treatFilter = coverImageFilterFor(ds, pageColors.imgColor);
  const autoScrim = useAutoScrim(seasonImage, Boolean(seasonImage));
  // A click that ends a real drag must not also select/edit — swallow it once.
  const guard = (d, fn) => () => {
    if (d.wasDragged.current) { d.wasDragged.current = false; return; }
    fn();
  };
  const selectField = (field) => { if (!bareMode) select(SEASON_EID[field], ROLE[field]); };
  // Per-object position offset (drag / arrow-key nudge), stored in the override.
  const offOf = (eid) => coverTransform(overrides[eid]?.overrides);

  // Per-template composition: where the type block sits + the accent motif.
  const align = ds.coverAlign === 'left' ? 'left' : 'center';
  const accent = ds.coverAccent || 'rule';

  const bodyFont = ds.fontFamily || 'Arial, sans-serif';
  const headingColor = pageColors.customTextColor || ds.headerColor || '#1e293b';
  const bodyColor = pageColors.customTextColor || ds.cellColor || '#475569';
  const bgColor = pageColors.customBg || seasonBgColor || ds.groupHeaderBg || '#1e293b';

  // Detect if bg is dark to choose light/dark text
  const isDarkBg = (() => {
    const hex = bgColor.replace('#', '');
    if (hex.length < 6) return true;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  })();

  // TYPLEDD — kollektionssidan som ren typografi på mallens papper, utan bild.
  // Skiljer sig strukturellt från "ingen bild uppladdad": här FINNS bilden kvar
  // i profilen och kommer tillbaka orörd om man byter tillbaka. Ett upplägg
  // väljer vad som visas, det raderar aldrig.
  const isTypeLed = layoutOf('season', pageColors, ds) === 'type-led';
  const hasImage = Boolean(seasonImage) && !isTypeLed;
  const hasContent = Boolean(seasonTitle || seasonSubtitle);

  // Divider as a shared object type (see resolveDividerStyle / FrontCover).
  const dv = resolveDividerStyle({
    ds, override: overrides['season-divider']?.overrides, page: pageColors,
    fallbackColor: (hasImage || isDarkBg) ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'),
    fallbackLength: 50,
  });

  // Se BrandIntroContent: tomrums-texten är en redigerings-affordance och får
  // aldrig renderas i export, delningslänk eller presentation.
  if (!hasContent && !hasImage && !bareMode) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          {t('pageEmptySeason')}
        </p>
      </div>
    );
  }

  // Full-page hero with centered text overlay
  return (
    <div
      data-cover-root data-cover-zoom={zoom}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Background image */}
      {hasImage && (
        <>
          <img
            src={seasonImage}
            alt={seasonTitle}
            data-style-target="image" data-style-label="Collection image"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              filter: treatFilter,
            }}
          />
          {autoScrim > 0 && <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${autoScrim})`, pointerEvents: 'none' }} />}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(0deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.1) 100%)',
            }}
          />
        </>
      )}

      {/* No-image fallback — the brand background colour with a subtle tonal
          vignette so the page reads as composed depth, not a flat fill. */}
      {!hasImage && (
        <>
          <div style={{ position: 'absolute', inset: 0, backgroundColor: bgColor }} />
          <div style={{ position: 'absolute', inset: 0, background: isDarkBg ? 'radial-gradient(120% 90% at 50% 30%, rgba(255,255,255,0.06), rgba(0,0,0,0.18))' : 'radial-gradient(120% 90% at 50% 30%, rgba(255,255,255,0.25), rgba(0,0,0,0.06))', pointerEvents: 'none' }} />
        </>
      )}

      {/* Type block — centred or left-anchored per the active template */}
      <div
        style={{
          position: 'relative',
          textAlign: align,
          padding: '40px',
          maxWidth: align === 'left' ? '72%' : '80%',
          marginRight: align === 'left' ? 'auto' : undefined,
        }}
      >
        {/* Subtitle (e.g. "New Collection") */}
        {(seasonSubtitle || editingField === 'seasonSubtitle') && (
          <EditablePageText
            value={seasonSubtitle}
            editing={editingField === 'seasonSubtitle'}
            onStartEdit={() => startEdit('seasonSubtitle')}
            onCommit={(v) => commit('seasonSubtitle', v)}
            onStopEdit={stopEdit}
            onSelect={canDrag ? guard(dSubtitle, () => selectField('seasonSubtitle')) : undefined}
            onPointerDown={canDrag ? dSubtitle.onPointerDown : undefined}
            placeholder="Collection subtitle"
            bareMode={bareMode}
            eid={SEASON_EID.seasonSubtitle} role={ROLE.seasonSubtitle}
            dataStyleTarget="body" dataStyleLabel="Collection subtitle"
            style={{
              ...pageTextStyle('pageEyebrow', ds, overrides[SEASON_EID.seasonSubtitle]?.overrides, {
                defaultVariant: 'M',
                fallbackColor: (hasImage || isDarkBg) ? 'rgba(255,255,255,0.8)' : bodyColor,
              }),
              marginBottom: 12,
              textShadow: (hasImage || isDarkBg) ? '0 1px 4px rgba(0,0,0,0.3)' : undefined,
              textAlign: align,
              ...offOf(SEASON_EID.seasonSubtitle),
            }}
          />
        )}

        {/* Main title (e.g. "Spring / Summer 2026") */}
        {(seasonTitle || editingField === 'seasonTitle') && (
          <EditablePageText
            value={seasonTitle}
            editing={editingField === 'seasonTitle'}
            onStartEdit={() => startEdit('seasonTitle')}
            onCommit={(v) => commit('seasonTitle', v)}
            onStopEdit={stopEdit}
            onSelect={canDrag ? guard(dTitle, () => selectField('seasonTitle')) : undefined}
            onPointerDown={canDrag ? dTitle.onPointerDown : undefined}
            placeholder="Collection title"
            bareMode={bareMode}
            eid={SEASON_EID.seasonTitle} role={ROLE.seasonTitle}
            dataStyleTarget="header" dataStyleLabel="Collection title"
            style={{
              ...pageTextStyle('pageTitle', ds, overrides[SEASON_EID.seasonTitle]?.overrides, {
                defaultVariant: 'L',
                fallbackColor: (hasImage || isDarkBg) ? '#ffffff' : headingColor,
              }),
              textShadow: (hasImage || isDarkBg) ? '0 2px 8px rgba(0,0,0,0.3)' : undefined,
              textAlign: align,
              ...offOf(SEASON_EID.seasonTitle),
            }}
          />
        )}

        {/* Decorative accent — rule / dot / asterisk per the active template */}
        {pageColors.showRule !== false && (
          <div
            data-element-id="season-divider" data-role="coverDivider"
            data-style-target="rule" data-style-label="Collection divider"
            onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
            onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('season-divider', 'coverDivider')) : () => select('season-divider', 'coverDivider'))}
            style={{
              margin: align === 'left' ? '20px 0' : '20px auto',
              cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
              display: 'block',
              width: 'fit-content',
              ...offOf('season-divider'),
            }}
          >
            <CoverDivider variant={accent} color={dividerColorFor(accent, dv.color, (hasImage || isDarkBg) ? 'rgba(255,255,255,0.85)' : (ds.accentColor || ds.borderColor || '#cbd5e1'))} thickness={dv.thickness} length={dv.length} />
          </div>
        )}

        {/* Description */}
        {(seasonDescription || editingField === 'seasonDescription') && (
          <EditablePageText
            value={seasonDescription}
            editing={editingField === 'seasonDescription'}
            onStartEdit={() => startEdit('seasonDescription')}
            onCommit={(v) => commit('seasonDescription', v)}
            onStopEdit={stopEdit}
            onSelect={canDrag ? guard(dDescription, () => selectField('seasonDescription')) : undefined}
            onPointerDown={canDrag ? dDescription.onPointerDown : undefined}
            placeholder="Collection description"
            multiline
            bareMode={bareMode}
            eid={SEASON_EID.seasonDescription} role={ROLE.seasonDescription}
            dataStyleTarget="body" dataStyleLabel="Collection description"
            style={{
              ...pageTextStyle('pageDescription', ds, overrides[SEASON_EID.seasonDescription]?.overrides, {
                defaultVariant: 'M',
                fallbackColor: (hasImage || isDarkBg) ? 'rgba(255,255,255,0.85)' : bodyColor,
              }),
              maxWidth: 400,
              margin: '0 auto',
              textShadow: (hasImage || isDarkBg) ? '0 1px 3px rgba(0,0,0,0.3)' : undefined,
              textAlign: align,
              ...offOf(SEASON_EID.seasonDescription),
            }}
          />
        )}
      </div>
    </div>
  );
}
