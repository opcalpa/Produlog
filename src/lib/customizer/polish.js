// AI finish on a custom picture (kort custom-ai-polish).
//
// Skyddsräcke v2 (Calle 2026-11-08): the sketch is an intention, the logo is the
// customer's, the rest is the product's. The logo comes back exactly (inkAlpha +
// relight); a generic pattern keeps the AI's geometry in its own colours
// (snapToPalette); area colours keep the AI's light (keepColour).
//
// Our deterministic picture is always the base; the AI version is an option
// AFTER it. No image model keeps a logo pixel-exact, so every answer is
// checked: inside the zones that carry a logo or a pattern, how far did the
// colours move? Past the limit the studio keeps showing our picture and says
// why. `logoDrift` is pure (tested); `requestPolish` talks to the edge function.

import { supabase } from '../supabase';

export { logoDrift, DRIFT_LIMIT, inkAlpha, pasteBack, inventedMarks, keepColour, recolouredMask, relight, snapToPalette, markAgreement, meanColour, productBox, registerBoxes, panelColourMatch, backToPhoto, instructedSpill } from './paint.js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Send the rendered picture (a data URL) to the edge function.
 * Returns { image } or { error, billing?, signup? }.
 */
export async function requestPolish(imageDataUrl, { material, aspectRatio, originalDataUrl, note, recolour, marks, size } = {}) {
  let token = ANON_KEY;
  try { token = (await supabase.auth.getSession()).data.session?.access_token || ANON_KEY; } catch { /* guest */ }
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/custom-polish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: ANON_KEY },
      body: JSON.stringify({ imageBase64: imageDataUrl, originalBase64: originalDataUrl, note: note || undefined, material, aspectRatio, recolour, marks, size }),
    });
  } catch {
    return { error: 'offline' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.image) {
    return { error: String(data.error || res.status).replace(/^USER_FACING_/, ''), billing: !!data.billing, signup: !!data.signup };
  }
  return { image: data.image, model: data.model, ms: data.ms };
}

/**
 * Kort custom-parts-understand-product: ask what the product is and which of its
 * visible parts can take a colour or print, each with a rough box (percent of the
 * picture). Words and boxes only; SAM draws the edges. null when it cannot answer.
 */
export async function requestParts(imageDataUrl) {
  let token = ANON_KEY;
  try { token = (await supabase.auth.getSession()).data.session?.access_token || ANON_KEY; } catch { /* guest */ }
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/custom-parts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: ANON_KEY },
      body: JSON.stringify({ imageBase64: imageDataUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(data.parts)) return null;
    return data;
  } catch { return null; }
}
