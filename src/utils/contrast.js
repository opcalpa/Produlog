// Pick a readable text color for the given background hex.
// Used so the initial-letter placeholder in catalog previews stays legible
// across template palettes — Luxury Noir (#1a1a1a) vs Nordic Minimal (#fff)
// vs warm-grey accents — without hand-tuning each template.

function hexToRgb(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length !== 6) return null;
  const num = parseInt(h, 16);
  if (Number.isNaN(num)) return null;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

// Relative luminance per WCAG, returns 0..1.
export function luminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1; // assume light if we can't parse
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

// '#ffffff' on dark backgrounds, '#1a1a1a' on light ones.
export function pickTextColor(bgHex, { lightColor = '#ffffff', darkColor = '#1a1a1a' } = {}) {
  return luminance(bgHex) < 0.45 ? lightColor : darkColor;
}

// Contrast guard: keep an EXPLICIT text color only if it's actually readable
// against its background — otherwise fall back to pickTextColor. Protects
// against mismatched stored styles (e.g. a light template's dark cell text
// surviving onto a dark cell bg left behind by an earlier theme). Non-hex
// backgrounds (transparent, gradients) skip the guard — we can't judge them.
export function ensureReadable(textHex, bgHex, opts) {
  if (!hexToRgb(bgHex)) return textHex || undefined;
  if (!textHex || !hexToRgb(textHex)) return pickTextColor(bgHex, opts);
  const lt = luminance(textHex);
  const lb = luminance(bgHex);
  const ratio = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
  return ratio < 2.5 ? pickTextColor(bgHex, opts) : textHex;
}

// Pick a placeholder accent that contrasts with the page bg while staying
// muted — used so the initial-letter circle is visible on both light and
// dark catalogs without needing a per-template override.
export function pickPlaceholderAccent(pageBgHex, fallbackAccent) {
  const lum = luminance(pageBgHex);
  if (lum < 0.25) return '#4b5563'; // dark page: mid-grey circle, contrasts with #1a1a1a
  if (lum > 0.85) return fallbackAccent || '#cbd5e1'; // light page: soft slate
  return fallbackAccent || '#9ca3af'; // mid-toned page
}

