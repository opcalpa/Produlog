import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Kaisa batch text-transform (tone rewrite / shorten / polish / fill / translate).
// ONE bounded server-side Haiku call over a column of product text. Login +
// metering are enforced server-side; this wrapper mirrors refineVibeDesign's
// auth + USER_FACING_ error convention.
//
// mode: 'rewrite' (default) | 'fill' | 'translate' | 'extract'
//   rewrite   — items: [{ rowId, name, text }], needs `instruction`.
//   fill      — items: [{ rowId, name, context }], writes a new description from
//               attributes (text is empty by definition).
//   translate — items: [{ rowId, name, text }], needs `targetLang` (e.g. 'es').
//   extract   — items: [{ rowId, name, text }]; returns `columns` + per-row
//               `values` aligned with them (attributes pulled out of the text).
// Returns { edits: [{ rowId, text|values }], columns?, partial? } | { userError } | { error }.
//
// The server keeps at most BATCH_SIZE items per call, so a longer column is
// sent in rounds here instead of being cut silently (78 rows = 2 rounds, each
// one metered call). onRound(i, n) fires before each round so the caller can
// say "round 2 of 2". Extract locks round 2+ to the columns round 1 chose, so
// every row lands in the same columns. If a later round fails, the rounds that
// came back are still returned with `partial: { done, total, userError? }`.
export const BATCH_SIZE = 60;

export async function batchRewrite(args, { onRound } = {}) {
  const items = args.items || [];
  if (items.length <= BATCH_SIZE) return batchRewriteOnce(args);

  const rounds = [];
  for (let i = 0; i < items.length; i += BATCH_SIZE) rounds.push(items.slice(i, i + BATCH_SIZE));
  const edits = [];
  let columns;
  let done = 0;
  for (let r = 0; r < rounds.length; r++) {
    onRound?.(r + 1, rounds.length);
    const lock = args.mode === 'extract' && columns
      ? { instruction: `Extract exactly these attributes: ${columns.join(', ')}.${args.instruction ? ` ${args.instruction}` : ''}` }
      : {};
    const res = await batchRewriteOnce({ ...args, ...lock, items: rounds[r] });
    if (res.userError || res.error) {
      if (!done) return res;
      return { edits, ...(columns ? { columns } : {}), partial: { done, total: items.length, ...(res.userError ? { userError: res.userError } : {}) } };
    }
    if (args.mode === 'extract') {
      if (!columns) {
        columns = res.columns || [];
        if (!columns.length) return { edits: [], columns };
        edits.push(...res.edits);
      } else {
        edits.push(...alignValues(res.edits, res.columns || [], columns));
      }
    } else {
      edits.push(...res.edits);
    }
    done += rounds[r].length;
  }
  return { edits, ...(columns ? { columns } : {}) };
}

// Re-order a later extract round's values into the first round's columns
// (matched by name, case-insensitive); a column the round didn't return is ''.
function alignValues(edits, got, want) {
  const key = (c) => String(c ?? '').trim().toLowerCase();
  const pos = want.map((c) => got.findIndex((g) => key(g) === key(c)));
  return edits.map((e) => ({
    ...e,
    values: pos.map((p) => (p >= 0 ? (e.values?.[p] ?? '') : '')),
  }));
}

async function batchRewriteOnce({ instruction, columnName, items, lang = 'sv', mode = 'rewrite', targetLang, existingColumns }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { error: 'LOGIN_REQUIRED' };

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/batch-rewrite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ instruction, columnName, items, lang, mode, targetLang, existingColumns }),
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
  return {
    edits: Array.isArray(payload.edits) ? payload.edits : [],
    ...(Array.isArray(payload.columns) ? { columns: payload.columns } : {}),
  };
}
