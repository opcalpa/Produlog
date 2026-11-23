import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../i18n/useI18n';
import { COLUMN_COLORS } from './ColumnHeaderMenu';

// Grupprubriken ovanför kolumnhuvudena (kort `column-group-tab-own-name`).
// Gester som i Sheets: pilen fäller ihop/ut, dubbelklick på namnet byter namn
// på plats, högerklick öppnar en meny med Byt namn · Färg · Dölj/Visa · Lös
// upp. Förr fällde ett klick var som helst ihop gruppen, så namnet gick aldrig
// att nå (Calle 2026-11-23).
//
// 🔑 Ett enkelklick på namnet gör INGENTING. Ett första utkast lät det markera
// gruppens kolumner, men markeringen tänder en textrad ovanför tabellen som
// knuffar ner allt, så dubbelklickets andra klick landade på en knapp och
// namnrutan öppnades aldrig (mätt i Chrome). Kort `tbl-select-no-layout-shift`.
export default function ColumnGroupTab({
  group,
  slots,
  collapsed,
  onToggle,
  onRename,
  onSetColor,
  onDissolve,
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(group.name);
  const [menu, setMenu] = useState(null); // { x, y } i viewporten
  const gc = group.color;

  function startEdit() {
    setDraft(group.name);
    setEditing(true);
    setMenu(null);
  }
  function commit() {
    setEditing(false);
    if (draft.trim() !== group.name) onRename(draft);
  }

  return (
    <th
      colSpan={slots}
      data-column-group={group.name}
      data-collapsed={collapsed ? 'true' : 'false'}
      onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }); }}
      className="border-0 sticky top-0 z-20 select-none"
      style={{ padding: '0 0 2px', background: 'var(--bg-2)' }}
    >
      <div
        className="pl-mono pl-caps"
        style={{
          display: 'flex', alignItems: 'center', gap: 5, justifyContent: 'center',
          fontSize: 8.5, letterSpacing: '0.06em',
          color: gc ? `color-mix(in srgb, ${gc} 60%, var(--fg))` : 'var(--fg-3)',
          padding: '2px 6px', margin: '0 2px',
          borderTop: `1px solid ${gc || 'var(--rule-2)'}`,
          borderLeft: `1px solid ${gc || 'var(--rule-2)'}`,
          borderRight: `1px solid ${gc || 'var(--rule-2)'}`,
          borderTopLeftRadius: 3, borderTopRightRadius: 3,
          background: gc ? `color-mix(in srgb, ${gc} 18%, var(--bg-3))` : 'var(--bg-3)',
        }}
      >
        <button
          type="button"
          data-group-toggle
          onClick={onToggle}
          title={collapsed ? t('columnGroupExpand', group.name) : t('columnGroupCollapse', group.name)}
          aria-label={collapsed ? t('columnGroupExpand', group.name) : t('columnGroupCollapse', group.name)}
          style={{ fontSize: 8, padding: '0 2px', cursor: 'pointer', background: 'none', border: 0, color: 'inherit' }}
        >
          {collapsed ? '▸' : '▾'}
        </button>
        {!collapsed && (editing ? (
          <input
            autoFocus
            data-group-name-input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commit(); }
              if (e.key === 'Escape') { e.preventDefault(); setEditing(false); }
              e.stopPropagation();
            }}
            onFocus={(e) => e.target.select()}
            className="pl-mono"
            style={{ fontSize: 9, minWidth: 60, width: `${Math.max(draft.length, 6) + 2}ch`, padding: '0 4px', border: '1px solid var(--accent)', background: 'var(--bg)', color: 'var(--fg)', textTransform: 'none' }}
          />
        ) : (
          <>
            <span
              data-group-name
              onDoubleClick={startEdit}
              title={t('groupNameHint')}
              style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'default' }}
            >
              {group.name}
            </span>
            <span style={{ color: 'var(--fg-4)' }}>{group.span}</span>
          </>
        ))}
      </div>
      {menu && (
        <GroupMenu
          position={menu}
          group={group}
          collapsed={collapsed}
          onClose={() => setMenu(null)}
          onRename={startEdit}
          onToggle={() => { onToggle(); setMenu(null); }}
          onSetColor={(c) => { onSetColor(c); setMenu(null); }}
          onDissolve={() => { onDissolve(); setMenu(null); }}
        />
      )}
    </th>
  );
}

function GroupMenu({ position, group, collapsed, onClose, onRename, onToggle, onSetColor, onDissolve }) {
  const t = useT();
  const ref = useRef(null);
  const [pos, setPos] = useState(position);

  useEffect(() => {
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) onClose(); }
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Håll menyn inom skärmen (lärdom från telefonens Ordna-meny).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.min(Math.max(8, position.x), window.innerWidth - r.width - 8);
    const y = Math.min(Math.max(8, position.y), window.innerHeight - r.height - 8);
    if (x !== pos.x || y !== pos.y) setPos({ x, y });
  }, [position, pos.x, pos.y]);

  const item = 'w-full text-left px-3 py-1.5 text-[13px] hover:bg-[var(--bg-3)]';
  return createPortal(
    <div
      ref={ref}
      role="menu"
      data-group-menu
      className="fixed z-[100] py-1 shadow-lg"
      style={{ left: pos.x, top: pos.y, minWidth: 200, background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
    >
      <button type="button" role="menuitem" className={item} onClick={onRename}>{t('groupRename')}</button>
      <div className="px-3 pt-1.5 pb-2">
        <div className="text-[11px] mb-1.5" style={{ color: 'var(--fg-3)' }}>{t('columnColor')}</div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSetColor(null)}
            title={t('columnColorNone')}
            className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center text-gray-400 hover:border-gray-500"
            style={{ fontSize: 10, background: 'white' }}
          >
            ∅
          </button>
          {COLUMN_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onSetColor(c)}
              className="w-5 h-5 rounded-full border hover:scale-110 transition-transform"
              style={{ background: c, borderColor: group.color === c ? '#111' : 'rgba(0,0,0,0.15)', borderWidth: group.color === c ? 2 : 1 }}
              title={c}
            />
          ))}
        </div>
      </div>
      <button type="button" role="menuitem" className={item} onClick={onToggle}>
        {collapsed ? t('groupShow') : t('groupHide')}
      </button>
      <button type="button" role="menuitem" className={item} onClick={onDissolve}>
        {t('dissolveGroup', group.name)}
      </button>
    </div>,
    document.body,
  );
}
