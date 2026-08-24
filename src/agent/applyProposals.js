// applyProposals.js — Assistentens apply-lager (Fas 0).
//
// EN funktion som (a) tar en composite-snapshot FÖRE, (b) utför varje
// bekräftad action via BEFINTLIGA publika store-actions, (c) returnerar
// snapshotten som ångra-punkt + kvitton. Kvitto och förslags-summary byggs
// från samma kuvert-data så de aldrig kan glida isär.
//
// SKYDDSRÄCKE 1: inga nya skrivvägar — varje case nedan anropar exakt samma
// action som motsvarande manuella UI-kontroll gör (TemplatePickerPanel,
// Inspector, tabellen). UI-actions (export_catalog/show_me/answer) utförs
// inte här — de är navigering/overlay och hanteras av panelen.

import useCatalogPageStore from '../store/useCatalogPageStore';
import useTableStore from '../store/useTableStore';
import useImageStore from '../store/useImageStore';
import useGenerationStore from '../store/useGenerationStore';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../data/catalogTemplates';
import { captureAgentSnapshot } from './agentSnapshot';
import { designExistingCatalog } from './generateCatalog';
import { nameColumnIndex } from './agentContext';
import { isPriceHeader } from '../utils/cardColumns';

// Actions som muterar state (och därmed kräver snapshot + kvitto). Övriga
// kuvert-typer är UI-beteenden som panelen äger.
export const MUTATING_TYPES = new Set([
  'set_template', 'set_document_style', 'set_column_role',
  'rename_column', 'update_product', 'add_product', 'hide_product',
  'import_data', 'bulk_image_role', 'remove_rows', 'set_column_type',
  'batch_text_transform', 'add_language_column', 'extract_columns',
  'generate_catalog',
]);

