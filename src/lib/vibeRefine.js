import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Map the AI design spec (same shape as analyze-design) to catalog
// documentStyles, mirroring DesignInspector's apply so both AI paths land
// identically on the page.
export function specToDocumentStyles(spec) {
  if (!spec) return null;
  const pageMargin = { compact: 14, normal: 20, relaxed: 28 }[spec.spacing] ?? 20;
  return {
    fontFamily: spec.bodyFont,
    headerFontFamily: spec.headingFont,
    cellColor: spec.textColor,
    headerBg: spec.accentColor,
    headerColor: spec.headingColor,
    borderColor: (spec.accentColor || '#000000') + '44',
    groupHeaderBg: spec.accentColor,
    groupHeaderColor: spec.headingColor,
    catalogBgColor: spec.bgColor,
    nameColor: spec.headingColor,
    nameFontFamily: spec.headingFont,
    priceColor: spec.accentColor,
    descColor: spec.textColor,
    pageMargin,
  };
}

// Build the safe column summary — only names + a couple of sample values,
// NEVER the full dataset — from the table headers/rows.
export function columnSummary(headers, rows, maxSamples = 3) {
  return (headers || []).map((h, i) => {
    const samples = [];
    for (const r of rows || []) {
      const v = r.cells?.[i];
      if (v != null && String(v).trim()) {
        samples.push(String(v).trim());
        if (samples.length >= maxSamples) break;
      }
    }
    return { name: h?.name || `Column ${i + 1}`, samples };
  });
}

// Opt-in AI refinement of the vibe→design (one bounded server-side Haiku call).
// Returns { spec } | { userError } | { error }.
export async function refineVibeDesign({ vibe, columns, styles, lang = 'en' }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { error: 'LOGIN_REQUIRED' };

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/vibe-refine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ vibe, columns, styles, lang }),
    });
  } catch {
    return { error: 'OFFLINE' };
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(payload?.error || '');
    const m = msg.match(/^USER_FACING_[A-Z]+:\s*(.*)$/);
    if (m) return { userError: m[1] };
    return { error: msg || `vibe-refine ${res.status}` };
  }
  return { spec: payload.spec };
}
