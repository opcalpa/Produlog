import { socialIcons } from '../icons/SocialIcons';
import { pageTextStyle } from '../../lib/pageTextStyle';
import { coverContactGroups } from '../../lib/coverObjects';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useCoverDrag from '../../hooks/useCoverDrag';
import { useT } from '../../i18n/useI18n';

// Shared contact / social footer for the Front AND Back covers. ONE
// implementation — both pages render this. Company group (name / brand /
// address) + social/web group (with icons). Values are read LIVE from the
// profile via coverContactGroups() (no duplication). The whole block is one
// selectable unit using the shared `pageContact` role, so its format is
// controlled from one place; `eid` gives each page an optional override.
//
// Props: eid, align, coverFields, profile, ds, bodyColor, shadow, bareMode, editable, zoom.
export default function CoverContactBlock({ eid, pageId, align = 'center', coverFields = {}, profile = {}, ds = {}, bodyColor, shadow, bareMode = false, editable = false, zoom = 1 }) {
  const t = useT();
  const overrides = useCatalogPageStore((s) => s.overrides);
  const select = useCatalogSelectionStore((s) => s.select);
  const selected = useCatalogSelectionStore((s) => s.selected.some((x) => x.id === eid));
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  // The whole contact MODULE can be removed from the cover (× on canvas, or the
  // Contact toggle in the inspector). Lossless — values stay in Profile.
  const includeContact = useCatalogPageStore((s) => (pageId ? s.specialPages[pageId]?.includeContact : undefined));
  // Drag-to-move (edit mode only). Hook is unconditional — must precede the
  // early return below to satisfy the rules of hooks.
  const { onPointerDown, wasDragged } = useCoverDrag({ eid, role: 'pageContact', zoom, enabled: editable && !bareMode });

  // Removed by the user → gone everywhere (edit + customer), no empty ghost.
  if (includeContact === false) return null;

  const removeModule = pageId ? () => setPageColors(pageId, { includeContact: false }) : undefined;

  const { companyLines, socials } = coverContactGroups(coverFields, profile);
  const isEmpty = companyLines.length === 0 && socials.length === 0;
  // Empty: drop the block entirely on customer surfaces, but keep a faint,
  // selectable placeholder in the editor so clicking it opens the contact
  // inspector (where the fields get turned on — solves the chicken/egg).
  if (isEmpty && (bareMode || !editable)) return null;

  // Small × to remove the whole module (edit mode only). Stops propagation so it
  // never triggers select/drag.
  const RemoveX = ({ style }) => (removeModule && editable && !bareMode ? (
    <button
      type="button"
      title={t('removeContactBlock')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); removeModule(); }}
      style={{
        position: 'absolute', width: 18, height: 18, lineHeight: '16px', textAlign: 'center',
        borderRadius: '50%', border: '1px solid currentColor', background: 'rgba(0,0,0,0.35)',
        color: '#fff', fontSize: 12, cursor: 'pointer', padding: 0, opacity: 0.85, ...style,
      }}
    >×</button>
  ) : null);

  // Position offset (drag / arrow-key nudge) shares the element's override entry.
  const off = overrides[eid]?.overrides;
  const transform = off && (off.dx || off.dy) ? `translate(${off.dx || 0}px, ${off.dy || 0}px)` : undefined;

  // Click selects — unless it was the tail of a real drag (then swallow it).
  const onClick = bareMode ? undefined : () => {
    if (wasDragged.current) { wasDragged.current = false; return; }
    select(eid, 'pageContact');
  };

  if (isEmpty) {
    return (
      <div
        data-element-id={eid} data-role="pageContact"
        data-style-target="body" data-style-label="Cover contact"
        onClick={onClick}
        style={{
          position: 'relative', marginTop: 24, textAlign: align, cursor: 'pointer',
          fontSize: '0.78em', letterSpacing: '0.06em', textTransform: 'uppercase',
          color: bodyColor, opacity: 0.5, border: `1px dashed ${bodyColor || 'currentColor'}`,
          borderRadius: 4, padding: '6px 10px', display: 'inline-block',
        }}
      >
        {t('addContactDetails')}
        <RemoveX style={{ top: -9, right: -9 }} />
      </div>
    );
  }

  return (
    <div
      data-element-id={eid} data-role="pageContact"
      data-style-target="body" data-style-label="Cover contact"
      onPointerDown={bareMode ? undefined : onPointerDown}
      onClick={onClick}
      style={{
        position: 'relative',
        marginTop: 24,
        ...pageTextStyle('pageContact', ds, overrides[eid]?.overrides, { defaultVariant: 'M', fallbackColor: bodyColor }),
        transform,
        textShadow: shadow,
        textAlign: align,
        cursor: bareMode ? undefined : (editable ? 'move' : 'pointer'),
      }}
    >
      {selected && <RemoveX style={{ top: -9, right: -9 }} />}
      {companyLines.map((line, i) => (
        <div key={i} style={{ marginBottom: 4 }}>{line}</div>
      ))}
      {socials.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: align === 'left' ? 'flex-start' : 'center', gap: '6px 14px', marginTop: companyLines.length ? 12 : 0, fontSize: '0.9em', letterSpacing: '0.04em' }}>
          {socials.map(({ source, value, display, also = [] }) => {
            // Samma handtag på flera kanaler: alla ikoner, texten en gång.
            const icons = [source, ...also].map((s) => [s, socialIcons[s]]).filter(([, I]) => I);
            return (
              <span key={source} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                {icons.map(([s, Icon]) => <Icon key={s} style={{ width: '1em', height: '1em', flexShrink: 0 }} />)}
                {display || value}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
