import { useState, useRef, useEffect } from 'react';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useProfileStore from '../../store/useProfileStore';
import { flushPendingSaves } from '../../lib/cloudStorage';
import { useT } from '../../i18n/useI18n';
import { getBrandColor, getBrandInitial } from './brandColor';
import { brandName as resolveBrandName, brandLogo as resolveBrandLogo } from './brandDisplay';
import { seedEmptyWorkspace } from './emptyWorkspaceSeed';
import ManageBrandsModal from './ManageBrandsModal';
import Logo from '../common/Logo';
import useProfileDrawer from '../../store/useProfileDrawer';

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

// `asLabel` (Calle 2026-11-17): toppraden visar bara VAR du är — varumärkets
// logga och namn — utan meny. Klick öppnar profilmenyn, där varumärket ändras
// och där väljaren (byt, skapa, hantera) nu bor ensam. De flesta har ett
// varumärke länge än, och två väljare plus Produlog-loggan bredvid var tre
// saker som sa samma sak.
export default function BrandSwitcher({ compact = false, reopenProfile = false, asLabel = false }) {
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
  const maxTeams = useWorkspaceStore((s) => s.maxTeams);
  const canAdd = teams.length < maxTeams;

  // Upplösningen bor i brandDisplay.js — delad med MANAGE BRANDS, som sa ett
  // annat namn än den här menyn för samma varumärke (Calle 2026-09-07).
  const logoFor = (team) => resolveBrandLogo(team, { activeId, liveLogo: liveBrandLogo });
  const displayNameFor = (team) => resolveBrandName(team, { activeId, liveName: liveBrandName });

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
    // Picked from the profile drawer: open it again after the reload, on the new brand.
    if (reopenProfile) { try { sessionStorage.setItem('pl-reopen-profile', '1'); } catch { /* fine */ } }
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

  if (asLabel) {
    return (
      <button
        type="button"
        data-brand-current
        onClick={() => useProfileDrawer.getState().openProfile()}
        className="flex items-center gap-2 px-2 py-1.5 rounded-md transition-colors max-w-[200px]"
        style={{ background: 'transparent' }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-3)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        title={t('brandOpenProfile')}
        aria-label={`${displayNameFor(active)}. ${t('brandOpenProfile')}`}
      >
        <BrandAvatar teamId={active.id} name={displayNameFor(active)} logo={logoFor(active)} size={24} />
        {!compact && (
          <span className="text-sm font-semibold truncate" style={{ color: 'var(--fg)' }}>
            {displayNameFor(active)}
          </span>
        )}
      </button>
    );
  }

  return (
    <>
      <div className="relative" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 px-2 py-1.5 rounded-md transition-colors max-w-[200px]"
          style={{ background: 'transparent' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-3)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          title={displayNameFor(active)}
        >
          <BrandAvatar teamId={active.id} name={displayNameFor(active)} logo={logoFor(active)} size={24} />
          {!compact && (
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--fg)' }}>
              {displayNameFor(active)}
            </span>
          )}
          <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" style={{ color: 'var(--fg-3)' }} className={`transition-transform ${open ? 'rotate-180' : ''}`}>
            <path d="M4.427 6.427a.75.75 0 0 1 1.06-.073L8 8.572l2.513-2.218a.75.75 0 1 1 .994 1.125l-3 2.647a.75.75 0 0 1-.994 0l-3-2.647a.75.75 0 0 1-.086-1.052z" />
          </svg>
        </button>

        {open && (
          <div
            className="pl-mono"
            style={{
              position: 'absolute', left: 0, top: '100%', marginTop: 4,
              background: 'var(--bg-2)', border: '1px solid var(--rule-2)',
              boxShadow: '0 18px 48px -10px rgba(0,0,0,0.6)',
              width: 256, zIndex: 50, padding: '4px 0', color: 'var(--fg)',
            }}
          >
            <div className="pl-caps" style={{ padding: '8px 14px 6px', fontSize: 9, color: 'var(--fg-3)', letterSpacing: '0.18em' }}>
              {t('brandSwitcherTitle')}
            </div>
            {teams.map((team) => {
              const isActive = team.id === activeId;
              return (
                <button
                  key={team.id}
                  onClick={() => handlePick(team.id)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 14px', fontSize: 13, textAlign: 'left',
                    color: isActive ? 'var(--fg)' : 'var(--fg-2)',
                    fontWeight: isActive ? 500 : 400,
                    background: 'transparent', border: 0, cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-3)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <BrandAvatar teamId={team.id} name={displayNameFor(team)} logo={logoFor(team)} size={22} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayNameFor(team)}</span>
                  {isActive && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })}

            <div style={{ borderTop: '1px solid var(--rule)', margin: '4px 0' }} />

            {creating ? (
              <div style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  ref={inputRef}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreate();
                    if (e.key === 'Escape') { setCreating(false); setNewName(''); }
                  }}
                  placeholder={t('brandSwitcherNamePlaceholder')}
                  className="pl-mono"
                  style={{ flex: 1, fontSize: 12, padding: '6px 8px', color: 'var(--fg)', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', outline: 'none' }}
                  disabled={busy}
                />
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim() || busy}
                  className="pl-mono pl-caps"
                  style={{ fontSize: 9, padding: '7px 10px', background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer', opacity: (!newName.trim() || busy) ? 0.4 : 1 }}
                >
                  {t('create')}
                </button>
              </div>
            ) : (
              <button
                onClick={() => canAdd && setCreating(true)}
                disabled={!canAdd}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 14px', fontSize: 13, textAlign: 'left',
                  color: canAdd ? 'var(--fg-2)' : 'var(--fg-4)',
                  background: 'transparent', border: 0, cursor: canAdd ? 'pointer' : 'not-allowed',
                }}
                onMouseEnter={(e) => { if (canAdd) e.currentTarget.style.background = 'var(--bg-3)'; }}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                title={canAdd ? '' : t('brandSwitcherLimitReached', maxTeams)}
              >
                <span style={{ width: 22, height: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', border: '1px dashed currentColor' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </span>
                <span style={{ flex: 1 }}>{t('brandSwitcherCreate')}</span>
                {!canAdd && <span style={{ fontSize: 10, color: 'var(--fg-4)' }}>{teams.length}/{maxTeams}</span>}
              </button>
            )}

            <button
              onClick={() => { setShowManage(true); setOpen(false); }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 14px', fontSize: 13, textAlign: 'left',
                color: 'var(--fg-2)', background: 'transparent', border: 0, cursor: 'pointer',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-3)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span style={{ width: 22, height: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-3)' }}>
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
