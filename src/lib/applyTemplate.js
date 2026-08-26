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
export function templateApplyPatch(template, { brand = {}, current = {} } = {}) {
  const mapped = mapTemplateToDocumentStyles(template);
  const fieldSources = brand.fieldSources || {};
  const owned = Object.keys(fieldSources);
  if (!owned.length) return { patch: mapped, decisions: [] };

  let patch = mapped;
  const decisions = [];

  // Färgerna: ägs någon av papper/text/rubrik/accent → tolka varumärkets
  // palett genom mallens egen strategi i stället för att ta mallens hexar.
  const ownsColour = COLOUR_FIELDS.some((f) => fieldSources[f]);
  const colors = brand.colors || [];
  if (ownsColour && colors.length) {
    const { patch: palette, decisions: paletteDecisions } = mapPaletteToTemplate(colors, template.styles);
    if (palette && Object.keys(palette).length) {
      patch = { ...patch, ...palette };
      decisions.push(...(paletteDecisions || []));
    }
  }

  // Typsnitten: ägs de, behåll varumärkets faces på mallens platser.
  const brandHeading = fieldSources.headingFont ? current.headerFontFamily : null;
  const brandBody = fieldSources.bodyFont ? current.fontFamily : null;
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
