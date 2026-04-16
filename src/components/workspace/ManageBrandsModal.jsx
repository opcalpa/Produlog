import { useState } from 'react';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { flushPendingSaves } from '../../lib/cloudStorage';
import { useT } from '../../i18n/useI18n';
import { getBrandColor, getBrandInitial } from './brandColor';

export default function ManageBrandsModal({ onClose }) {
  const t = useT();
  const teams = useWorkspaceStore((s) => s.teams);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const renameTeam = useWorkspaceStore((s) => s.renameTeam);
  const removeTeam = useWorkspaceStore((s) => s.removeTeam);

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
    const ok = window.confirm(t('brandSwitcherRemoveConfirm', team.name));
    if (!ok) return;
    const wasActive = team.id === activeId;
    await flushPendingSaves();
    await removeTeam(team.id);
    if (wasActive) window.location.reload();
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">{t('brandSwitcherManageTitle')}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-900 p-1">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="p-2">
          {teams.map((team) => {
            const isEditing = editingId === team.id;
            return (
              <div
                key={team.id}
                className="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50"
              >
                {team.logo ? (
                  <span
                    className="inline-flex items-center justify-center rounded-full overflow-hidden bg-white border border-gray-200 shrink-0"
                    style={{ width: 32, height: 32 }}
                    aria-hidden
                  >
                    <img
                      src={team.logo}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0"
                    style={{ width: 32, height: 32, backgroundColor: getBrandColor(team.id), fontSize: 14 }}
                    aria-hidden
                  >
                    {getBrandInitial(team.name)}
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
                    className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 text-gray-900 bg-white focus:outline-none focus:border-gray-900"
                  />
                ) : (
                  <button
                    onClick={() => { setEditingId(team.id); setDraft(team.name); }}
                    className="flex-1 text-left text-sm text-gray-900 font-medium truncate"
                    title={t('brandSwitcherRename')}
                  >
                    {team.name}
                    {team.id === activeId && (
                      <span className="ml-2 text-[10px] font-normal text-gray-400 uppercase tracking-wider">
                        {t('brandSwitcherActive')}
                      </span>
                    )}
                  </button>
                )}

                <button
                  onClick={() => { setEditingId(team.id); setDraft(team.name); }}
                  className="text-gray-400 hover:text-gray-900 p-1"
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
                  className={`p-1 ${canRemove ? 'text-gray-400 hover:text-red-500' : 'text-gray-200 cursor-not-allowed'}`}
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

        <div className="px-5 py-3 border-t border-gray-100 text-[11px] text-gray-400">
          {t('brandSwitcherManageHint')}
        </div>
      </div>
    </div>
  );
}
