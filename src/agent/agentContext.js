// agentContext.js — läser appens tillstånd till den kompakta kontext som
// commandRules (och senare LLM-routern i Fas 1) behöver. Adapter-lagret:
// store-kopplad läsning, ingen skrivning.
//
// Kontexten är MEDVETET liten (kolumner + produktnamn + aktiva stilar) —
// samma form skickas i Fas 1 till edge-funktionen, och den ska aldrig
// innehålla hela datasetet.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useImageStore from '../store/useImageStore';
import { isPriceHeader, nameColumnIndex } from '../utils/cardColumns';
import { measurePageGeometry } from '../lib/productsPerPage';
import { formatPrice, extractCurrencyFromName } from '../utils/formatCell';
import { currentRoute } from '../components/layout/tourTargets';

// Namnkolumnen: SAMMA heuristik som katalogkorten (delade cardColumns) —
// svenska synonymer ("Ben.") känns igen och en SKU-kolumn ("Artikel") blir
// aldrig namnkälla. Bor nu i cardColumns (en enda kanon som katalogen OCKSÅ
// använder, cowork 2026-08-18 F7). Re-exporteras här för befintliga importer.
export { nameColumnIndex };

export function buildAgentContext() {
  const { headers, rows } = useTableStore.getState();
  const { documentStyles } = useCatalogPageStore.getState();
  const nameIdx = nameColumnIndex(headers);
  // Priset följer med per produkt — utan det GISSADE LLM:en att priser
  // saknades och svarade "priset är inte ifyllt än" om produkter med pris
  // (cowork R4 fynd 1). Tom sträng = priscell faktiskt tom.
  const priceIdx = headers.findIndex((h) => isPriceHeader(h));
  // Priset formateras som korten visar det ("3 995 kr", inte "3995,00") så
  // Kaisas citat matchar appens prisformat (cowork R5 nit 1). formatPrice
  // direkt — inte formatCellValue, vars namnfallback missar otypade
  // sammansättningar som "Utpris" (priceIdx VET redan att kolumnen är pris).
  const priceCurrency = priceIdx >= 0
    ? (headers[priceIdx].currency || extractCurrencyFromName(headers[priceIdx].name) || 'kr')
    : 'kr';
  const fmtPrice = (raw) => (raw === '' ? '' : String(formatPrice(raw, {
    currency: priceCurrency, decimals: headers[priceIdx]?.decimals,
  })));
  return {
    // Sidan användaren står på (data/catalog/images/brand/studio): hjälpen
    // pekar hellre på en kontroll HÄR än på en annan sida.
    route: currentRoute(),
    headers: headers.map((h, index) => ({
      id: h.id, name: h.name, role: h.role || null, type: h.type || 'text', index,
    })),
    products: rows.map((r) => ({
      rowId: r.id,
      name: nameIdx >= 0 ? String(r.cells[nameIdx] ?? '').trim() : '',
      ...(priceIdx >= 0 ? { price: fmtPrice(String(r.cells[priceIdx] ?? '').trim()) } : {}),
    })).filter((p) => p.name),
    nameColIndex: nameIdx,
    priceColIndex: priceIdx,
    // Bild-summering för Kaisa batch-ops (Tier A). Bara antal — nog för att
    // avgöra exekvera-vs-rekommendera och bygga förhandsvisningen ("alla N
    // bilder"). Rollerna löses i commandRules; själva id:na läses färskt vid
    // apply (applyProposals) så ingen stale-lista följer med förslaget.
    images: { total: useImageStore.getState().getAllImages().length },
    // Sidgeometri MÄTT på den renderade katalogen (kortets höjd, dess bild,
    // spaltbredd). Enda vägen att svara ärligt på "hur många produkter får
    // plats på en sida": kortets innehåll är mall-beroende och går inte att
    // räkna fram ur documentStyles. null när ingen produktsida visas.
    pageGeometry: measurePageGeometry(),
    documentStyles: {
      templateId: documentStyles.templateId || null,
      layout: documentStyles.layout,
      headerFontSize: documentStyles.headerFontSize,
      fontSize: documentStyles.fontSize,
      priceFontSize: documentStyles.priceFontSize || documentStyles.fontSize,
      pageMargin: documentStyles.pageMargin,
      // Layout-vokabulären: nycklarna en fråga om "per rad", "tätare" eller
      // "produkter per sida" faktiskt handlar om.
      cardsPerRow: documentStyles.cardsPerRow,
      labelStyle: documentStyles.labelStyle,
      cardDensity: documentStyles.cardDensity,
      rowGap: documentStyles.rowGap,
      columnGap: documentStyles.columnGap,
      sectionSpacing: documentStyles.sectionSpacing,
      gridGapLockToMargin: documentStyles.gridGapLockToMargin,
    },
  };
}