function applyOne(action) {
  const catalog = useCatalogPageStore.getState();
  const table = useTableStore.getState();
  switch (action.type) {
    case 'generate_catalog': {
      // The conductor: design the WHOLE catalog from a vibe in one pass —
      // template + colour roles + grouping — over the current table, additively
      // (design half only, never re-imports data). Reversible via the composite
      // snapshot; the decisions land in the review rail for curation.
      catalog.snapshot();
      const res = designExistingCatalog({ vibe: action.vibe });
      if (!res) return null;
      useGenerationStore.getState().setDecisions(res.decisions || [], action.vibe || '');
      // Receipt should describe what was DONE (the actual template/accent/grouping
      // choices), not echo the offer's question. Build a concise summary from the
      // real decisions; the loop below prefers res.summary over p.summary.
      const summary = (res.decisions || [])
        .map((d) => `${d.label} ${d.value}`)
        .join(' · ') || null;
      return { nav: 'catalog', summary };
    }
    case 'set_template': {
      const tpl = CATALOG_TEMPLATES.find((t) => t.id === action.templateId);
      if (!tpl) return null; // deterministisk vakt: okänt id appliceras aldrig
      catalog.snapshot(); // punkt i den vanliga Cmd+Z-stacken också
      catalog.setDocumentStyle({
        ...mapTemplateToDocumentStyles(tpl),
        templateId: tpl.id,
        ...(action.adjustments || {}),
      });
      return { nav: 'catalog' };
    }
    case 'set_document_style': {
      if (!action.patch || !Object.keys(action.patch).length) return null;
      // Ärlighetsvakt: släpp nycklar som bara upprepar nuvarande värde. En
      // patch som blir tom är en no-op — att applicera den och kvittera
      // "Klart" utan att något syns är det värsta utfallet för förtroendet
      // (cowork-rapport 2026-07-10 fynd 2: "Justerar: kort-layout" på en
      // katalog som redan var i kort-läge).
      const ds = catalog.documentStyles || {};
      const effective = {};
      for (const [k, v] of Object.entries(action.patch)) {
        if (ds[k] !== v) effective[k] = v;
      }
      if (!Object.keys(effective).length) return null;
      catalog.snapshot();
      catalog.setDocumentStyle(effective);
      return { nav: 'catalog' };
    }
    case 'set_column_role': {
      if (!(action.colIndex >= 0)) return null;
      table.setHeaderRole(action.colIndex, action.role);
      return { nav: 'catalog' };
    }
    case 'rename_column': {
      if (!(action.colIndex >= 0) || !action.name) return null;
      // updateHeader vägrar på rolllåsta kolumner. null = ingenting hände, så
      // inget kvitto skrivs — ett "Klart" på en ändring som inte skedde är
      // exakt det som förstör förtroendet (samma ärlighetsvakt som
      // set_document_style har).
      if (!table.updateHeader(action.colIndex, action.name)) return null;
      return { nav: 'data' };
    }
    case 'update_product': {
      if (!action.rowId || !(action.colIndex >= 0)) return null;
      table.updateCell(action.rowId, action.colIndex, action.value);
      return { nav: 'data' };
    }
    case 'add_product': {
      table.addRow();
      const after = useTableStore.getState();
      const newRow = after.rows[after.rows.length - 1];
      const nameIdx = nameColumnIndex(after.headers);
      if (newRow && nameIdx >= 0 && action.name) {
        after.updateCell(newRow.id, nameIdx, action.name);
      }
      // Pris i kommandot ("…, 2 995 kr") skrivs till priskolumnen — det får
      // aldrig tappas tyst (cowork R3 fynd 5).
      if (newRow && action.value) {
        const priceIdx = after.headers.findIndex((h) => isPriceHeader(h));
        if (priceIdx >= 0) after.updateCell(newRow.id, priceIdx, String(action.value));
      }
      return { nav: 'data', createdRowId: newRow?.id || null };
    }
    case 'hide_product': {
      if (!action.rowId) return null;
      table.setRowsHidden([action.rowId], true);
      return { nav: 'data' };
    }
    case 'import_data': {
      // Samma action som manuella CSV-importen (Fas 6: fil i chatten).
      // Ersätter tabellen — ångras via composite-snapshoten.
      if (!Array.isArray(action.headers) || !Array.isArray(action.rows) || !action.rows.length) return null;
      table.importData(action.headers, action.rows);
      return { nav: 'data' };
    }
    case 'batch_text_transform': {
      // Kaisa batch text-transform (ton-omskrivning m.fl.): skriv de granskade
      // (accepterade/redigerade) omskrivningarna till cellerna i EN
      // setCells-skrivning → ångras via table-snapshoten. Vakt: bara edits som
      // faktiskt ändrar värdet appliceras.
      const updates = (action.edits || [])
        .filter((e) => e && e.rowId && e.colIndex >= 0 && String(e.newValue ?? '') !== String(e.oldValue ?? ''))
        .map((e) => ({ rowId: e.rowId, colIndex: e.colIndex, value: String(e.newValue ?? '') }));
      if (!updates.length) return null;
      table.setCells(updates);
      return { nav: 'data' };
    }
    case 'add_language_column': {
      // Fas 3 översättning: skapa en grupperad språkvariant-kolumn av bas-
      // kolumnen och fyll den med de granskade översättningarna via publika
      // addLanguageColumn. Bas-cellerna rörs aldrig; ångras via table-snapshoten
      // (kolumnen försvinner). Vakt: bara om något faktiskt ska skrivas.
      const edits = (action.edits || []).filter((e) => e && e.rowId && String(e.newValue ?? '').trim());
      if (!(action.baseColIndex >= 0) || !action.targetLang || !edits.length) return null;
      const newId = table.addLanguageColumn(action.baseColIndex, {
        lang: action.targetLang, langLabel: action.langLabel, edits,
      });
      return newId ? { nav: 'data' } : null;
    }
    case 'extract_columns': {
      // Fas 4 EXTRAHERA: skriv ut attribut ur fritext till egna kolumner.
      // ADDITIVT: en befintlig kolumn med samma namn återanvänds och BARA
      // tomma celler skrivs — icke-tomma värden ägs av användaren och rörs
      // aldrig. Nya kolumner skapas via publika addColumn + updateHeader
      // (samma komponering som add_product: addRow + updateCell). Allt ångras
      // via composite-snapshoten.
      const cols = (action.columns || []).map((c) => String(c ?? '').trim()).filter(Boolean);
      const rowsIn = (action.rows || []).filter((r) => r && r.rowId);
      if (!cols.length || !rowsIn.length) return null;
      const eq = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
      const colIndexes = [];
      for (const name of cols) {
        let idx = useTableStore.getState().headers.findIndex((h) => eq(h.name, name));
        if (idx < 0) {
          useTableStore.getState().addColumn();
          const after = useTableStore.getState();
          idx = after.headers.length - 1;
          after.updateHeader(idx, name);
        }
        colIndexes.push(idx);
      }
      const fresh = useTableStore.getState();
      const rowById = new Map(fresh.rows.map((r) => [r.id, r]));
      const updates = [];
      for (const r of rowsIn) {
        const row = rowById.get(r.rowId);
        if (!row) continue;
        (r.values || []).forEach((v, i) => {
          const value = String(v ?? '').trim();
          const colIdx = colIndexes[i];
          if (!value || !(colIdx >= 0)) return;
          if (String(row.cells?.[colIdx] ?? '').trim()) return; // aldrig över befintligt
          updates.push({ rowId: r.rowId, colIndex: colIdx, value });
        });
      }
      if (!updates.length) return null;
      fresh.setCells(updates);
      return { nav: 'data' };
    }
    case 'set_column_type': {
      // Kaisa data-doktor: sätt en kolumns typ (t.ex. 'price') via SAMMA
      // publika action som kolumnrubrikens typmeny (updateHeaderType) — så
      // priser formateras/sorteras som pengar. Ångras via table-snapshoten.
      if (!(action.colIndex >= 0) || !action.colType) return null;
      table.updateHeaderType(action.colIndex, action.colType, action.meta || {});
      return { nav: 'data' };
    }
    case 'remove_rows': {
      // Kaisa data-doktor: ta bort en känd uppsättning rader (t.ex. helt tomma)
      // i EN skrivning via publika setRows (undviker N persists) — ångras via
      // composite-snapshoten (table-skivan). Vakt: bara om något faktiskt tas bort.
      const ids = new Set(action.rowIds || []);
      if (!ids.size) return null;
      const before = table.rows;
      const next = before.filter((r) => !ids.has(r.id));
      if (next.length === before.length) return null;
      table.setRows(next);
      return { nav: 'data' };
    }
    case 'bulk_image_role': {
      // Kaisa batch-ops Tier A: sätt SAMMA roll på alla bilder i biblioteket
      // via samma publika action som FolderView ("Markera alla → Tilldela
      // roll"). id:na läses FÄRSKT här (inte från förslaget) så en bild som
      // laddats upp mellan förslag och bekräftelse följer med. Ångra via
      // composite-snapshoten (agentSnapshot täcker useImageStore.folders).
      if (!action.role) return null;
      const imageStore = useImageStore.getState();
      const ids = imageStore.getAllImages().map((img) => img.id);
      if (!ids.length) return null;
      const matched = imageStore.bulkUpdateImageTags(ids, { roles: [action.role] });
      return matched ? { nav: 'images' } : null;
    }
    default:
      return null;
  }
}

/**
 * applyProposals(proposals) — utför bekräftade förslag i ordning.
 * @returns {{ snapshot: object, receipts: [{ id, summary, nav }] }}
 *   snapshot — composite ångra-punkt tagen FÖRE första skrivningen.
 *   receipts — en rad per faktiskt genomförd action (misslyckad vakt ⇒
 *   raden får ok:false i stället för att tyst försvinna).
 */
export function applyProposals(proposals) {
  const toApply = (proposals || []).filter((p) => MUTATING_TYPES.has(p.action?.type));
  if (!toApply.length) return { snapshot: null, receipts: [] };
  const snapshot = captureAgentSnapshot();
  const receipts = [];
  for (const p of toApply) {
    const res = applyOne(p.action);
    receipts.push({
      id: p.id,
      summary: res?.summary || p.summary, // action can describe what it DID (else the proposal's text)
      ok: !!res,
      nav: res?.nav || null,
      createdRowId: res?.createdRowId || null,
    });
  }
  return { snapshot, receipts };
}
