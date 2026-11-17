// llmRoute.js — Kaisas fil 2 (Fas 1): klientadaptern mot agent-route-edge-fn.
//
// Anropas BARA när deterministiska commandRules inte gav något och användaren
// är inloggad (verify_jwt kräver riktig session — gäster får aldrig kosta
// credits). Svaret översätts till SAMMA kuvertform som routern använder och
// vaktas mot LIVE-state: templateId måste finnas i CATALOG_TEMPLATES, rowId i
// tabellen, columnId → colIndex, target i TOUR_TARGETS. Server-siden kör egna
// vakter (prompt.js normalizeProposals) — det här är bältet OCH hängslena.

import { supabase } from '../lib/supabase';
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { TOUR_TARGETS, currentRoute, targetsForRoute } from '../components/layout/tourTargets';
import { buildAgentContext } from './agentContext';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export async function hasAiSession() {
  try {
    const { data } = await supabase.auth.getSession();
    return !!data?.session?.access_token;
  } catch {
    return false;
  }
}

let _lid = 0;

// LLM-svar → klientens kuvert (samma form som routeCommand-förslagen).
function toEnvelope(p, context) {
  const colIndex = p.columnId
    ? context.headers.findIndex((h) => h.id === p.columnId)
    : -1;
  const candidates = (p.candidateRowIds || [])
    .map((rowId) => {
      const prod = context.products.find((x) => x.rowId === rowId);
      return prod ? { rowId, label: prod.name } : null;
    })
    .filter(Boolean);
  const base = {
    id: `llm_${++_lid}`,
    summary: p.summary,
    confidence: p.confidence,
    reason: p.reason || null,
    ...(candidates.length > 1 ? { candidates, matchConfidence: 0.55 } : {}),
  };
  switch (p.type) {
    case 'set_template': {
      if (!CATALOG_TEMPLATES.some((t) => t.id === p.templateId)) return null;
      // Redan aktiv mall → ärligt svar i stället för ett förslag som inte
      // ändrar något ("gör den mer premium" på en katalog som redan kör
      // Luxury Noir, cowork R3 fynd 7b). Samma svar som regeltabellen ger.
      if (p.templateId === context.documentStyles?.templateId) {
        const tplName = CATALOG_TEMPLATES.find((t) => t.id === p.templateId)?.name || p.templateId;
        return { ...base, action: { type: 'answer', key: 'assistantAlreadyTemplate', values: [tplName] } };
      }
      return { ...base, action: { type: 'set_template', templateId: p.templateId } };
    }
    case 'set_document_style':
      if (!p.patch) return null;
      return { ...base, action: { type: 'set_document_style', patch: p.patch } };
    case 'update_product': {
      const rowId = p.rowId || candidates[0]?.rowId;
      if (!rowId || colIndex < 0) return null;
      if (!context.products.some((x) => x.rowId === rowId)) return null;
      return {
        ...base,
        action: {
          type: 'update_product', rowId, colIndex,
          value: p.value, columnName: context.headers[colIndex].name,
        },
      };
    }
    case 'add_product':
      // value = pris användaren angav i kommandot (skrivs till priskolumnen).
      return { ...base, action: { type: 'add_product', name: p.name, value: p.value || '' } };
    case 'hide_product': {
      const rowId = p.rowId || candidates[0]?.rowId;
      if (!rowId || !context.products.some((x) => x.rowId === rowId)) return null;
      return { ...base, action: { type: 'hide_product', rowId, productName: p.summary } };
    }
    case 'rename_column':
      if (colIndex < 0 || !p.name) return null;
      return { ...base, action: { type: 'rename_column', colIndex, name: p.name, oldName: context.headers[colIndex].name } };
    case 'set_column_role':
      if (colIndex < 0) return null;
      return { ...base, action: { type: 'set_column_role', colIndex, role: 'category-1', columnName: context.headers[colIndex].name } };
    case 'export_catalog':
      return { ...base, action: { type: 'export_catalog', format: p.format } };
    case 'show_me':
      if (!TOUR_TARGETS[p.target]) return null;
      return { ...base, action: { type: 'show_me', target: p.target, text: p.text } };
    case 'answer':
      return { ...base, action: { type: 'answer' }, summary: p.text || p.summary };
    case 'unknown':
      return { ...base, action: { type: 'unknown', rawText: '', reason: p.reason } };
    default:
      return null;
  }
}

/**
 * llmRouteCommand(text, lang) → { proposals } | { userError } | { error }.
 * userError = USER_FACING_-meddelande som kan visas ordagrant i panelen.
 */
export async function llmRouteCommand(text, lang) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { error: 'LOGIN_REQUIRED' };

  const context = buildAgentContext();
  const body = {
    text,
    lang,
    context: {
      templates: CATALOG_TEMPLATES.map((t) => ({ id: t.id, name: t.name })),
      headers: context.headers,
      products: context.products,
      documentStyles: context.documentStyles,
      // Utan indexen blev nameColumn/priceColumn null i prompten och
      // modellen sa "nameColumn är tomma" rakt mot användaren (cowork R6
      // fynd 1) — plocklistan här är en ANDRA bild av kontexten; håll den
      // i synk med buildAgentContext.
      nameColIndex: context.nameColIndex,
      priceColIndex: context.priceColIndex,
      // Kort `kaisa-knowledge-from-registry`: sidan hon står på och registrets
      // ställen (id · label · vad den gör) på det användarens språk. Prompten
      // har ingen egen lista längre; det här ÄR listan.
      route: currentRoute(),
      targets: targetsForRoute(currentRoute(), lang),
    },
  };

  const res = await fetch(`${SUPABASE_URL}/functions/v1/agent-route`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(payload?.error || '');
    const m = msg.match(/^USER_FACING_[A-Z]+:\s*(.*)$/);
    if (m) return { userError: m[1] };
    return { error: msg || `agent-route ${res.status}` };
  }
  const proposals = (payload.proposals || [])
    .map((p) => toEnvelope(p, context))
    .filter(Boolean);
  return { proposals };
}
