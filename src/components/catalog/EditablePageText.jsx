import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { takeUndoSnapshot } from '../../lib/undoBus';

// Click-to-edit text for auto-rendered special pages (Front cover, Back cover).
// Generalised from SeasonContent's EditableSeasonText: single instance per
// field, Enter to commit (Cmd/Ctrl+Enter for multiline), Escape to revert.
// `onCommit(value)` is wired by the caller to setPageColors so the text
// persists on the page object.
export default function EditablePageText({
  value, editing,
  onStartEdit, onCommit, onStopEdit,
  placeholder, multiline = false,
  style, eid, role, dataStyleTarget, dataStyleLabel,
  bareMode = false,
  // When provided (structured covers in edit mode), the text becomes a movable
  // object: single click selects, double click edits, drag repositions. When
  // omitted (TOC / Brand intro), single click edits — the original behaviour.
  onSelect, onPointerDown,
}) {
  const [draft, setDraft] = useState(value || '');
  useEffect(() => {
    if (!editing) setDraft(value || '');
  }, [value, editing]);

  const commit = () => {
    // Ett ångra-steg per redigering (kort undo-covers-text-and-brand): texten som
    // skrivs direkt på omslag, baksida, Brand story och kollektionssida låg utanför.
    if (draft !== value) { takeUndoSnapshot(); onCommit(draft); }
    onStopEdit();
  };
  const cancel = () => { setDraft(value || ''); onStopEdit(); };

  // Rubriker redigeras i en ruta som bryter rad som rubriken gör på sidan, med hela
  // texten markerad när den öppnas (kort cat-edit-heading-shows-whole-text: ett
  // enradigt fält visade "AYS, SLOW CLOTH." och ny text hamnade efter den gamla).
  const lineRef = useRef(null);
  useLayoutEffect(() => {
    const el = lineRef.current;
    if (!editing || multiline || !el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [editing, multiline, draft]);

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
    };
    const common = {
      autoFocus: true,
      value: draft,
      onChange: (e) => setDraft(e.target.value),
      onBlur: commit,
      placeholder,
      style: inputStyle,
    };
    return multiline ? (
      <textarea
        {...common}
        rows={3}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); cancel(); }
          else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); commit(); }
        }}
      />
    ) : (
      <textarea
        {...common}
        ref={lineRef}
        rows={1}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
        style={{ ...inputStyle, resize: 'none', overflow: 'hidden', display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        }}
      />
    );
  }

  // Customer-facing surfaces (export/present/share) get no placeholder, no
  // edit affordance — render only real content.
  if (bareMode) {
    if (!value) return null;
    return (
      <div data-element-id={eid} data-role={role} data-style-target={dataStyleTarget} data-style-label={dataStyleLabel} style={style}>
        {value}
      </div>
    );
  }

  const movable = Boolean(onSelect);
  return (
    <div
      onPointerDown={onPointerDown}
      onClick={movable ? onSelect : onStartEdit}
      onDoubleClick={movable ? onStartEdit : undefined}
      data-element-id={eid}
      data-role={role}
      data-style-target={dataStyleTarget}
      data-style-label={dataStyleLabel}
      style={{ ...style, cursor: movable ? 'move' : 'text' }}
      title={movable ? 'Click to select · double-click to edit · drag to move' : 'Click to edit'}
    >
      {value || <span style={{ opacity: 0.5 }}>{placeholder}</span>}
    </div>
  );
}
