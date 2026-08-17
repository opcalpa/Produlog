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
import { NAME_PATTERNS, SKU_PATTERNS, isPriceHeader } from '../utils/cardColumns';
import { formatPrice, extractCurrencyFromName } from '../utils/formatCell';

// Namnkolumnen: SAMMA heuristik som katalogkorten (delade cardColumns) —
// svenska synonymer ("Ben.") känns igen och en SKU-kolumn ("Artikel") blir
// aldrig namnkälla. Utan detta presenterades importerade produkter för Kaisa
// som LMP-koder: produktfrågor via riktiga namn missade, golden-svaret fick
// fel fakta och add_product skrev namnet i Artikel (cowork R3 fynd 1/3/5).
export function nameColumnIndex(headers) {
  let i = headers.findIndex((h) => NAME_PATTERNS.test((h.name || '').trim()));
  if (i < 0) {
    i = headers.findIndex((h) =>
      (!h.type || h.type === 'text') && !SKU_PATTERNS.test((h.name || '').trim()));
  }
  if (i < 0) i = headers.findIndex((h) => !h.type || h.type === 'text');
  return i;
}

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
    documentStyles: {
      templateId: documentStyles.templateId || null,
      layout: documentStyles.layout,
      headerFontSize: documentStyles.headerFontSize,
      fontSize: documentStyles.fontSize,
      priceFontSize: documentStyles.priceFontSize || documentStyles.fontSize,
      pageMargin: documentStyles.pageMargin,
    },
  };
}
