import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Kaisa batch text-transform (tone rewrite / shorten / polish …). ONE bounded
// server-side Haiku call that rewrites a column of product text per an
// instruction. Login + metering are enforced server-side; this wrapper mirrors
// refineVibeDesign's auth + USER_FACING_ error convention.
//
// items: [{ rowId, name, text }] — the target column's current text + product
// name (for context). Returns { edits: [{ rowId, text }] } | { userError } | { error }.
export async function batchRewrite({ instruction, columnName, items, lang = 'sv' }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { error: 'LOGIN_REQUIRED' };

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/batch-rewrite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ instruction, columnName, items, lang }),
    });
  } catch {
    return { error: 'OFFLINE' };
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(payload?.error || '');
    const m = msg.match(/^USER_FACING_[A-Z]+:\s*(.*)$/);
    if (m) return { userError: m[1] };
    return { error: msg || `batch-rewrite ${res.status}` };
  }
  return { edits: Array.isArray(payload.edits) ? payload.edits : [] };
}
