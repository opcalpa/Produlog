import { useEffect, useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';

// Stable element-ids for the three season text fields. One per field, since
// there's only ever a single instance of each on the Collection page.
const SEASON_EID = {
  seasonTitle: 'season-title',
  seasonSubtitle: 'season-subtitle',
  seasonDescription: 'season-description',
};

/**
 * Auto-rendered Season/Collection page content.
 * Full-page hero with text overlay, styled from documentStyles.
 * P1d-followup: title / subtitle / description are click-to-edit on
 * the design canvas (single instance per field, so no "All …" toggle).
 */
export default function SeasonContent({ documentStyles, pageColors = {} }) {
  const ds = documentStyles || {};
  const seasonTitle = useProfileStore((s) => s.seasonTitle);
  const seasonSubtitle = useProfileStore((s) => s.seasonSubtitle);
  const seasonImage = useProfileStore((s) => s.seasonImage);
  const seasonDescription = useProfileStore((s) => s.seasonDescription);
  const seasonBgColor = useProfileStore((s) => s.seasonBgColor);
  const setField = useProfileStore((s) => s.setField);
  const select = useCatalogSelectionStore((s) => s.select);

  // editingField: 'seasonTitle' | 'seasonSubtitle' | 'seasonDescription' | null
  const [editingField, setEditingField] = useState(null);

  const startEdit = (field) => {
    setEditingField(field);
    select(SEASON_EID[field], field);
  };
  const stopEdit = () => setEditingField(null);
  const commit = (field, value) => setField(field, value);

  const headerFont = ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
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

  const hasImage = Boolean(seasonImage);
  const hasContent = Boolean(seasonTitle || seasonSubtitle);

  if (!hasContent && !hasImage) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          Add a collection title and image in the sidebar to populate this page.
        </p>
      </div>
    );
  }

  // Full-page hero with centered text overlay
  return (
    <div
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
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(0deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.1) 100%)',
            }}
          />
        </>
      )}

      {/* No-image fallback background */}
      {!hasImage && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: bgColor,
          }}
        />
      )}

      {/* Centered text */}
      <div
        style={{
          position: 'relative',
          textAlign: 'center',
          padding: '40px',
          maxWidth: '80%',
        }}
      >
        {/* Subtitle (e.g. "New Collection") */}
        {(seasonSubtitle || editingField === 'seasonSubtitle') && (
          <EditableSeasonText
            value={seasonSubtitle}
            field="seasonSubtitle"
            editing={editingField === 'seasonSubtitle'}
            onStartEdit={() => startEdit('seasonSubtitle')}
            onCommit={(v) => commit('seasonSubtitle', v)}
            onStopEdit={stopEdit}
            placeholder="Collection subtitle"
            style={{
              fontFamily: bodyFont,
              fontSize: 12,
              fontWeight: 500,
              color: (hasImage || isDarkBg) ? 'rgba(255,255,255,0.8)' : bodyColor,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              marginBottom: 12,
              textShadow: (hasImage || isDarkBg) ? '0 1px 4px rgba(0,0,0,0.3)' : undefined,
              textAlign: 'center',
            }}
            dataStyleTarget="body" dataStyleLabel="Collection subtitle"
          />
        )}

        {/* Main title (e.g. "Spring / Summer 2026") */}
        {(seasonTitle || editingField === 'seasonTitle') && (
          <EditableSeasonText
            value={seasonTitle}
            field="seasonTitle"
            editing={editingField === 'seasonTitle'}
            onStartEdit={() => startEdit('seasonTitle')}
            onCommit={(v) => commit('seasonTitle', v)}
            onStopEdit={stopEdit}
            placeholder="Collection title"
            style={{
              fontFamily: headerFont,
              fontSize: 36,
              fontWeight: 300,
              color: (hasImage || isDarkBg) ? '#ffffff' : headingColor,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              lineHeight: 1.15,
              textShadow: (hasImage || isDarkBg) ? '0 2px 8px rgba(0,0,0,0.3)' : undefined,
              textAlign: 'center',
            }}
            dataStyleTarget="header" dataStyleLabel="Collection title"
          />
        )}

        {/* Decorative line */}
        <div
          style={{
            width: 50,
            height: 2,
            backgroundColor: (hasImage || isDarkBg) ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'),
            margin: '20px auto',
          }}
        />

        {/* Description */}
        {(seasonDescription || editingField === 'seasonDescription') && (
          <EditableSeasonText
            value={seasonDescription}
            field="seasonDescription"
            editing={editingField === 'seasonDescription'}
            onStartEdit={() => startEdit('seasonDescription')}
            onCommit={(v) => commit('seasonDescription', v)}
            onStopEdit={stopEdit}
            placeholder="Collection description"
            multiline
            style={{
              fontFamily: bodyFont,
              fontSize: ds.fontSize ? ds.fontSize + 1 : 12,
              color: (hasImage || isDarkBg) ? 'rgba(255,255,255,0.85)' : bodyColor,
              lineHeight: 1.7,
              maxWidth: 400,
              margin: '0 auto',
              textShadow: (hasImage || isDarkBg) ? '0 1px 3px rgba(0,0,0,0.3)' : undefined,
              textAlign: 'center',
            }}
            dataStyleTarget="body" dataStyleLabel="Collection description"
          />
        )}
      </div>
    </div>
  );
}

// Click-to-edit wrapper for Collection-page text fields. Single instance per
// field (only one Title / Subtitle / Description per Collection page) so
// there's no need for an "All …" toggle — direct inline edit with Enter to
// commit, Escape to revert.
function EditableSeasonText({
  value, field, editing,
  onStartEdit, onCommit, onStopEdit,
  placeholder, multiline = false,
  style, dataStyleTarget, dataStyleLabel,
}) {
  const [draft, setDraft] = useState(value || '');
  useEffect(() => {
    if (!editing) setDraft(value || '');
  }, [value, editing]);

  const commit = () => {
    const v = draft;
    if (v !== value) onCommit(v);
    onStopEdit();
  };
  const cancel = () => { setDraft(value || ''); onStopEdit(); };

  if (editing) {
    const inputStyle = {
      ...style,
      width: '100%',
      maxWidth: style?.maxWidth || '100%',
      background: 'rgba(255,255,255,0.10)',
      border: '1px dashed rgba(255,255,255,0.55)',
      outline: 'none',
      padding: 6,
      borderRadius: 2,
      resize: multiline ? 'vertical' : 'none',
      fontFamily: style?.fontFamily,
    };
    if (multiline) {
      return (
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.preventDefault(); cancel(); }
            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); commit(); }
          }}
          placeholder={placeholder}
          rows={3}
          style={inputStyle}
        />
      );
    }
    return (
      <input
        autoFocus
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        }}
        placeholder={placeholder}
        style={inputStyle}
      />
    );
  }

  return (
    <div
      onClick={onStartEdit}
      data-element-id={SEASON_EID[field]}
      data-role={field}
      data-style-target={dataStyleTarget}
      data-style-label={dataStyleLabel}
      style={{ ...style, cursor: 'text' }}
      title="Click to edit"
    >
      {value || <span style={{ opacity: 0.5 }}>{placeholder}</span>}
    </div>
  );
}
