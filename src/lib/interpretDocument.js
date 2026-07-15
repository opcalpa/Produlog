import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Folder-ingest Fas 2 slice B (client). Sends a PDF the deterministic engine
// couldn't parse to the ingest-interpret edge function and gets back product
// rows. Opt-in + login-gated (server holds the key, cost-capped). Mirrors
// refineVibeDesign's shape: returns { result } | { userError } | { error }.
export async function interpretDocument({ fileName, mediaType, dataBase64 }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { error: 'LOGIN_REQUIRED' };

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-interpret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ fileName, mediaType, dataBase64 }),
    });
  } catch {
    return { error: 'OFFLINE' };
  }

  let body = {};
  try { body = await res.json(); } catch { /* leave empty */ }
  if (!res.ok) {
    const msg = String(body?.error || '');
    // USER_FACING* messages are safe to show verbatim (mirrors vibe-refine).
    if (msg.startsWith('USER_FACING')) return { userError: msg.replace(/^USER_FACING(_LOGIN|_LIMIT)?:\s*/, '') };
    return { error: msg || `HTTP ${res.status}` };
  }
  return { result: body.result || null };
}

// Turn extracted products into canonical table headers + rows, ready for
// useTableStore.importData. Same column shape the folder synth uses (Name / SKU
// / Category / Price) so downstream heuristics (cardColumns) all apply.
export function productsToTable(products) {
  const rows = (products || []).map((p, i) => ({
    id: `doc${i}`,
    cells: [
      String(p?.name || '').trim(),
      String(p?.sku || '').trim(),
      String(p?.category || '').trim(),
      String(p?.price || '').trim(),
    ],
  }));
  const headers = [
    { id: 'name', name: 'Name', type: 'text' },
    { id: 'sku', name: 'SKU', type: 'text' },
    { id: 'cat', name: 'Category', type: 'category', categoryLevel: 1 },
    { id: 'price', name: 'Price', type: 'price', currency: 'kr' },
  ];
  return { headers, rows };
}
