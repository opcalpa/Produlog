// Mallens fältval — mallen SKRIVER kryssrutorna, den simulerar dem inte.
//
// 🔑 PRINCIPEN (Calle 2026-08-28): en mall ska vara byggd på precis samma sätt
// som om en duktig designer skapat katalogen från scratch i Produlog — placerat
// varje bild, togglat varje Product info-fält. Visar mallen bara namnet, då är
// det bara Name som är ibockat i panelen. Annars uppstår en backend/frontend-
// krock: användaren ser ett resultat som panelen inte kan förklara, och slutar
// lita på verktyget. Allt en mall gör ska gå att spåra i inställningarna.
//
// Det här är andra halvan av `card-fields-checkbox-truth`. Första halvan tog
// bort renderarens filter (ibockat = renderat). Den här skriver mallens egen
// avsikt in i samma kryssrutor, så de två aldrig kan säga olika saker.
//
// VAD MALLEN ÄGER, OCH VAD DEN INTE RÖR:
//   äger   — TEXTfälten på kortet (namn, pris, beskrivning, sku …)
//   rör ej — bildkolumnen (kortets hjältebild), färgkolumnen (renderas som
//            chips, inte som text) och tillbehörskolumnen (renderas som strip).
// De tre är inte "textfält mallen valt bort" utan egna objektslag med egna
// reglage. Att nolla dem hade tagit bort bilderna och färgprickarna ur demot
// utan att någon bett om det — och de ÄR spårbara: de syns som ibockade och
// det de styr syns på kortet.

import {
  NAME_PATTERNS,
  isPriceHeader,
  isWholesaleName,
  isDescriptionHeader,
  SKU_PATTERNS,
  fallbackNameIndex,
} from '../utils/cardColumns';
import { isAccessoryRole } from './accessoryColumns';

/** Kolumnslag som mallens fältval aldrig rör — de är egna objekt, inte text. */
function isStructuralColumn(header) {
  if (!header) return false;
  return header.type === 'image'
    || header.type === 'image-library'
    || header.type === 'colors'
    || isAccessoryRole(header.role);
}

/**
 * Vilka kolumnindex svarar mot ett semantiskt fältnamn?
 *
 * Går genom kanonen i cardColumns i stället för egna namnlistor. Det är samma
 * regel som gjorde att namnkolumnen kunde försvinna helt en gång: en fjärde
 * handrullad lista som saknade "produktnamn". Fyra gånger har den klassen av
 * fel kostat tid — matcharna nedan lägger inte till en femte.
 */
function indexesFor(field, headers, textIndexes) {
  switch (field) {
    case 'name': {
      const strict = textIndexes.filter((i) => NAME_PATTERNS.test((headers[i]?.name || '').trim()));
      if (strict.length) return [strict[0]];
      // 🔑 `fallbackNameIndex` returnerar **null**, inte -1, när det inte finns
      // någon kandidat — och `null >= 0` är SANT i JavaScript. Ett testfall med
      // en katalog utan textkolumner gav därför kolumnvalet `[0, null]`, vilket
      // hade renderat ett tomt fält. Kolla typen, inte bara tecknet.
      const fallback = fallbackNameIndex(textIndexes, headers);
      return typeof fallback === 'number' ? [fallback] : [];
    }
    case 'price': {
      // Aldrig ett inköps-/grossistpris som default: det syns bara via
      // linesheet-bytet, aldrig i en vanlig katalog.
      const retail = textIndexes.filter((i) => isPriceHeader(headers[i]) && !isWholesaleName(headers[i]?.name));
      if (retail.length) return [retail[0]];
      const any = textIndexes.filter((i) => isPriceHeader(headers[i]));
      return any.length ? [any[0]] : [];
    }
    case 'description': {
      const hit = textIndexes.filter((i) => isDescriptionHeader(headers[i]));
      return hit.length ? [hit[0]] : [];
    }
    case 'sku': {
      const hit = textIndexes.filter((i) => SKU_PATTERNS.test((headers[i]?.name || '').trim()));
      return hit.length ? [hit[0]] : [];
    }
    default:
      return [];
  }
}

/**
 * Nästa kolumnval när `template` appliceras, eller `null` när mallen inte har
 * någon åsikt (då rörs användarens val inte alls — nollregression).
 *
 * @param template  posten ur CATALOG_TEMPLATES (eller en användarmall utan cardFields)
 * @param headers   katalogens kolumnrubriker
 * @param current   nuvarande selectedColumns (index-array)
 * @returns number[] | null
 */
export function resolveTemplateCardFields(template, headers, current) {
  const wanted = template?.cardFields;
  if (!Array.isArray(wanted) || !Array.isArray(headers) || !headers.length) return null;

  const textIndexes = headers.map((_, i) => i).filter((i) => !isStructuralColumn(headers[i]));

  // 🔑 INGET SPARAT VAL ÄR INTE ETT TOMT VAL (mätt 2026-12-11, tre butiksimporter). Direkt
  // efter en import är valet `null` = "appen väljer", och appen väljer hjältebilden +
  // färgprickarna (CatalogPage, selectedColumns). Galleriet "Ny katalog" skickar det råa
  // värdet hit; lästes det som tomt valde mallen bort bildkolumnen och varje produktbild
  // blev en grå ruta. Samma ordning som appens förval: bild, text, färger.
  if (!Array.isArray(current)) {
    const images = headers.map((_, i) => i).filter((i) => headers[i]?.type === 'image-library' || headers[i]?.type === 'image');
    const hero = images.find((i) => (headers[i]?.imageRole || 'main') === 'main') ?? images[0];
    const colours = headers.map((_, i) => i).filter((i) => headers[i]?.type === 'colors');
    const text = new Set();
    for (const field of wanted) for (const i of indexesFor(field, headers, textIndexes)) text.add(i);
    if (!text.size) return null;
    return [...(hero != null ? [hero] : []), ...[...text].sort((a, b) => a - b), ...colours];
  }
  const cur = current.filter((i) => i >= 0 && i < headers.length);

  const keep = new Set(cur.filter((i) => isStructuralColumn(headers[i])));
  for (const field of wanted) {
    for (const i of indexesFor(field, headers, textIndexes)) keep.add(i);
  }

  // ORDNINGEN ÄR DATA, inte kosmetik: den styr korten via resolveCardFieldOrder
  // ('table'-formen läser den rakt av). Behåll den relativa ordning användaren
  // redan har — hjältebilden ligger t.ex. först — och lägg nytillkomna fält på
  // sin tabellplats. Att sortera om hade flyttat fält utan att någon bett om det.
  const next = cur.filter((i) => keep.has(i));
  for (const i of [...keep].sort((a, b) => a - b)) {
    if (!next.includes(i)) next.push(i);
  }

  // Ett tomt val hade gett kort utan innehåll. Hellre rör vi ingenting: en mall
  // vars fält inte finns i den här katalogen har inget att säga om den.
  if (!next.length) return null;
  // Ingen skillnad → returnera null så anroparen slipper en tom ångra-punkt.
  if (next.length === cur.length && next.every((v, i) => v === cur[i])) return null;
  return next;
}
