import { useState, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS } from '../../utils/imageAnalyzer';
import CustomRoleDialog from './CustomRoleDialog';
import { useT } from '../../i18n/useI18n';
import { askConfirm } from '../../lib/ask';

function formatImagesCount(t, count) {
  return count === 1 ? t('imagesCountOne', count) : t('imagesCountOther', count);
}

export default function RoleManagerModal({ onClose }) {
  const t = useT();
  const customRoles = useImageStore((s) => s.customRoles);
  const removeCustomRole = useImageStore((s) => s.removeCustomRole);
  const countRoleUsage = useImageStore((s) => s.countRoleUsage);
  const [editing, setEditing] = useState(null);  // existing role object
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleDelete(role) {
    const count = countRoleUsage(role.id);
    const msg = count > 0
      ? t('confirmRemoveRoleUsed', role.label, formatImagesCount(t, count))
      : t('confirmRemoveRole', role.label);
    if (await askConfirm({ title: msg, confirmLabel: t('askDelete'), danger: true })) removeCustomRole(role.id);
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('roleManager')}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{t('roleManagerIntro')}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Built-in */}
          {IMAGE_ROLE_GROUPS.filter((g) => g.key !== 'other').map((group) => (
            <div key={group.key}>
              <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold mb-2">{t(group.labelKey)}</div>
              <div className="space-y-1">
                {group.roles.map((roleKey) => {
                  const role = IMAGE_ROLES[roleKey];
                  if (!role) return null;
                  const count = countRoleUsage(roleKey);
                  return (
                    <div key={roleKey} className="flex items-center gap-3 py-1.5 px-2 rounded-lg hover:bg-gray-50">
                      <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${role.color} flex-shrink-0`}>{t(role.labelKey)}</span>
                      <p className="text-xs text-gray-500 flex-1 truncate">{t(role.descKey)}</p>
                      <span className="text-2xs text-gray-400 flex-shrink-0">{formatImagesCount(t, count)}</span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-300 flex-shrink-0" title={t('builtInLocked')}>
                        <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Custom */}
          <div>
            <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold mb-2 flex items-center justify-between">
              <span>{t('myRoles')}</span>
              <button
                onClick={() => setCreating(true)}
                className="text-xs font-medium text-gray-900 hover:underline normal-case tracking-normal"
              >
                + {t('newRole')}
              </button>
            </div>
            {customRoles.length === 0 ? (
              <p className="text-xs text-gray-400 italic px-2 py-2">{t('noCustomRolesYet')}</p>
            ) : (
              <div className="space-y-1">
                {customRoles.map((role) => {
                  const count = countRoleUsage(role.id);
                  return (
                    <div key={role.id} className="flex items-center gap-3 py-1.5 px-2 rounded-lg hover:bg-gray-50 group">
                      <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${role.color} flex-shrink-0`}>{role.label}</span>
                      <p className="text-xs text-gray-500 flex-1 truncate">{role.description || <span className="italic">{t('noDescription')}</span>}</p>
                      <span className="text-2xs text-gray-400 flex-shrink-0">{formatImagesCount(t, count)}</span>
                      <button
                        onClick={() => setEditing(role)}
                        className="text-gray-400 hover:text-gray-700 opacity-0 group-hover:opacity-100 transition-opacity"
                        title={t('edit')}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(role)}
                        className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        title={t('delete')}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create / edit overlay */}
      {(creating || editing) && (
        <div
          className="fixed inset-0 bg-black/30 z-[60] flex items-center justify-center"
          onClick={() => { setCreating(false); setEditing(null); }}
        >
          <CustomRoleDialog
            editing={editing}
            onDone={() => { setCreating(false); setEditing(null); }}
            onClose={() => { setCreating(false); setEditing(null); }}
          />
        </div>
      )}
    </div>
  );
}
