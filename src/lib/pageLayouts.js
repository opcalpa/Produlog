// Upplägg per SIDTYP — "där sidan är, är dess upplägg".
//
// Calle 2026-08-26: "vore häftigt med liknande ändra malldisposition för alla
// enskilda sidtyper (Front page, Innehållsförteckning, Brand Story, Collection
// Page, Backpage) … utan att hela katalog-templaten behöver ändras."
//
// Mätt före bygget: framsidan HADE redan det (`coverLayout`, per sida i
// Inspektorn, per-sida vinner över mallens default) och Brand Story hade en
// halv variant (`brandLayout`). De tre andra hade en renderare var, utan val.
// Mekanismen var alltså redan byggd — det som saknades var att den bara fanns
// på ett ställe och beskrevs på två (två hårdkodade listor och en if-sats i
// Inspektorn som visste vilken av dem som gällde).
//
// Registret här är den enda beskrivningen. En sidtyp deklarerar VILKEN nyckel
// den bär sitt val i och VILKA arketyper som finns; Inspektorn renderar en enda
// datastyrd väljare, och varje renderare läser sin nyckel genom `layoutOf()`.
// Att lägga till en arketyp är då en rad här plus en gren i renderaren — inte
// en ny renderare, inte ett nytt reglage, inte en ny datamodell.
//
// 🔑 KASKADEN ÄR SIDAN → MALLEN → REGELN. Per-sida-valet (`page[key]`) vinner
// över mallens default (`documentStyles[key]`), som vinner över den inbyggda
// regeln. Samma ordning som `coverLayout` redan följde, och samma ordning som
// produktsidornas upplägg: identiteten är användarens, formen är mallens.
// Sparade helhetsmallar bär sidornas val gratis — de ligger i `specialPages`.

/**
 * @typedef {{ v: string, label: string }} LayoutOption
 *   `v` = värdet som lagras ('' = följ mallen). `label` = i18n-nyckel.
 */

export const PAGE_LAYOUTS = {
  front: {
    key: 'coverLayout',
    titleKey: 'elCoverStyle',
    options: [
      { v: '', label: 'elTemplateDefault' },
      { v: 'center-low', label: 'elFullImageCentered' },
      { v: 'bottom-left', label: 'elFullImageBottomLeft' },
      { v: 'top-left', label: 'elTypographicTopLeft' },
      { v: 'panel', label: 'elPanelFramedImage' },
      { v: 'split-left', label: 'elSplitImageTextBand' },
      // De tre kompositioner mallarna redan RENDERADE men väljaren inte hade:
      // åtta av elva mallars omslag gick inte att välja, och inget omslag gick
      // att låna till en annan mall (`tpl-cover-archetypes-selectable`).
      // FrontCoverContent har haft grenarna hela tiden (:61-64) — det som
      // saknades var raderna här.
      { v: 'type-led', label: 'elLayoutTypeLed' },
      { v: 'band-bottom', label: 'elLayoutBandBottom' },
      { v: 'frame', label: 'elLayoutFrame' },
    ],
  },

  back: {
    // Baksidan delade `coverLayout` med framsidan, vilket lät ett omslagsval
    // följa med till en sida som inte har samma innehåll. Egen nyckel.
    key: 'backLayout',
    titleKey: 'elCoverStyle',
    options: [
      { v: '', label: 'elTemplateDefault' },
      { v: 'quiet', label: 'elLayoutQuiet' },
    ],
  },

  brand: {
    key: 'brandLayout',
    titleKey: 's3Layout',
    options: [
      { v: 'image-top', label: 'elImageOnTop' },
      { v: 'text-only', label: 'elTextOnly' },
      { v: 'full-bleed', label: 'elFullBleedImage' },
      { v: 'portrait', label: 'elLayoutPortrait' },
    ],
  },

  season: {
    key: 'seasonLayout',
    titleKey: 's3Layout',
    options: [
      { v: '', label: 'elTemplateDefault' },
      { v: 'type-led', label: 'elLayoutTypeLed' },
    ],
  },

  toc: {
    key: 'tocLayout',
    titleKey: 's3Layout',
    options: [
      { v: '', label: 'elLayoutList' },
      { v: 'register', label: 'elLayoutRegister' },
    ],
  },
};

/**
 * Sidans faktiska upplägg: sidans eget val → mallens default → fallback.
 *
 * `fallback` är den regel renderaren redan följde innan den fick varianter —
 * den skickas in av anroparen i stället för att stå här, eftersom den ibland
 * beror på sidans innehåll (Brand Story väljer `image-top` bara när det FINNS
 * en bild). Att flytta hit den hade gjort registret till en halv renderare.
 */
export function layoutOf(pageType, page = {}, documentStyles = {}, fallback = '') {
  const cfg = PAGE_LAYOUTS[pageType];
  if (!cfg) return fallback;
  return page[cfg.key] || documentStyles[cfg.key] || fallback;
}

/** Nyckeln en sidtyp lagrar sitt upplägg i (för Inspektorns skrivning). */
export function layoutKeyOf(pageType) {
  return PAGE_LAYOUTS[pageType]?.key || null;
}
