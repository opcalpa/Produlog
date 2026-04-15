// Workspace / brand registry, backed by the Supabase `teams` table.
//
// A workspace IS a team. Ownership and membership live server-side; this
// store is a thin read-through cache plus an `activeId` cursor persisted
// to localStorage so a user resumes in the brand they last worked in.
//
// The active team id is also the key prefix used by wsKey() for
// localStorage caching — see src/lib/workspaceKey.js. Switching teams at
// runtime therefore requires a full page reload so stores re-hydrate
// from the correct prefix (the switcher UI in etapp 2 will do this).

import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { ACTIVE_TEAM_KEY } from '../lib/workspaceKey';

function readActiveIdFromStorage() {
  try {
    return localStorage.getItem(ACTIVE_TEAM_KEY) || null;
  } catch {
    return null;
  }
}

function writeActiveIdToStorage(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_TEAM_KEY, id);
    else localStorage.removeItem(ACTIVE_TEAM_KEY);
  } catch {
    // ignore
  }
}

const useWorkspaceStore = create((set, get) => ({
  teams: [],
  activeId: readActiveIdFromStorage(),
  loaded: false,

  // Fetch the user's teams from Supabase. Returns the resolved active team id.
  async loadTeams() {
    const { data, error } = await supabase
      .from('teams')
      .select('id, name, owner_id, created_at')
      .order('created_at', { ascending: true });

    if (error) {
      set({ loaded: true });
      return null;
    }

    const teams = data || [];
    let { activeId } = get();

    // Validate the cached active id still exists server-side.
    if (activeId && !teams.some((t) => t.id === activeId)) {
      activeId = null;
    }
    if (!activeId && teams.length > 0) {
      activeId = teams[0].id;
    }

    writeActiveIdToStorage(activeId);
    set({ teams, activeId, loaded: true });
    return activeId;
  },

  // Create a new team owned by the current user. The DB trigger adds
  // the owner as an admin team_member automatically.
  async createTeam(name) {
    const { data: userRes } = await supabase.auth.getUser();
    const user = userRes?.user;
    if (!user) return null;

    const { data, error } = await supabase
      .from('teams')
      .insert({ name: (name || '').trim() || 'Ny brand', owner_id: user.id })
      .select('id, name, owner_id, created_at')
      .single();

    if (error || !data) {
      console.warn('[workspace] createTeam failed:', error?.message);
      return null;
    }

    set({ teams: [...get().teams, data] });
    return data.id;
  },

  async renameTeam(id, name) {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    const { error } = await supabase
      .from('teams')
      .update({ name: trimmed })
      .eq('id', id);
    if (error) return;
    set({
      teams: get().teams.map((t) => (t.id === id ? { ...t, name: trimmed } : t)),
    });
  },

  async removeTeam(id) {
    const { teams, activeId } = get();
    if (teams.length <= 1) return; // never remove the last workspace
    const { error } = await supabase.from('teams').delete().eq('id', id);
    if (error) return;
    const nextTeams = teams.filter((t) => t.id !== id);
    const nextActive = activeId === id ? nextTeams[0].id : activeId;
    writeActiveIdToStorage(nextActive);
    set({ teams: nextTeams, activeId: nextActive });
  },

  // Set the active team. Caller should reload the page afterwards so
  // stores re-hydrate their localStorage caches with the new prefix.
  setActive(id) {
    if (!get().teams.some((t) => t.id === id)) return;
    writeActiveIdToStorage(id);
    set({ activeId: id });
  },

  getActive() {
    const { teams, activeId } = get();
    return teams.find((t) => t.id === activeId) || null;
  },
}));

export default useWorkspaceStore;
