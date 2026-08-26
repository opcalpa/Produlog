// Fyra färgreferenser i stället för fyra hårdkodade hexvärden.
//
// Design-handoffens omslagsobjekt skriver aldrig en literal färg — de skriver
// `fill='var(--accent)'` och löser den vid rendering. Det är den skillnaden
// hela propageringsmodellen vilar på: byter varumärket palett ska varje objekt
// som pekar på en slot följa med, utan att någon skriver om objektens data.
// Se specs/omslagsmodell-2026-08.md.
//
// 🔑 VARFÖR SLOTARNA HÄRLEDS OCH INTE DEKLARERAS.
// Första utkastet av backlog-kortet sa "deklarera `accentColor` i
// defaultDocumentStyles" — den saknas där, medan palettmotorn skriver den.
// Mätt 2026-08-26: `ds.accentColor` LÄSES på sex ställen, alla som led i en
// `|| fallback`-kedja (`ds.eyebrowColor || ds.accentColor || ds.headingColor`,
// `ds.accentColor || ds.borderColor`, `ds.accentColor || ruleColor` …). Ett
// hårt default hade alltså tagit över från fallbacken och ändrat rendering i
// VARJE befintlig katalog som i dag faller igenom. Det bryter skyddsräcke 1.
//
// Slotarna läser därför documentStyles utan att någonsin skriva till det, och
// speglar samma kedjor renderarna redan använder. Ingen befintlig sida ändras.

export const SLOTS = ['paper', 'text', 'heading', 'accent'];

const FALLBACK = {
  paper: '#ffffff',
  text: '#111111',
  heading: '#111111',
  accent: '#1a1a1a',
};

/**
 * Färgen en slot pekar på just nu. Ren avläsning — muterar aldrig ds.
 *
 * Kedjorna är avsiktligt IDENTISKA med dem renderarna redan har, så en
 * slot-bunden form får exakt samma färg som en handskriven på samma sida.
 */
export function slotColor(ds = {}, slot) {
  switch (slot) {
    case 'paper':
      return ds.catalogBgColor || FALLBACK.paper;
    case 'text':
      return ds.cellColor || FALLBACK.text;
    case 'heading':
      return ds.headerColor || ds.cellColor || FALLBACK.heading;
    case 'accent':
      // Samma ordning som roleTypography/BackCoverContent redan faller igenom.
      return ds.accentColor || ds.groupHeaderColor || ds.headerColor || FALLBACK.accent;
    default:
      return null;
  }
}

/**
 * Fyllningen för ett objekt, slot-medvetet.
 *
 * En EXPLICIT `fill` vinner alltid. Det gör övergången ofarlig åt båda håll:
 * varje objekt som finns i dag har en fill och ändras inte, och den som väljer
 * en egen färg i Inspector får den — sloten blir tyst inaktiv i stället för att
 * slåss om samma egenskap.
 */
export function resolveFill(ds, obj, fallback = FALLBACK.accent) {
  if (obj?.fill) return obj.fill;
  if (obj?.slot) return slotColor(ds, obj.slot) || fallback;
  return fallback;
}

/** Är sloten en vi känner igen? Används av Inspector-väljaren. */
export function isSlot(name) {
  return SLOTS.includes(name);
}
