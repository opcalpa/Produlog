// fileImport.js — Kaisa Fas 6: släpp en CSV i chatten → importförslag.
//
// Återanvänder EXAKT samma pipeline som det manuella importflödet:
// parseCSV → inferColumnTypes → mergeHeaderTypes (speglar ColumnReviewStep),
// så Kaisa-importen producerar identiska header-objekt som CSV-knappen.
// Helt deterministiskt, 0 credits. Själva importen sker först när användaren
// klickar Genomför (applyProposals → table.importData), och den är
// ångringsbar via composite-snapshoten (headers+rows ingår).

import { parseCSV } from '../utils/csv';
import { inferColumnTypes } from '../utils/inferColumnTypes';
import { mergeHeaderTypes } from './buildCatalogPlan';
import useTableStore from '../store/useTableStore';

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB räcker långt för produktdata

let _fid = 0;

export function fileLooksLikeExcel(name) {
  return /\.(xlsx|xls|numbers)$/i.test(name || '');
}

export function fileTooBig(size) {
  return size > MAX_FILE_BYTES;
}

/**
 * buildCsvImportProposal(fileName, csvText, t) →
 *   { proposal } | { error }   (error = användarvänlig, visas ordagrant)
 */
export function buildCsvImportProposal(fileName, csvText, t) {
  let headers, rows;
  try {
    ({ headers, rows } = parseCSV(csvText || ''));
  } catch {
    return { error: t('assistantFileParseError') };
  }
  if (!headers?.length || !rows?.length) {
    return { error: t('assistantFileEmpty') };
  }

  const columnTypes = inferColumnTypes(headers, rows);
  const finalHeaders = mergeHeaderTypes(headers, columnTypes);

  // Människoläsbar mappning av det inferensen hittade (bara det intressanta —
  // rena textkolumner behöver ingen förklaring).
  const mapping = finalHeaders
    .map((h) => {
      if (h.type === 'category') return `${h.name} → ${t('assistantColCategory', h.categoryLevel || 1)}`;
      if (h.type === 'price') return `${h.name} → ${t('assistantColPrice')}`;
      if (h.type === 'image-library') return `${h.name} → ${t('assistantColImage')}`;
      if (h.type !== 'text') return `${h.name} → ${h.type}`;
      return null;
    })
    .filter(Boolean);

  const existing = useTableStore.getState().rows.length;
  const summary = t('assistantImportSummary', rows.length, finalHeaders.length, fileName)
    + (existing ? ` ${t('assistantImportReplaces', existing)}` : '');

  return {
    proposal: {
      id: `file_${++_fid}`,
      action: { type: 'import_data', headers: finalHeaders, rows, fileName },
      summary,
      confidence: 0.9,
      reason: mapping.length ? `${t('assistantImportMapping')} ${mapping.join(' · ')}` : null,
    },
  };
}
