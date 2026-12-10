// applyTemplate.js — "välj helhetsmall, behåll MIN identitet".
//
// PROBLEMET (mätt 2026-08-26): `TemplatesGallery.jsx:76` gjorde
// `setDocumentStyle(mapTemplateToDocumentStyles(t))` — mallen skrev över papper,
// accent och typsnitt rakt av. En användare som just importerat sin butik och
// sett "Vi läste av teklafabrics.com" tappade hela avläsningen i det ögonblick
// hon bläddrade bland mallar. Flip-kortets regel "identitetsaxlar rörs aldrig"
// var alltså inte ett skydd som fanns, utan ett som måste byggas.
//
// MODELLEN (kort `template-building-blocks-flip`): mallen äger FORMAXLARNA
// (layout, täthet, bildform, hierarki, omslagsarketyp), varumärket äger
// IDENTITETSAXLARNA (papper, text, accent, typsnitt). Källboken
// (`brandFieldSources`) vet vilka identitetsfält som faktiskt HAR ett ursprung
// — en importerad eller rättad accent ägs, en orörd gör det inte.
//
// NOLLREGRESSION: tom källbok → mallen appliceras precis som förut. Ingen
// användare som aldrig importerat märker någon skillnad.
//
// Färgerna mappas inte rakt av utan genom `mapPaletteToTemplate`, som redan
// kan varje malls `paletteStrategy` (bold/quiet/metallic/balanced) och
// kontrast-säkrar resultatet. Det är skillnaden mellan "mina färger klistrade
// på mallen" och "mallen tolkad i mina färger".
import { mapTemplateToDocumentStyles } from '../data/catalogTemplates';
import { mapPaletteToTemplate } from './paletteMapping';
import { luminance, quietReadable, readableAccent } from '../utils/contrast';

const COLOUR_FIELDS = ['paper', 'text', 'heading', 'accent'];

/**
 * Byt typsnitt utan att förstöra mallens PARFORM. En mall sätter rollfamiljer
 * (namn/pris/beskrivning) till antingen sin rubrikfamilj eller sin brödfamilj;
 * vi byter familjerna på precis de platserna. Att sätta ALLT till varumärkets
 * ena typsnitt hade plattat ut parformen — och parformen är halva mallens röst.
 */
function swapFontFamilies(mapped, templateStyles, brandHeading, brandBody) {
  const tHeading = templateStyles.headingFont;
  const tBody = templateStyles.fontFamily;
  const pick = (value) => {
    if (brandHeading && value === tHeading) return brandHeading;
    if (brandBody && value === tBody) return brandBody;
    return value;
  };
  const out = { ...mapped };
  if (brandHeading) out.headerFontFamily = brandHeading;
  if (brandBody) out.fontFamily = brandBody;
  for (const key of ['nameFontFamily', 'priceFontFamily', 'descFontFamily', 'metaFontFamily']) {
    if (mapped[key]) out[key] = pick(mapped[key]);
  }
  return out;
}

/**
 * Bygg documentStyles-patchen för att applicera en mall.
 *
 * @param template  posten ur CATALOG_TEMPLATES
 * @param brand     { colors: [{name,hex}], fieldSources: {fält: källa|'user'} }
 * @param current   katalogens nuvarande documentStyles (bär varumärkets typsnitt)
 * @returns { patch, decisions } — decisions är läsbara rader för kvittot
 */
// ── Ton: samma mall, ljus eller mörk (kort template-colour-mode-swap, dom 2026-12-01) ──
// Motsatsen RÄKNAS FRAM ur mallen, den ritas inte för hand: duken byts, och varje
// färg flyttas till den nya duken med samma styrka (kontrast) den hade på den
// gamla, aldrig under 4,5:1 för text. Kulören behålls på accent och pris. En mall
// får bära en handsatt duk för sin motsats i `altCanvas`.
const TONE_CANVAS = { light: '#f6f3ee', dark: '#141414' };

