import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Kaisa batch text-transform (tone rewrite / shorten / polish / fill / translate).
// ONE bounded server-side Haiku call over a column of product text. Login +
// metering are enforced server-side; this wrapper mirrors refineVibeDesign's
// auth + USER_FACING_ error convention.
//
// mode: 'rewrite' (default) | 'fill' | 'translate'
//   rewrite   — items: [{ rowId, name, text }], needs `instruction`.
//   fill      — items: [{ rowId, name, context }], writes a new description from
//               attributes (text is empty by definition).
//   translate — items: [{ rowId, name, text }], needs `targetLang` (e.g. 'es').
// Returns { edits: [{ rowId, text }] } | { userError } | { error }.
export async function batchRewrite({ instruction, columnName, items, lang = 'sv', mode = 'rewrite', targetLang }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { error: 'LOGIN_REQUIRED' };

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/batch-rewrite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ instruction, columnName, items, lang, mode, targetLang }),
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
