import { useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { selectionCount } from '../../lib/reimportDiff';

// Granskningsrutan när samma sortiment läses in igen
// (kort `tbl-reimport-shows-the-difference`, 2026-11-16).
//
// Ingen fråga FÖRE inläsningen: hon vet inte om hon vill skriva över förrän hon
// sett vad som skiljer. Rutan visar resultatet som fyra rader med antal och
// kryss (samma mönster som "Hämta från sajten": läs först, skriv bara det
// ikryssade, Ångra efteråt). Förvalet är rätt för de flesta, så knappen räcker.
// Rader med noll visas inte.
//
// Kontrollerad: värdföntret (dialogen) äger valet och knappen.

const MAX_CELLS = 3;

function Row({ checked, onToggle, label, children, open, onOpen, danger = false, testId }) {
  return (
    <div style={{ borderTop: '1px solid var(--rule)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 2px' }}>
        <input
          type="checkbox"
          data-reimport={testId}
          checked={checked}
          onChange={onToggle}
          style={{ width: 16, height: 16, accentColor: danger ? 'var(--bad, #c0392b)' : 'var(--accent)', cursor: 'pointer' }}
        />
        <span
          onClick={onToggle}
          style={{ flex: 1, fontSize: 14, color: checked && danger ? 'var(--bad, #c0392b)' : 'var(--fg)', cursor: 'pointer' }}
        >
          {label}
        </span>
        {onOpen && (
          <button
            onClick={onOpen}
            aria-expanded={open}
            style={{ background: 'transparent', border: 0, color: 'var(--fg-3)', cursor: 'pointer', fontSize: 13, padding: '2px 6px' }}
          >
            {open ? '▴' : '▾'}
          </button>
        )}
      </div>
      {open && children}
    </div>
  );
}

export default function ReimportReview({ diff, selection, onChange }) {
  const t = useT();
  const [open, setOpen] = useState({ changed: false, missing: false });
  if (!diff) return null;
  const set = (patch) => onChange({ ...selection, ...patch });
  const toggleOpen = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  const allChangedOn = diff.changed.length > 0 && diff.changed.every((c) => selection.changedRowIds.has(c.rowId));
  const someChangedOn = diff.changed.some((c) => selection.changedRowIds.has(c.rowId));
  const toggleAllChanged = () => set({ changedRowIds: new Set(allChangedOn ? [] : diff.changed.map((c) => c.rowId)) });
  const toggleOneChanged = (id) => {
    const next = new Set(selection.changedRowIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    set({ changedRowIds: next });
  };

  const listStyle = { padding: '0 0 10px 26px', display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' };

  return (
    <div data-reimport-review>
      {diff.newRows.length > 0 && (
        <Row
          testId="new"
          checked={selection.newRows}
          onToggle={() => set({ newRows: !selection.newRows })}
          label={t('reimportNew', diff.newRows.length)}
        />
      )}

      {diff.changed.length > 0 && (
        <Row
          testId="changed"
          checked={allChangedOn || someChangedOn}
          onToggle={toggleAllChanged}
          label={t('reimportChanged', diff.changed.length)}
          open={open.changed}
          onOpen={() => toggleOpen('changed')}
        >
          <div style={listStyle}>
            {diff.changed.map((c) => (
              <label key={c.rowId} style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={selection.changedRowIds.has(c.rowId)}
                  onChange={() => toggleOneChanged(c.rowId)}
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span style={{ color: 'var(--fg)', fontWeight: 500 }}>{c.label}</span>
                <span style={{ color: 'var(--fg-3)' }}>
                  {c.cells.slice(0, MAX_CELLS).map((x) => `${x.col} ${x.from || '–'} → ${x.to}`).join(' · ')}
                  {c.cells.length > MAX_CELLS ? ` · ${t('reimportMore', c.cells.length - MAX_CELLS)}` : ''}
                </span>
              </label>
            ))}
          </div>
        </Row>
      )}

      {diff.newColumns.length > 0 && (
        <Row
          testId="columns"
          checked={selection.newColumns}
          onToggle={() => set({ newColumns: !selection.newColumns })}
          label={t('reimportNewCols', diff.newColumns.map((c) => c.name).join(', '))}
        />
      )}

      {diff.missing.length > 0 && (
        <Row
          testId="remove"
          danger
          checked={selection.removeMissing}
          onToggle={() => set({ removeMissing: !selection.removeMissing })}
          label={t('reimportRemove', diff.missing.length)}
          open={open.missing}
          onOpen={() => toggleOpen('missing')}
        >
          <div style={listStyle}>
            {diff.missing.map((m) => (
              <span key={m.rowId} style={{ fontSize: 13, color: 'var(--fg-2)' }}>{m.label}</span>
            ))}
          </div>
        </Row>
      )}

      <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 10, fontSize: 12, color: 'var(--fg-3)', lineHeight: 1.5 }}>
        {t('reimportUnchanged', diff.unchanged, diff.key?.name || '')}
      </div>
    </div>
  );
}

/** Knappens text: summan av det som är valt. */
export function reimportButtonLabel(t, diff, selection) {
  const n = selectionCount(diff, selection);
  if (!n) return t('reimportNothing');
  return n === 1 ? t('reimportApplyOne') : t('reimportApply', n);
}
