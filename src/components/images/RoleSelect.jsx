import { useState } from 'react';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS, GROUP_ROLES, getRoleInfo } from '../../utils/imageAnalyzer';
import { useT } from '../../i18n/useI18n';

/**
 * Grouped role select dropdown with group-level options.
 * Used in forms, modals, filter bars, etc.
 */
export default function RoleSelect({ value, onChange, includeEmpty = true, emptyLabel, className = '' }) {
  const t = useT();
  return (
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      className={className || 'w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm'}
    >
      {includeEmpty && <option value="">{emptyLabel || t('noRole')}</option>}
      {IMAGE_ROLE_GROUPS.map((group) => (
        <optgroup key={group.key} label={group.label}>
          {/* Group-level option (e.g., "Produktbild" without specifying main/detail/etc.) */}
          {GROUP_ROLES[group.key] && (
            <option value={group.key}>{GROUP_ROLES[group.key].label} (alla)</option>
          )}
          {group.roles.map((roleKey) => {
            const role = IMAGE_ROLES[roleKey];
            return role ? (
              <option key={roleKey} value={roleKey}>&nbsp;&nbsp;{role.label}</option>
            ) : null;
          })}
        </optgroup>
      ))}
    </select>
  );
}

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-indigo-500 flex-shrink-0">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Grouped role list for context menus with expandable sub-levels.
 * Level 1: Group names (Produktbilder, Miljö & Marknadsföring, Varumärke & Design)
 *   - Click group name → quick-assign group-level role
 *   - Click arrow → expand to see specific roles
 * Level 2: Specific roles within the group
 */
export function RoleMenuList({ value, onSelect }) {
  const [expandedGroup, setExpandedGroup] = useState(null);
  const t = useT();

  // Find which group the current value belongs to
  const currentGroup = value
    ? IMAGE_ROLE_GROUPS.find((g) => g.roles.includes(value) || g.key === value)?.key
    : null;

  // Expanded group view — shows specific roles
  if (expandedGroup) {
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
        <div className="px-3 py-1 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{group.label}</div>
        {group.roles.map((roleKey) => {
          const role = IMAGE_ROLES[roleKey];
          if (!role) return null;
          return (
            <button
              key={roleKey}
              onClick={() => onSelect(roleKey)}
              className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between"
            >
              <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${role.color}`}>{role.label}</span>
              {value === roleKey && <CheckIcon />}
            </button>
          );
        })}
      </>
    );
  }

  // Main level — group names with quick-assign + expand
  return (
    <>
      {IMAGE_ROLE_GROUPS.filter((g) => g.key !== 'other').map((group) => {
        const groupRole = GROUP_ROLES[group.key];
        const isGroupSelected = value === group.key;
        const hasSpecificRole = currentGroup === group.key && value !== group.key;
        const specificRole = hasSpecificRole ? getRoleInfo(value) : null;

        return (
          <div key={group.key} className="flex items-center hover:bg-gray-50">
            {/* Click group name → assign group-level role */}
            <button
              onClick={() => onSelect(group.key)}
              className="flex-1 text-left px-3 py-2 flex items-center gap-2 text-gray-700"
            >
              <span className="text-xs font-medium">{group.label}</span>
              {isGroupSelected && <CheckIcon />}
              {hasSpecificRole && specificRole && (
                <span className={`text-2xs px-1 py-px rounded font-medium ${specificRole.color}`}>
                  {specificRole.label}
                </span>
              )}
            </button>
            {/* Arrow → expand to see specific roles */}
            <button
              onClick={() => setExpandedGroup(group.key)}
              className="px-2 py-2 text-gray-400 hover:text-gray-600"
              title="Visa specifika roller"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
            </button>
          </div>
        );
      })}
      <div className="border-t border-gray-100 my-0.5" />
      <button
        onClick={() => onSelect('other')}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between text-gray-500 text-xs"
      >
        {IMAGE_ROLES.other.label}
        {value === 'other' && <CheckIcon />}
      </button>
    </>
  );
}
