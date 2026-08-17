// proactive.js — Kaisa Fas 4: statusbaserade förslag.
//
// Helt deterministiskt (0 credits) och ALDRIG auto-apply: actionable förslag
// blir samma ConfirmDiff-kort som allt annat (Genomför/Avfärda), tips blir
// text + Visa mig-chip. Beräknas när panelen öppnas med tom tråd, visas max
// en gång per session — Kaisa tjatar inte.
//
// Checkarna läser bara state (adapter-lagret); inga skrivningar här.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import { nameColumnIndex } from './agentContext';
import { SKU_PATTERNS, isPriceHeader, isCategoryHeader } from '../utils/cardColumns';
import { isCategoryRole } from '../lib/categoryLevels';
import { inferColumnTypes } from '../utils/inferColumnTypes';

let _pid = 0;

/**
 * buildProactiveSuggestions(t) → { actionable: envelope[], tips: [{text, target}] }
 * t = i18n-funktionen (strängarna bor i translations.js).
 */
export function buildProactiveSuggestions(t) {
  const { headers, rows } = useTableStore.getState();
  const { documentStyles } = useCatalogPageStore.getState();
  const profile = useProfileStore.getState();
  const actionable = [];
  const tips = [];

  // 1. Priskolumn med tomma celler → tips med antal + exempel.
  const priceIdx = headers.findIndex((h) => isPriceHeader(h));
  if (priceIdx >= 0 && rows.length) {
    const missing = rows.filter((r) => !String(r.cells[priceIdx] ?? '').trim() && !r.hidden);
    if (missing.length) {
      // Exempelnamnen ska vara produkternas RIKTIGA namn, inte kolumn 0
      // (som ofta är en Artikel/SKU-kolumn i importerad data). Namnlösa
      // rader faller tillbaka på artikelnumret — "t.ex. —, —" hjälper ingen.
      const nameIdx = nameColumnIndex(headers);
      const skuIdx = headers.findIndex((h) => SKU_PATTERNS.test((h.name || '').trim()));
      const names = missing.slice(0, 3).map((r) =>
        String(r.cells[nameIdx >= 0 ? nameIdx : 0] ?? '').trim()
        || (skuIdx >= 0 ? String(r.cells[skuIdx] ?? '').trim() : '')
        || '—').join(', ');
      tips.push({
        text: t(missing.length === 1 ? 'assistantTipMissingPricesOne' : 'assistantTipMissingPrices', missing.length, names),
        target: 'add-row',
      });
    }
  }

  // 2. Ingen kategorisignal alls (varken roll ELLER legacy type='category')
  // men en kolumn som HETER kategori finns → riktigt actionable förslag
  // (samma muskel som "gruppera per …").
  const hasCategoryRole = headers.some((h) => isCategoryRole(h.role) || h.type === 'category');
  if (!hasCategoryRole) {
    const catIdx = headers.findIndex((h) => isCategoryHeader(h));
    if (catIdx >= 0) {
      actionable.push({
        id: `proact_${++_pid}`,
        action: { type: 'set_column_role', colIndex: catIdx, role: 'category-1', columnName: headers[catIdx].name },
        summary: t('assistantTipUntaggedCategory', headers[catIdx].name),
        confidence: 0.85,
      });
    }
  }

  // 3. Ingen mall vald → visa mallsektionen (att gissa en mall oombedd är
  // smak-gissning; peka i stället). Konton från före templateId-markören
  // (wizard-onboardade) saknar id:t trots vald mall — då avslöjar de
  // mall-satta typsnitten/bakgrunden att designen inte är orörd, och tipset
  // ska INTE motsäga användarens val (cowork R3 fynd 7d).
  const designTouched =
    (documentStyles.fontFamily && documentStyles.fontFamily !== 'Arial') ||
    (documentStyles.headerFontFamily && documentStyles.headerFontFamily !== 'Arial') ||
    (documentStyles.catalogBgColor && documentStyles.catalogBgColor.toLowerCase() !== '#ffffff');
  if (!documentStyles.templateId && !designTouched) {
    tips.push({ text: t('assistantTipNoTemplate'), target: 'section-template' });
  }

  // 4. Varumärkesnamn saknas → visa Brand-sektionen.
  if (!String(profile.brandName || '').trim() && !String(profile.companyName || '').trim()) {
    tips.push({ text: t('assistantTipNoBrand'), target: 'section-brand' });
  }

  // 5. Kolumn-doktorn: en vanlig textkolumn vars celler mest är bild-URLs men
  // som aldrig taggats som bild → bilderna renderas inte i katalogen. Återanvänder
  // import-heuristiken (inferColumnTypes) och triggar BARA på innehållsbeviset
  // (high = ≥50% riktiga URLs), aldrig på namnet ensamt, så en support-/länk-
  // kolumn inte flaggas. Bara ett tips (första träffen), pekar på kolumnrubrikerna.
  if (rows.length) {
    const inferred = inferColumnTypes(headers, rows);
    const urlColIdx = headers.findIndex((h, i) => {
      const s = inferred[i];
      return (
        !h.hidden &&
        h.type !== 'image' &&
        h.type !== 'image-library' &&
        s?.type === 'image-library' &&
        s.confidence === 'high'
      );
    });
    if (urlColIdx >= 0) {
      tips.push({ text: t('assistantTipImageUrlsInText', headers[urlColIdx].name), target: 'column-header' });
    }
  }

  return { actionable, tips };
}
