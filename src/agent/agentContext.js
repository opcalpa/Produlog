// agentContext.js — läser appens tillstånd till den kompakta kontext som
// commandRules (och senare LLM-routern i Fas 1) behöver. Adapter-lagret:
// store-kopplad läsning, ingen skrivning.
//
// Kontexten är MEDVETET liten (kolumner + produktnamn + aktiva stilar) —
// samma form skickas i Fas 1 till edge-funktionen, och den ska aldrig
// innehålla hela datasetet.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import { FIELD_NAME_RE } from './commandRules';

// Namnkolumnen: uttrycklig namn-rubrik först, annars första textkolumnen —
// samma heuristik som accessoryColumns/PreviewTable använder.
export function nameColumnIndex(headers) {
  let i = headers.findIndex((h) => FIELD_NAME_RE.test((h.name || '').trim()));
  if (i < 0) i = headers.findIndex((h) => !h.type || h.type === 'text');
  return i;
}

export function buildAgentContext() {
  const { headers, rows } = useTableStore.getState();
  const { documentStyles } = useCatalogPageStore.getState();
  const nameIdx = nameColumnIndex(headers);
  return {
    headers: headers.map((h, index) => ({
      id: h.id, name: h.name, role: h.role || null, type: h.type || 'text', index,
    })),
    products: rows.map((r) => ({
      rowId: r.id,
      name: nameIdx >= 0 ? String(r.cells[nameIdx] ?? '').trim() : '',
    })).filter((p) => p.name),
    nameColIndex: nameIdx,
    documentStyles: {
      templateId: documentStyles.templateId || null,
      layout: documentStyles.layout,
      headerFontSize: documentStyles.headerFontSize,
      fontSize: documentStyles.fontSize,
      pageMargin: documentStyles.pageMargin,
    },
  };
}
