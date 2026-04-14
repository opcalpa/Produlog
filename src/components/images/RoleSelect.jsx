import { useState } from 'react';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS, GROUP_ROLES, resolveRole } from '../../utils/imageAnalyzer';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';
import CustomRoleDialog from './CustomRoleDialog';

/**
 * Grouped role select dropdown with group-level options + custom roles.
 */
export default function RoleSelect({ value, onChange, includeEmpty = true, emptyLabel, className = '' }) {
  const t = useT();
  const customRoles = useImageStore((s) => s.customRoles);
  const [showCreate, setShowCreate] = useState(false);

  function handleChange(e) {
    const v = e.target.value;
    if (v === '__new__') {
      setShowCreate(true);
      return;
    }
    onChange(v);
  }

  return (
    <div className="relative">
      <select
        value={value || ''}
        onChange={handleChange}
        className={className || 'w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm'}
      >
        {includeEmpty && <option value="">{emptyLabel || t('noRole')}</option>}
        {IMAGE_ROLE_GROUPS.map((group) => (
          <optgroup key={group.key} label={t(group.labelKey)}>
            {GROUP_ROLES[group.key] && (
              <option value={group.key}>{t(GROUP_ROLES[group.key].labelKey)} {t('allInGroup')}</option>
            )}
            {group.roles.map((roleKey) => {
              const role = IMAGE_ROLES[roleKey];
              return role ? (
                <option key={roleKey} value={roleKey}>&nbsp;&nbsp;{t(role.labelKey)}</option>
              ) : null;
            })}
          </optgroup>
        ))}
        {customRoles.length > 0 && (
          <optgroup label={t('myRoles')}>
            {customRoles.map((r) => (
              <option key={r.id} value={r.id}>&nbsp;&nbsp;{r.label}</option>
            ))}
          </optgroup>
        )}
        <option value="__new__">+ {t('newRoleDots')}</option>
      </select>
      {showCreate && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowCreate(false)} />
          <div className="absolute left-0 top-full mt-1 z-50">
            <CustomRoleDialog
              onDone={(id) => {
                setShowCreate(false);
                if (id) onChange(id);
              }}
              onClose={() => setShowCreate(false)}
            />
          </div>
        </>
      )}
    </div>
  );
}

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-700 flex-shrink-0">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Grouped role list for context menus with expandable sub-levels + custom roles.
 */
export function RoleMenuList({ value, onSelect }) {
  const [expandedGroup, setExpandedGroup] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const customRoles = useImageStore((s) => s.customRoles);
  const t = useT();

  const currentGroup = value
    ? IMAGE_ROLE_GROUPS.find((g) => g.roles.includes(value) || g.key === value)?.key
    : null;

  if (showCreate) {
    return (
      <div className="p-1">
        <CustomRoleDialog
          onDone={(id) => {
            setShowCreate(false);
            if (id) onSelect(id);
          }}
          onClose={() => setShowCreate(false)}
        />
      </div>
    );
  }

  // Expanded group view — built-in group specific roles
  if (expandedGroup && expandedGroup !== 'custom') {
    const group = IMAGE_ROLE_GROUPS.find((g) => g.key === expandedGroup);
    if (!group) return null;
    return (
      <>
        <button
          onClick={() => setExpandedGroup(null)}
          className="w-full text-left px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-1.5"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
          {t('back')}
        </button>
        <div className="border-t border-gray-100 my-0.5" />
        <div className="px-3 py-1 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t(group.labelKey)}</div>
        {group.roles.map((roleKey) => {
          const role = IMAGE_ROLES[roleKey];
          if (!role) return null;
          return (
            <button
              key={roleKey}
              onClick={() => onSelect(roleKey)}
              className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between"
            >
              <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${role.color}`}>{t(role.labelKey)}</span>
              {value === roleKey && <CheckIcon />}
            </button>
          );
        })}
      </>
    );
  }

  // Expanded custom group
  if (expandedGroup === 'custom') {
    return (
      <>
        <button
          onClick={() => setExpandedGroup(null)}
          className="w-full text-left px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-1.5"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
          {t('back')}
        </button>
        <div className="border-t border-gray-100 my-0.5" />
        <div className="px-3 py-1 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('myRoles')}</div>
        {customRoles.length === 0 && (
          <div className="px-3 py-1.5 text-xs text-gray-400 italic">{t('noCustomRolesYet')}</div>
        )}
        {customRoles.map((r) => (
          <button
            key={r.id}
            onClick={() => onSelect(r.id)}
            className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between"
          >
            <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${r.color}`}>{r.label}</span>
            {value === r.id && <CheckIcon />}
          </button>
        ))}
        <div className="border-t border-gray-100 my-0.5" />
        <button
          onClick={() => setShowCreate(true)}
          className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-1.5"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          {t('newRoleDots')}
        </button>
      </>
    );
  }

  // Main level
  const currentCustom = value && customRoles.find((r) => r.id === value);

  return (
    <>
      {IMAGE_ROLE_GROUPS.filter((g) => g.key !== 'other').map((group) => {
        const isGroupSelected = value === group.key;
        const hasSpecificRole = currentGroup === group.key && value !== group.key;
        const specificRole = hasSpecificRole ? resolveRole(value, customRoles, t) : null;

        return (
          <div key={group.key} className="flex items-center hover:bg-gray-50">
            <button
              onClick={() => onSelect(group.key)}
              className="flex-1 text-left px-3 py-2 flex items-center gap-2 text-gray-700"
            >
              <span className="text-xs font-medium">{t(group.labelKey)}</span>
              {isGroupSelected && <CheckIcon />}
              {hasSpecificRole && specificRole && (
                <span className={`text-2xs px-1 py-px rounded font-medium ${specificRole.color}`}>
                  {specificRole.label}
                </span>
              )}
            </button>
            <button
              onClick={() => setExpandedGroup(group.key)}
              className="px-2 py-2 text-gray-400 hover:text-gray-600"
              title={t('showSpecificRoles')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
            </button>
          </div>
        );
      })}

      {/* Custom roles group */}
      <div className="flex items-center hover:bg-gray-50">
        <button
          onClick={() => setExpandedGroup('custom')}
          className="flex-1 text-left px-3 py-2 flex items-center gap-2 text-gray-700"
        >
          <span className="text-xs font-medium">{t('myRoles')}</span>
          {currentCustom && (
            <span className={`text-2xs px-1 py-px rounded font-medium ${currentCustom.color}`}>
              {currentCustom.label}
            </span>
          )}
        </button>
        <button
          onClick={() => setExpandedGroup('custom')}
          className="px-2 py-2 text-gray-400 hover:text-gray-600"
          title={t('showMyRoles')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
        </button>
      </div>

      <div className="border-t border-gray-100 my-0.5" />
      <button
        onClick={() => setShowCreate(true)}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5 text-gray-600 text-xs"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        {t('newRoleDots')}
      </button>
      <button
        onClick={() => onSelect('other')}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between text-gray-500 text-xs"
      >
        {t(IMAGE_ROLES.other.labelKey)}
        {value === 'other' && <CheckIcon />}
      </button>
    </>
  );
}
