import { useState, useRef, useEffect } from 'react';
import useWorkspaceStore, { MAX_TEAMS } from '../../store/useWorkspaceStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useProfileStore from '../../store/useProfileStore';
import { flushPendingSaves } from '../../lib/cloudStorage';
import { useT } from '../../i18n/useI18n';
import { getBrandColor, getBrandInitial } from './brandColor';
import { seedEmptyWorkspace } from './emptyWorkspaceSeed';
import ManageBrandsModal from './ManageBrandsModal';
import Logo from '../common/Logo';

function BrandAvatar({ teamId, name, logo, size = 24 }) {
  const color = getBrandColor(teamId);
  const initial = getBrandInitial(name);

  if (logo) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full overflow-hidden bg-white border border-gray-200 shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      >
        <img
          src={logo}
          alt=""
          className="w-full h-full object-cover"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        fontSize: Math.max(10, Math.floor(size * 0.45)),
      }}
      aria-hidden
    >
      {initial}
    </span>
  );
}

export default function BrandSwitcher({ compact = false }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const inputRef = useRef(null);

  const teams = useWorkspaceStore((s) => s.teams);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const setActive = useWorkspaceStore((s) => s.setActive);
  const createTeam = useWorkspaceStore((s) => s.createTeam);
  const currentThemeId = useUiPrefsStore((s) => s.appThemeId);
  // Live brandLogo for the active team — updates the switcher instantly
  // when the user changes their logo in the profile page.
  const liveBrandLogo = useProfileStore((s) => s.brandLogo);
  const liveBrandName = useProfileStore((s) => s.brandName);

  const active = teams.find((x) => x.id === activeId);
  const canAdd = teams.length < MAX_TEAMS;

  function logoFor(team) {
    if (team?.id === activeId) return liveBrandLogo || team.logo || null;
    return team?.logo || null;
  }
  function displayNameFor(team) {
    if (team?.id === activeId) return liveBrandName || team.displayName || team.name;
    return team?.displayName || team?.name || '';
  }

  useEffect(() => {
    if (!open) return;
    function close(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setCreating(false);
        setNewName('');
      }
    }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (creating && inputRef.current) inputRef.current.focus();
  }, [creating]);

  async function handlePick(id) {
    if (id === activeId) {
      setOpen(false);
      return;
    }
    // Flush any debounced profile/table/etc writes from the current brand
    // before reloading — otherwise the pending edits get dropped and the
    // new brand loads stale data from cloud.
    await flushPendingSaves();
    setActive(id);
    window.location.reload();
  }

  async function handleCreate() {
    const name = newName.trim();
    if (!name || busy) return;
    setBusy(true);
    // Persist any pending writes on the current brand first.
    await flushPendingSaves();
    const newId = await createTeam(name, { seedTheme: currentThemeId || undefined });
    setBusy(false);
    if (newId) {
      seedEmptyWorkspace(newId);
      setActive(newId);
      window.location.reload();
    }
  }

  if (!active) {
    return <Logo height={22} style={{ color: 'var(--fg, #111)' }} />;
  }

  return (
    <>
      <div className="relative" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-gray-100 transition-colors max-w-[200px]"
          title={displayNameFor(active)}
        >
          <BrandAvatar teamId={active.id} name={displayNameFor(active)} logo={logoFor(active)} size={24} />
          {!compact && (
            <span className="text-sm font-semibold text-gray-900 truncate">
              {displayNameFor(active)}
            </span>
          )}
          <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}>
            <path d="M4.427 6.427a.75.75 0 0 1 1.06-.073L8 8.572l2.513-2.218a.75.75 0 1 1 .994 1.125l-3 2.647a.75.75 0 0 1-.994 0l-3-2.647a.75.75 0 0 1-.086-1.052z" />
          </svg>
        </button>

        {open && (
          <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl w-64 z-50 py-1">
            <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
              {t('brandSwitcherTitle')}
            </div>
            {teams.map((team) => (
              <button
                key={team.id}
                onClick={() => handlePick(team.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-gray-50 text-left ${
                  team.id === activeId ? 'font-medium text-gray-900' : 'text-gray-700'
                }`}
              >
                <BrandAvatar teamId={team.id} name={displayNameFor(team)} logo={logoFor(team)} size={22} />
                <span className="truncate flex-1">{displayNameFor(team)}</span>
                {team.id === activeId && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-900">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            ))}

            <div className="border-t border-gray-100 my-1" />

            {creating ? (
              <div className="px-3 py-2 flex items-center gap-2">
                <input
                  ref={inputRef}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreate();
                    if (e.key === 'Escape') { setCreating(false); setNewName(''); }
                  }}
                  placeholder={t('brandSwitcherNamePlaceholder')}
                  className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 text-gray-900 bg-white placeholder-gray-400 focus:outline-none focus:border-gray-900"
                  disabled={busy}
                />
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim() || busy}
                  className="text-xs font-medium px-2 py-1 rounded bg-gray-900 text-white disabled:bg-gray-300"
                >
                  {t('create')}
                </button>
              </div>
            ) : (
              <button
                onClick={() => canAdd && setCreating(true)}
                disabled={!canAdd}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left ${
                  canAdd ? 'text-gray-700 hover:bg-gray-50' : 'text-gray-300 cursor-not-allowed'
                }`}
                title={canAdd ? '' : t('brandSwitcherLimitReached', MAX_TEAMS)}
              >
                <span className="w-[22px] h-[22px] inline-flex items-center justify-center rounded-full border border-dashed border-current">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </span>
                <span className="flex-1">{t('brandSwitcherCreate')}</span>
                {!canAdd && <span className="text-[10px]">{teams.length}/{MAX_TEAMS}</span>}
              </button>
            )}

            <button
              onClick={() => { setShowManage(true); setOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left"
            >
              <span className="w-[22px] h-[22px] inline-flex items-center justify-center text-gray-500">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </span>
              {t('brandSwitcherManage')}
            </button>
          </div>
        )}
      </div>

      {showManage && <ManageBrandsModal onClose={() => setShowManage(false)} />}
    </>
  );
}
