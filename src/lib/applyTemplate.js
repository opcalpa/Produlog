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
export function templateApplyPatch(template, { brand = {}, current = {}, useBrandColours, useBrandFonts } = {}) {
  const mapped = mapTemplateToDocumentStyles(template);
  const fieldSources = brand.fieldSources || {};
  const colors = brand.colors || [];

  // Kort brand-fetch-preview-and-template-fonts, del A (Fable-dom 2026-11-13): two choices
  // per catalog, Färger and Typsnitt, each "Mallens" or "Varumärkets". An explicit choice
  // wins; else the catalog's last choice; else the default: colours = the brand's when it
  // has its own, fonts = the brand's only when she picked them herself (a font a read
  // guessed must not silently flatten a template's typography).
  const ownsColour = COLOUR_FIELDS.some((f) => fieldSources[f]);
  const userFonts = fieldSources.headingFont === 'user' || fieldSources.bodyFont === 'user';
  const wantColours = useBrandColours ?? current.brandColours ?? ownsColour;
  const wantFonts = useBrandFonts ?? current.brandFonts ?? userFonts;

  let patch = { ...mapped, brandColours: !!wantColours, brandFonts: !!wantFonts };
  const decisions = [];

  if (wantColours && colors.length) {
    const { patch: palette, decisions: paletteDecisions } = mapPaletteToTemplate(colors, template.styles);
    if (palette && Object.keys(palette).length) {
      patch = { ...patch, ...palette };
      decisions.push(...(paletteDecisions || []));
    }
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

/** The style keys one axis changes, and their values for `on`. Pure, so it is testable. */
export function lookPatch(template, { brand, current, axis, on }) {
  const other = axis === 'colours'
    ? { useBrandFonts: !!current.brandFonts }
    : { useBrandColours: !!current.brandColours };
  const opt = (v) => (axis === 'colours' ? { useBrandColours: v } : { useBrandFonts: v });
  const pOn = templateApplyPatch(template, { brand, current, ...other, ...opt(true) }).patch;
  const pOff = templateApplyPatch(template, { brand, current, ...other, ...opt(false) }).patch;
  const pick = on ? pOn : pOff;
  const out = {};
  for (const k of new Set([...Object.keys(pOn), ...Object.keys(pOff)])) {
    if (k === 'brandColours' || k === 'brandFonts') continue;
    if (JSON.stringify(pOn[k]) !== JSON.stringify(pOff[k])) out[k] = pick[k];
  }
  out[axis === 'colours' ? 'brandColours' : 'brandFonts'] = on;
  return out;
}

