import { useState, useRef, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { CUSTOM_ROLE_COLORS } from '../../utils/imageAnalyzer';
import { useT } from '../../i18n/useI18n';

/**
 * Inline popover for creating or editing a custom role.
 * onDone(roleId) is called with the new/updated role id (or null if cancelled).
 */
export default function CustomRoleDialog({ editing, onDone, onClose }) {
  const t = useT();
  const addCustomRole = useImageStore((s) => s.addCustomRole);
  const updateCustomRole = useImageStore((s) => s.updateCustomRole);
  const [label, setLabel] = useState(editing?.label || '');
  const [colorClass, setColorClass] = useState(editing?.color || CUSTOM_ROLE_COLORS[0].class);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleSave() {
    const trimmed = label.trim();
    if (!trimmed) return;
    if (editing) {
      updateCustomRole(editing.id, { label: trimmed, color: colorClass });
      onDone?.(editing.id);
    } else {
      const id = addCustomRole({ label: trimmed, color: colorClass });
      onDone?.(id);
    }
  }

  return (
    <div
      className="bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 p-3 w-52"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold mb-2">
        {editing ? t('editRole') : t('newRole')}
      </div>
      <input
        ref={inputRef}
        type="text"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSave()}
        placeholder={t('roleNamePlaceholder')}
        className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-gray-300 focus:ring-1 focus:ring-gray-200 mb-2"
      />
      <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold mb-1.5">{t('colorLabel')}</div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {CUSTOM_ROLE_COLORS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setColorClass(c.class)}
            className={`text-2xs px-2 py-0.5 rounded-md font-medium ${c.class} ${colorClass === c.class ? 'ring-2 ring-gray-700 ring-offset-1' : ''}`}
          >
            {label.trim() || c.label}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5">
        <button
          onClick={handleSave}
          disabled={!label.trim()}
          className="flex-1 bg-gray-900 text-white text-xs py-1.5 rounded-lg hover:bg-gray-800 font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          {editing ? t('save') : t('create')}
        </button>
        <button
          onClick={onClose}
          className="flex-1 border border-gray-200 text-xs py-1.5 rounded-lg hover:bg-gray-50"
        >
          {t('cancel')}
        </button>
      </div>
    </div>
  );
}
