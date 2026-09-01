import { supabase } from './supabase';
import { ensureReadable, readableAccent } from '../utils/contrast';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Map the AI design spec (same shape as analyze-design) to catalog
// documentStyles, mirroring DesignInspector's apply so both AI paths land
// identically on the page.
//
// 🔑 ACCENT SOM BAKGRUND + RUBRIKFÄRG SOM TEXT ÄR ETT PAR SOM MÅSTE MÄTAS.
//
// Mätt 2026-09-01 på goatlane.com, ur /api/capture-site i prod:
//   accentColor  #181616   → headerBg / groupHeaderBg
//   headingColor #141414   → headerColor / groupHeaderColor
// Två nästan identiska svarta. Tabellens kolumnrubriker och kapitelbanden blev
// SVART PÅ SVART — rubrikerna osynliga på skärm och i PDF (Calles skärmdump).
//
// Det här är den verkliga roten. Renderarnas `ensureReadable` fångar symptomet
// vid uthämtning, men avläsningen SKREV paret utan att någonsin jämföra dem, så
// samma lögn gick också ut i sparade mallar, delningslänkar och PDF-servern.
// En sajt vars knappar och rubriker har snarlik ton är inte konstig — det är
// ett vanligt premiumdrag — så vakten hör hemma HÄR, där paret uppstår.
//
// Vakten vänder BARA text som är oläslig mot sin egen bakgrund. En läsbar
// kombination lämnas orörd: handlarens färger är hennes, och vi ändrar dem
// inte för att de är ovanliga — bara när de är osynliga.
export function specToDocumentStyles(spec) {
  if (!spec) return null;
  const pageMargin = { compact: 14, normal: 20, relaxed: 28 }[spec.spacing] ?? 20;
  const bandBg = spec.accentColor;
  const bandText = bandBg ? ensureReadable(spec.headingColor, bandBg) : spec.headingColor;
  return {
    fontFamily: spec.bodyFont,
    headerFontFamily: spec.headingFont,
    cellColor: spec.textColor,
    headerBg: bandBg,
    headerColor: bandText,
    borderColor: (spec.accentColor || '#000000') + '44',
    groupHeaderBg: bandBg,
    groupHeaderColor: bandText,
    catalogBgColor: spec.bgColor,
    // Produktnamnet ligger på PAPPERET, inte på bandet — det paret mäts mot
    // sidbakgrunden i stället. Samma fälla, annan yta: en mörk rubrikfärg på
    // ett mörkt papper är lika osynlig.
    nameColor: spec.bgColor ? ensureReadable(spec.headingColor, spec.bgColor) : spec.headingColor,
    nameFontFamily: spec.headingFont,
    // Priset bär varumärkets accent och lyfts med `readableAccent`, inte
    // `ensureReadable`: den senare faller tillbaka på platt svart/vitt och hade
    // gjort en handlares guld grått. Kulören ska överleva lyftet — samma regel
    // paletteMapping redan följer för exakt den här nyckeln, och samma lärdom
    // som `readableAccent`s eget test slår fast ("en accent får inte bli grå").
    priceColor: spec.bgColor ? readableAccent(spec.accentColor, spec.bgColor) : spec.accentColor,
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