function contrastOf(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function isHex(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
function hued(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max > 0 && (max - min) / max > 0.25;
}

/** Mallens egen ton, läst ur dess duk. */
export function nativeTone(styles = {}) {
  const bg = styles.catalogBgColor || styles.bgColor || '#ffffff';
  return luminance(bg) < 0.35 ? 'dark' : 'light';
}

/** Mallens stilar i en annan ton. Samma ton som mallens egen → oförändrade. Ren. */
export function tonedStyles(styles = {}, tone) {
  if ((tone !== 'light' && tone !== 'dark') || tone === nativeTone(styles)) return styles;
  const oldBg = styles.catalogBgColor || styles.bgColor || '#ffffff';
  const bg = styles.altCanvas?.[tone] || TONE_CANVAS[tone];
  const out = { ...styles, catalogBgColor: bg };
  if (styles.bgColor) out.bgColor = bg;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  for (const [key, value] of Object.entries(styles)) {
    if (!isHex(value) || key === 'catalogBgColor' || key === 'bgColor') continue;
    if (value.toLowerCase() === oldBg.toLowerCase()) { out[key] = bg; continue; }
    const strength = contrastOf(value, oldBg);
    const surface = /Bg$|BgColor$|Border|border/.test(key);
    if (surface) {
      out[key] = quietReadable(bg, { target: clamp(strength, 1.08, 3) });
    } else if (key === 'accentColor') {
      out[key] = readableAccent(value, bg, 3);
    } else if (hued(value)) {
      out[key] = readableAccent(value, bg, 4.5);
    } else {
      out[key] = quietReadable(bg, { target: clamp(strength, 4.5, 15) });
    }
  }
  return out;
}

// ── Varumärkets utseende utöver paletten (Calle 2026-12-10, spec mallen-bar-market) ──
// Mätt på tonnfurniture.com: färgerna lästes rätt men en av fem bärare nådde sidan
// (pappret vitt, bilderna svartvita, märkesfärgen bara pristext). Tre lager, bara när
// katalogen står på Varumärkets; Mallens ger mallen precis som förut.
//
// Mallar där svartvitt ÄR formen (står i namnet) behåller sitt bildfilter.
const TREATMENT_IS_FORM = new Set(['monochrome-lookbook']);

// Märkets papper: färgen som heter Background, annars (en avläsning som döper färgerna
// Primary/Secondary, mätt på teklafabrics.com) den ljusaste, om den är nästan vit.
function brandPaper(brand) {
  if (!brand.fieldSources?.paper) return null;
  const cols = (brand.colors || []).filter((c) => isHex(c?.hex));
  const named = cols.find((c) => String(c.name || '').toLowerCase() === 'background');
  if (named) return named.hex.toLowerCase();
  const lightest = [...cols].sort((a, b) => luminance(b.hex) - luminance(a.hex))[0];
  return lightest && luminance(lightest.hex) >= 0.85 ? lightest.hex.toLowerCase() : null;
}

/**
 * Det märket bär utöver accent och rubriker. Ren, så den går att testa.
 * 1. Bilderna i sina egna färger: butikens foton är redan art-directade av märket.
 * 2. Butikens papper blir katalogens när båda är ljusa; ytor som var mallens duk följer med.
 * 3. En mörk märkesfärg tar mallens mörka kapitelband (på ljust papper; noir behåller sitt).
 */
export function brandSurfaces(template, mapped, patch, brand = {}) {
  const out = {};
  if (!TREATMENT_IS_FORM.has(template.id)) out.coverImageTreatment = 'none';

  const paper = brandPaper(brand);
  const canvas = patch.catalogBgColor || mapped.catalogBgColor || '#ffffff';
  if (paper && luminance(paper) >= 0.7 && luminance(canvas) >= 0.5 && paper !== canvas.toLowerCase()) {
    out.catalogBgColor = paper;
    for (const [key, value] of Object.entries(mapped)) {
      if (key === 'catalogBgColor' || !isHex(value)) continue;
      if (value.toLowerCase() === canvas.toLowerCase() || (/Bg$/.test(key) && luminance(value) > 0.9)) out[key] = paper;
    }
  }

  const accent = patch.accentColor;
  const band = patch.groupHeaderBg || mapped.groupHeaderBg;
  const page = out.catalogBgColor || canvas;
  if (isHex(accent) && isHex(band) && luminance(page) >= 0.5 && luminance(band) < 0.2 && contrastOf('#ffffff', accent) >= 4.5) {
    out.groupHeaderBg = accent;
    out.groupHeaderColor = '#ffffff';
  }
  return out;
}

export function templateApplyPatch(template, { brand = {}, current = {}, useBrandColours, useBrandFonts, tone } = {}) {
  // Ett mallbyte utan uttryckligt val ger mallens egen ton; växlarna skickar katalogens.
  const wantTone = tone === 'light' || tone === 'dark' ? tone : null;
  if (wantTone) template = { ...template, styles: tonedStyles(template.styles, wantTone) };
  const mapped = mapTemplateToDocumentStyles(template);
  const fieldSources = brand.fieldSources || {};
  const colors = brand.colors || [];

  // Kort brand-fetch-preview-and-template-fonts, del A (Fable-dom 2026-11-13): two choices
  // per catalog, Färger and Typsnitt, each "Mallens" or "Varumärkets". An explicit choice
  // wins; else the catalog's last choice; else the default: colours = the brand's when it
  // has its own, fonts = the brand's only when she picked them herself (a font a read
  // guessed must not silently flatten a template's typography).
  const ownsColour = COLOUR_FIELDS.some((f) => fieldSources[f]);
  // Calle 2026-12-10: en butiksimport tar in HELA utseendet, typsnitten också. Ett typsnitt med
  // en källa (butikens tema eller hennes eget val) gäller; ett utan källa (profilens förval)
  // plattar fortfarande inte ut mallen. Ersätter förvalet från 13 nov (bara hennes eget).
  const userFonts = !!(fieldSources.headingFont || fieldSources.bodyFont);
  const wantColours = useBrandColours ?? current.brandColours ?? ownsColour;
  const wantFonts = useBrandFonts ?? current.brandFonts ?? userFonts;

  let patch = { ...mapped, brandColours: !!wantColours, brandFonts: !!wantFonts, tone: wantTone };
  const decisions = [];

  if (wantColours && colors.length) {
    const { patch: palette, decisions: paletteDecisions } = mapPaletteToTemplate(colors, template.styles);
    if (palette && Object.keys(palette).length) {
      patch = { ...patch, ...palette };
      decisions.push(...(paletteDecisions || []));
    }
    patch = { ...patch, ...brandSurfaces(template, mapped, patch, brand) };
  }

  // The brand's own faces (profile) first; a catalog read before the brand had fonts
  // still carries them in its style when the source book says they are the brand's.
  const brandHeading = wantFonts ? (brand.headingFont || (fieldSources.headingFont ? current.headerFontFamily : null)) : null;
  const brandBody = wantFonts ? (brand.bodyFont || (fieldSources.bodyFont ? current.fontFamily : null)) : null;
  if (brandHeading || brandBody) {
    patch = swapFontFamilies(patch, template.styles, brandHeading, brandBody);
    decisions.push({
      key: 'fonts',
      label: 'Typsnitt',
      value: [brandHeading, brandBody].filter(Boolean).join(' · '),
      reason: 'Dina typsnitt behölls på mallens platser',
    });
  }

  return { patch, decisions };
}

/** What the brand offers to a template: does it have its own colours / fonts at all? */
export function brandLookAvailable(profile = {}) {
  const fs = profile.brandFieldSources || {};
  const colours = COLOUR_FIELDS.some((f) => fs[f]) && (profile.brandColors || []).length > 0;
  const fonts = !!(String(profile.headingFont || '').trim() || String(profile.bodyFont || '').trim() || fs.headingFont || fs.bodyFont);
  return { colours, fonts };
}

/** The brand as templateApplyPatch reads it, from the profile store's state. */
export function brandOf(profile = {}) {
  return {
    colors: profile.brandColors || [],
    fieldSources: profile.brandFieldSources || {},
    headingFont: String(profile.headingFont || '').trim() || null,
    bodyFont: String(profile.bodyFont || '').trim() || null,
  };
}

/**
 * En rad till kvittot: vad följde med? Tom sträng när ingenting bevarades, så
 * anroparen kan visa mallens vanliga bekräftelse i stället (säg aldrig att
 * något hände som inte hände — PLG-smakregeln).
 */
export function identityKeptSummary(decisions = []) {
  if (!decisions.length) return '';
  const hasFonts = decisions.some((d) => d.key === 'fonts');
  const hasColour = decisions.some((d) => d.key !== 'fonts');
  if (hasFonts && hasColour) return 'colorsAndFonts';
  if (hasFonts) return 'fonts';
  return 'colors';
}

/**
 * The style keys one axis changes, and their values for `on`. Pure, so it is testable.
 * axis 'colours' | 'fonts' → on = true/false; axis 'tone' → on = 'light' | 'dark'.
 * The other axes keep the catalog's current choice.
 */
export function lookPatch(template, { brand, current, axis, on }) {
  const base = { useBrandColours: !!current.brandColours, useBrandFonts: !!current.brandFonts, tone: current.tone || null };
  const optKey = axis === 'colours' ? 'useBrandColours' : axis === 'fonts' ? 'useBrandFonts' : 'tone';
  const flagKey = axis === 'colours' ? 'brandColours' : axis === 'fonts' ? 'brandFonts' : 'tone';
  const from = templateApplyPatch(template, { brand, current, ...base }).patch;
  const to = templateApplyPatch(template, { brand, current, ...base, [optKey]: on }).patch;
  const out = {};
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (k === 'brandColours' || k === 'brandFonts' || k === 'tone') continue;
    if (JSON.stringify(from[k]) !== JSON.stringify(to[k])) out[k] = to[k];
  }
  out[flagKey] = axis === 'tone' ? (on === nativeTone(template.styles) ? null : on) : on;
  return out;
}
