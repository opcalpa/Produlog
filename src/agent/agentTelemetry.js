// agentTelemetry.js — Kaisa Fas 3: händelser + minne.
//
// Allt här är fire-and-forget och fail-silent: telemetri och minnesskrivning
// får ALDRIG störa själva flödet. Bara inloggade skrivs (RLS kräver
// auth.uid()); gäster hoppas tyst över.
//
// Events: proposed / applied / dismissed / undone / corrected — grunden för
// att se vad Kaisa används till och var hon gissar fel. Re-pick i
// kandidatväljaren är den viktigaste signalen: den blir BÅDE ett
// 'corrected'-event OCH ett correction-minne som edge-funktionen injicerar
// i framtida LLM-anrop (kind-filtrerat: correction/preference, inget annat).

import { supabase } from '../lib/supabase';

async function currentUserId() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.user?.id || null;
  } catch {
    return null;
  }
}

// Kuvert-id:n prefixas llm_ (llmRoute) eller prop_ (commandRules).
export function sourceOfProposal(p) {
  return String(p?.id || '').startsWith('llm_') ? 'llm' : 'rules';
}

export function trackAgentEvent(event, { source = 'rules', actionType = null } = {}) {
  currentUserId().then((userId) => {
    if (!userId) return;
    supabase.from('agent_events')
      .insert({ user_id: userId, event, source, action_type: actionType })
      .then(() => {}, () => {});
  }).catch(() => {});
}

export function saveAgentMemory(kind, content) {
  const text = String(content || '').trim().slice(0, 300);
  if (!text || (kind !== 'correction' && kind !== 'preference')) return;
  currentUserId().then((userId) => {
    if (!userId) return;
    supabase.from('agent_memory')
      .insert({ user_id: userId, kind, content: text })
      .then(() => {}, () => {});
  }).catch(() => {});
}
