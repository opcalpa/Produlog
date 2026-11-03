import { useState } from 'react';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useProfileStore from '../../store/useProfileStore';
import { flushPendingSaves } from '../../lib/cloudStorage';
import { useT } from '../../i18n/useI18n';
import { getBrandColor, getBrandInitial } from './brandColor';
import { brandName as resolveBrandName, brandLogo as resolveBrandLogo } from './brandDisplay';
import { askConfirm } from '../../lib/ask';

export default function ManageBrandsModal({ onClose }) {
  const t = useT();
  const teams = useWorkspaceStore((s) => s.teams);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const renameTeam = useWorkspaceStore((s) => s.renameTeam);
  const removeTeam = useWorkspaceStore((s) => s.removeTeam);
  // Samma live-värden som varumärkesmenyn läser. Utan dem sa den här listan
  // "Test" med en annan logga medan menyn ovanför sa "GOATLANE" — samma
  // varumärke, två svar (Calle 2026-09-07). Upplösningen bor i brandDisplay.js.
  const liveBrandName = useProfileStore((s) => s.brandName);
  const liveBrandLogo = useProfileStore((s) => s.brandLogo);
  const nameOf = (team) => resolveBrandName(team, { activeId, liveName: liveBrandName });
  const logoOf = (team) => resolveBrandLogo(team, { activeId, liveLogo: liveBrandLogo });

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const canRemove = teams.length > 1;

  async function commitRename(id) {
    const name = draft.trim();
    if (name) await renameTeam(id, name);
    setEditingId(null);
    setDraft('');
  }

  async function handleRemove(team) {
    if (!canRemove) return;
    const ok = await askConfirm({ title: t('brandSwitcherRemoveConfirm', nameOf(team)), confirmLabel: t('askDeleteForever'), danger: true });
    if (!ok) return;
    const wasActive = team.id === activeId;
    await flushPendingSaves();
    await removeTeam(team.id);
    if (wasActive) window.location.reload();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-md"
        style={{
          background: 'var(--bg-2)',
          border: '1px solid var(--rule-2)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
      >
        <div
          className="flex items-center justify-between"
          style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)' }}
        >
          <h2
            className="pl-mono pl-caps"
            style={{ fontSize: 11, letterSpacing: '0.22em', color: 'var(--fg)', margin: 0 }}
          >
            {t('brandSwitcherManageTitle')}
          </h2>
          <button
            onClick={onClose}
            className="pl-iconbtn"
            style={{ color: 'var(--fg-3)', padding: 4 }}
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div style={{ padding: 8 }}>
          {teams.map((team) => {
            const isEditing = editingId === team.id;
            const isActive = team.id === activeId;
            return (
              <div
                key={team.id}
                className="flex items-center gap-3"
                style={{
                  padding: '8px 10px',
                  background: isActive ? 'var(--accent-tint)' : 'transparent',
                  borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                }}
                onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = 'var(--bg-3)'; }}
                onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
              >
                {logoOf(team) ? (
                  <span
                    className="inline-flex items-center justify-center rounded-full overflow-hidden shrink-0"
                    style={{ width: 32, height: 32, background: 'var(--bg-3)', border: '1px solid var(--rule-2)' }}
                    aria-hidden
                  >
                    <img
                      src={logoOf(team)}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center justify-center rounded-full font-semibold shrink-0"
                    style={{ width: 32, height: 32, backgroundColor: getBrandColor(team.id), fontSize: 14, color: '#fff' }}
                    aria-hidden
                  >
                    {getBrandInitial(nameOf(team))}
                  </span>
                )}

                {isEditing ? (
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={() => commitRename(team.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(team.id);
                      if (e.key === 'Escape') { setEditingId(null); setDraft(''); }
                    }}
                    className="flex-1"
                    style={{
                      fontSize: 14,
                      padding: '4px 8px',
                      background: 'var(--bg)',
                      color: 'var(--fg)',
                      border: '1px solid var(--rule-2)',
                      outline: 'none',
                    }}
                  />
                ) : (
                  <button
                    onClick={() => { setEditingId(team.id); setDraft(nameOf(team)); }}
                    className="flex-1 text-left truncate"
                    style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}
                    title={t('brandSwitcherRename')}
                  >
                    {nameOf(team)}
                    {isActive && (
                      <span
                        className="pl-mono pl-caps"
                        style={{ marginLeft: 10, fontSize: 9, color: 'var(--accent)', letterSpacing: '0.22em' }}
                      >
                        {t('brandSwitcherActive')}
                      </span>
                    )}
                  </button>
                )}

                <button
                  onClick={() => { setEditingId(team.id); setDraft(nameOf(team)); }}
                  style={{ color: 'var(--fg-3)', padding: 4, background: 'transparent', border: 'none', cursor: 'pointer' }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--fg)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--fg-3)'; }}
                  title={t('brandSwitcherRename')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>

                <button
                  onClick={() => handleRemove(team)}
                  disabled={!canRemove}
                  style={{
                    color: canRemove ? 'var(--fg-3)' : 'var(--fg-4)',
                    padding: 4,
                    background: 'transparent',
                    border: 'none',
                    cursor: canRemove ? 'pointer' : 'not-allowed',
                  }}
                  onMouseEnter={(e) => { if (canRemove) e.currentTarget.style.color = '#e26a4a'; }}
                  onMouseLeave={(e) => { if (canRemove) e.currentTarget.style.color = 'var(--fg-3)'; }}
                  title={canRemove ? t('delete') : t('brandSwitcherCannotRemoveLast')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>

        <div
          style={{
            padding: '12px 18px',
            borderTop: '1px solid var(--rule)',
            fontSize: 11,
            color: 'var(--fg-3)',
            lineHeight: 1.5,
          }}
        >
          {t('brandSwitcherManageHint')}
        </div>
      </div>
    </div>
  );
}
