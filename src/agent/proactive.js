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

  // 0. DIRIGENT-ERBJUDANDE (skiva 2): det FINNS produkter men katalog-designen
  // är fortfarande orörd → erbjud att bygga hela katalogen i ett ångerbart svep
  // (generate_catalog → designExistingCatalog, samma kort/Ångra som allt annat).
  // Läggs först (rubrik-erbjudandet) och ersätter det mjukare "välj en mall"-
  // tipset (check 3) så Kaisa inte tjatar dubbelt. designTouched återanvänds där.
  const designTouched =
    (documentStyles.fontFamily && documentStyles.fontFamily !== 'Arial') ||
    (documentStyles.headerFontFamily && documentStyles.headerFontFamily !== 'Arial') ||
    (documentStyles.catalogBgColor && documentStyles.catalogBgColor.toLowerCase() !== '#ffffff');
  const hasProducts = rows.some((r) => !r.hidden && (r.cells || []).some((cell) => String(cell ?? '').trim()));
  const offerConductor = hasProducts && !documentStyles.templateId && !designTouched;
  if (offerConductor) {
    actionable.push({
      id: `proact_${++_pid}`,
      action: { type: 'generate_catalog', vibe: '' },
      summary: t('assistantOfferBuildCatalog'),
      confidence: 0.7,
    });
  }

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
  // designTouched beräknas överst (återanvänds av dirigent-erbjudandet). Hoppa
  // över tipset när vi redan erbjudit hela bygget.
  if (!offerConductor && !documentStyles.templateId && !designTouched) {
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

  // 6. Renhet: helt tomma rader (alla celler blanka). Importerad data samlar
  // ofta på sig sådana — de blir spökluckor i katalogen. EXEKVERBART: att ta
  // bort tomma rader är otvetydigt säkert + ångerbart (composite-snapshoten
  // täcker tabellen), så det får en fix-knapp (Genomför/Avfärda), inte bara
  // ett tips. Bara icke-dolda rader.
  const emptyRowIds = rows
    .filter((r) => !r.hidden && (r.cells || []).every((c) => !String(c ?? '').trim()))
    .map((r) => r.id);
  if (emptyRowIds.length) {
    actionable.push({
      id: `proact_${++_pid}`,
      action: { type: 'remove_rows', rowIds: emptyRowIds },
      summary: t(emptyRowIds.length === 1 ? 'assistantTipEmptyRowsOne' : 'assistantTipEmptyRows', emptyRowIds.length),
      confidence: 0.9,
    });
  }

  // 7. Renhet: exakta dubblettrader (alla celler identiska). Vilken förekomst
  // som ska behållas är användarens omdöme (två rader kan vara en avsiktlig
  // variant), så vi PEKAR (tips → tabellen) i stället för att tömma tyst.
  // Räknar antalet överflödiga rader (alla utom första förekomsten); tomma
  // rader räknas i check 6, inte här.
  if (rows.length > 1) {
    const seen = new Set();
    let dupes = 0;
    for (const r of rows) {
      if (r.hidden) continue;
      const cells = (r.cells || []).map((c) => String(c ?? '').trim());
      if (cells.every((c) => !c)) continue;
      const sig = cells.join('');
      if (seen.has(sig)) dupes += 1;
      else seen.add(sig);
    }
    if (dupes) {
      tips.push({
        text: t(dupes === 1 ? 'assistantTipDuplicateRowsOne' : 'assistantTipDuplicateRows', dupes),
        target: 'add-row',
      });
    }
  }

  // 8. Kolumntyp: en kolumn vars VÄRDEN ser ut som priser men som inte är satt
  // som pris-kolumn → priserna formateras/sorteras inte som pengar. Content-
  // baserat (som check 5): triggar BARA när INGEN priskolumn alls känns igen på
  // namn (namn-detektionen missade en udda-namngiven priskolumn) OCH värdena är
  // övervägande monetära MED ett monetärt tecken (valuta eller decimal) — så en
  // ren heltalskolumn (antal/år/id) aldrig flaggas som pris. EXEKVERBART: sätt
  // typ = price via publika updateHeaderType (samma som typmenyn), ångerbart.
  const hasPriceCol = headers.some((h) => isPriceHeader(h));
  if (!hasPriceCol && rows.length >= 3) {
    const nameIdx = nameColumnIndex(headers);
    const CUR_RE = /(kr|sek|:-|€|\$|£|usd|eur)/i;
    const analyzeMoney = (raw) => {
      const hadCur = CUR_RE.test(raw);
      const hasDec = /[.,]\d{1,2}\s*(kr|sek|:-|€|\$|£|usd|eur)?\s*$/i.test(raw);
      const digits = raw.replace(CUR_RE, '').replace(/[\s.,:-]/g, '');
      return { isNum: /^\d+$/.test(digits), hadCur, hasDec, intLen: digits.length };
    };
    const normCurrency = (c) => {
      const s = String(c).toLowerCase();
      if (s === '€' || s === 'eur') return '€';
      if (s === '$' || s === 'usd') return '$';
      if (s === '£') return '£';
      return 'kr';
    };
    let best = null;
    headers.forEach((h, ci) => {
      if (ci === nameIdx || h.hidden) return;
      if (['price', 'image', 'image-library', 'category'].includes(h.type)) return;
      if (SKU_PATTERNS.test((h.name || '').trim())) return;
      if (isCategoryHeader(h) || isCategoryRole(h.role)) return;
      const vals = rows.map((r) => String(r.cells[ci] ?? '').trim()).filter(Boolean);
      if (vals.length < 3) return;
      const money = vals.filter((v) => {
        const a = analyzeMoney(v);
        return a.isNum && a.intLen >= 1 && a.intLen < 7; // <7 → ej EAN/GTIN/id-lika
      });
      const share = money.length / vals.length;
      // Monetärt tecken (valuta ELLER decimal) i minst några värden — annars är
      // det lika gärna antal/år och vi gissar inte pris på rena heltal.
      const monetarySignal = money.some((v) => { const a = analyzeMoney(v); return a.hadCur || a.hasDec; });
      if (share >= 0.7 && monetarySignal && new Set(vals).size >= 2 && (!best || share > best.share)) {
        const curTok = (vals.find((v) => CUR_RE.test(v)) || '').match(CUR_RE);
        best = { ci, name: h.name, share, currency: curTok ? normCurrency(curTok[1]) : 'kr' };
      }
    });
    if (best) {
      actionable.push({
        id: `proact_${++_pid}`,
        action: { type: 'set_column_type', colIndex: best.ci, colType: 'price', meta: { currency: best.currency } },
        summary: t('assistantTipPriceColumn', best.name),
        confidence: 0.85,
      });
    }
  }

  return { actionable, tips };
}