// Den TYSTASTE tonen som fortfarande går att läsa.
//
// Sidnummer och liknande "möbeltextur" ska vara diskreta — men 7 av 8 mallar
// föll tillbaka på ett hårdkodat #9ca3af som ger 1.64–2.54:1 mot sina papper.
// På skärm anar man siffran; i en UTSKRIVEN katalog, som är hela produktens
// syfte, är den borta. Kunden bläddrar i sin egen katalog och hittar inte sidan.
//
// I stället för en ny hårdkodad färg (som bara skulle vara rätt för ETT papper)
// härleds tonen ur papperet: blanda papperets egen färg mot sin kontrastpol tills
// `target` nås, och stanna DÄR. Resultatet är den ljusaste — alltså mest
// återhållsamma — ton som klarar kravet, i papperets egen färgfamilj. Fungerar
// lika bra på Luxury Noirs mörka duk som på Warm Sands varma, och på en
// användares egen brand-färg.
export function quietReadable(bgHex, { target = 4.5, fallback = '#9ca3af' } = {}) {
  const bg = hexToRgb(bgHex);
  if (!bg) return fallback;
  const lb = luminance(bgHex);
  const toHex = (v) => Math.round(v).toString(16).padStart(2, '0');
  const BLACK = { r: 0, g: 0, b: 0 };
  const WHITE = { r: 255, g: 255, b: 255 };
  const mixTo = (pole, t) =>
    `#${toHex(bg.r + (pole.r - bg.r) * t)}${toHex(bg.g + (pole.g - bg.g) * t)}${toHex(bg.b + (pole.b - bg.b) * t)}`;
  const ratioOf = (hex) => {
    const lt = luminance(hex);
    return (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
  };
  // Ljust papper → gå mot svart. Mörkt papper → gå mot vitt.
  //
  // 🔑 MEN EN MELLANTON HAR INGEN SJÄLVKLAR POL. Kapitelrubrikens accentband
  // (#c4814f, luminans 0.28) sa "mörk botten → gå mot vitt" — och vitt når bara
  // 3.18 där, så loopen tog slut och returnerade vitt ÄNDÅ: en färg som inte
  // klarar kravet, utlämnad av en funktion vars hela syfte är att klara det.
  // Mätt 2026-08-26 i fixture nordbrenn-two-chapters. Nu provas den andra polen
  // när den första inte räcker (svart mot samma band ger 6.6).
  const poles = lb > 0.45 ? [BLACK, WHITE] : [WHITE, BLACK];
  for (const pole of poles) {
    // Ett steg FÖRBI tröskeln, inte precis på den: annars landar t.ex. Aesop
    // Clean på exakt 4.50 och en avrundning i grinden (som mäter renderad rgb,
    // inte den här hexen) kan fälla den på 4.49. Marginalen kostar en knappt
    // synlig nyans.
    for (let t = 0.05; t <= 1.0001; t += 0.02) {
      if (ratioOf(mixTo(pole, t)) >= target) return mixTo(pole, Math.min(1, t + 0.02));
    }
  }
  // Ingen pol räcker (extremt mellangrått papper) — ta den som kommer närmast.
  return ratioOf('#000000') >= ratioOf('#ffffff') ? '#000000' : '#ffffff';
}

// Läsbar ACCENT: behåll varumärkets kulör, flytta bara dess ljushet tills
// kravet nås.
//
// 🔑 Varför inte `ensureReadable`: den byter färg först under **2.5**, alltså
// långt under AA, och lämnar allt däröver orört. Priset i en palett-applicering
// landade därför på 3.29:1 mot Luxury Noirs duk (mätt 2026-08-26) — samma
// familj som de två mallar som shippade på 4.1. Och `quietReadable` går mot
// svart/vitt, vilket räddar läsbarheten men KASTAR kulören: en accent som blir
// grå är inte längre varumärkets färg, och identiteten var hela poängen med
// att bevara den.
//
// Här blandas accenten mot kontrastpolen i små steg — kulören sitter kvar långt
// in i blandningen, mättnaden faller sist. Redan läsbar accent lämnas orörd
// (samma regel som furnitureColor: en fix som försämrar det som redan var bra
// är ingen fix).
export function readableAccent(accentHex, bgHex, target = 4.5) {
  const acc = hexToRgb(accentHex);
  const bg = hexToRgb(bgHex);
  if (!acc || !bg) return accentHex;
  const lb = luminance(bgHex);
  const ratioOf = (hex) => {
    const lt = luminance(hex);
    return (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
  };
  if (ratioOf(accentHex) >= target) return accentHex;

  const pole = lb > 0.45 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
  const toHex = (v) => Math.round(v).toString(16).padStart(2, '0');
  const mix = (t) => `#${toHex(acc.r + (pole.r - acc.r) * t)}${toHex(acc.g + (pole.g - acc.g) * t)}${toHex(acc.b + (pole.b - acc.b) * t)}`;
  for (let t = 0.04; t <= 1.0001; t += 0.02) {
    if (ratioOf(mix(t)) >= target) return mix(Math.min(1, t + 0.02));
  }
  return lb > 0.45 ? '#000000' : '#ffffff';
}

// Möbel-färg (sidnummer m.fl.): behåll den föredragna tonen om den redan är
// läsbar mot papperet, annars den tystaste ton som klarar kravet.
//
// 🔑 Det andra ledet är inte kosmetik: `quietReadable` ensam hade GJORT Luxury
// Noir sämre (7.6 → 4.8), eftersom den siktar på precis 4.5. En fix som
// försämrar en mall som redan var bra är ingen fix.
export function furnitureColor(bgHex, preferred = '#9ca3af', target = 4.5) {
  if (!hexToRgb(bgHex) || !hexToRgb(preferred)) return preferred;
  const lt = luminance(preferred);
  const lb = luminance(bgHex);
  const ratio = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
  return ratio >= target ? preferred : quietReadable(bgHex, { target, fallback: preferred });
}
