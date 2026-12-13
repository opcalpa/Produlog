import { useState } from 'react';
import useGenerationStore from '../../store/useGenerationStore';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useAssistantStore from '../../store/useAssistantStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { refineVibeDesign, specToDocumentStyles, columnSummary } from '../../lib/vibeRefine';
import { useT, useLang } from '../../i18n/useI18n';
import { decisionText } from '../../agent/decisionText';
import { claimGuardsActiveSpace } from '../../lib/guestClaim';

// Turn folder-ingest gaps into concrete, CLICKABLE Kaisa follow-ups ("request
// afterward"): one message per gap, each with a "Show me" target that jumps to
// the place to fix it (table for prices, image library for unlinked images).
function gapMessages(gaps) {
  const msgs = [{ role: 'assistant', text: 'Här är vad som saknas för en helt färdig katalog:' }];
  for (const g of gaps) {
    if (g.kind === 'missing-price') {
      msgs.push({ role: 'assistant', text: 'Priser saknas — öppna tabellen och lägg till en priskolumn eller fyll i priscellerna.', showTarget: 'add-row' });
    } else if (g.kind === 'unmatched-image') {
      msgs.push({ role: 'assistant', text: `${g.refs?.length || 'Några'} bild(er) är inte kopplade till en produkt — tagga dem i bildbiblioteket, eller döp om filerna så de innehåller produktens SKU.`, showTarget: 'images' });
    } else if (g.kind === 'unparsed-file') {
      msgs.push({ role: 'assistant', text: `${g.refs?.length || 'Några'} fil(er) kunde jag inte tolka (t.ex. PDF) — lägg in den infon manuellt så länge (AI-tolkning av dokument är på väg).` });
    } else {
      msgs.push({ role: 'assistant', text: g.hint });
    }
  }
  return msgs;
}

// First slice of the review-rail / curation vision: after "generate from a
// spreadsheet", the catalog editor shows what the conductor decided (template,
// grouping, image roles, column types) with the reason for each on hover, so
// the generation is transparent rather than magic. An opt-in "Refine with AI"
// action sits alongside — ONE bounded server-side call that nudges the design
// toward the vibe (base generation stays 0 credits). Dismissible.
export default function GenerationSummaryRail() {
  const decisions = useGenerationStore((s) => s.decisions);
  const gaps = useGenerationStore((s) => s.gaps);
  const vibe = useGenerationStore((s) => s.vibe);
  const clear = useGenerationStore((s) => s.clearDecisions);
  const isGuest = useWorkspaceStore((s) => s.isGuest);

  const t = useT();
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok } | { text }

  const hasDecisions = decisions && decisions.length > 0;
  const hasGaps = gaps && gaps.length > 0;
  if (!hasDecisions && !hasGaps) return null;

  // "Fix with Kaisa" — open the assistant and hand it the ingest gaps as a
  // concrete follow-up list (the deterministic "request afterward" loop).
  const fixWithKaisa = () => {
    const a = useAssistantStore.getState();
    a.setOpen(true);
    for (const m of gapMessages(gaps)) a.addMessage(m);
  };

  const refine = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const styles = useCatalogPageStore.getState().documentStyles;
    const { headers, rows } = useTableStore.getState();
    const columns = columnSummary(headers, rows);
    const r = await refineVibeDesign({ vibe, columns, styles, lang: 'en' });
    setBusy(false);
    if (r.spec) {
      const patch = specToDocumentStyles(r.spec);
      if (patch) useCatalogPageStore.getState().setDocumentStyle(patch);
      setMsg({ ok: true });
    } else if (r.userError) {
      setMsg({ text: r.userError });
    } else if (r.error === 'LOGIN_REQUIRED') {
      setMsg({ text: 'Log in to use AI refinement.' });
    } else {
      setMsg({ text: 'Could not refine right now.' });
    }
  };

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0, overflowX: 'auto',
        padding: '8px 16px', background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)',
      }}
    >
      <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', whiteSpace: 'nowrap', flexShrink: 0 }}>
        {t('genDecGeneratedForYou')}
      </span>
      <div className="pl-scroll-x-hidden" style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
        {decisions.map((d) => (
          <span
            key={d.key}
            title={d.reason || ''}
            style={{
              display: 'inline-flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap',
              fontSize: 11, padding: '3px 9px', border: '1px solid var(--rule-2)',
              borderRadius: 6, background: 'var(--bg)', color: 'var(--fg-2)', cursor: 'default',
            }}
          >
            <span className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{decisionText(d, t, lang).label}</span>
            <span style={{ color: 'var(--fg)' }}>{decisionText(d, t, lang).value}</span>
          </span>
        ))}
        {/* Gaps — what the ingest could NOT resolve, shown so "request afterward"
            is visible at exactly the moment the catalog appears. Amber, distinct
            from the decision chips. */}
        {gaps.map((g, i) => (
          <span
            key={`gap_${i}`}
            title={g.hint}
            style={{
              display: 'inline-flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap',
              fontSize: 11, padding: '3px 9px', border: '1px solid #b7791f66',
              borderRadius: 6, background: '#b7791f18', color: '#b7791f', cursor: 'default',
            }}
          >
            <span className="pl-caps" style={{ fontSize: 9 }}>⚠ {g.hint}</span>
          </span>
        ))}
      </div>

      {/* Vad som händer vid omladdning, mätt i prod 2026-11-04: ett
          demovarumärke seedas om (ändringen försvinner), gästens EGEN butik
          ligger kvar 30 dagar. Raden sa "sparas inte" även för den egna
          butiken, och det var där den oftast syntes (raden kräver beslut,
          alltså en import). */}
      {isGuest && (
        <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          {t(claimGuardsActiveSpace() ? 'summaryGuestKeptLocal' : 'summaryDemoNotSaved')}
        </span>
      )}

      {hasGaps && (
        <button
          onClick={fixWithKaisa}
          className="pl-mono pl-caps"
          style={{ fontSize: 9, color: 'var(--accent)', background: 'transparent', border: '1px solid var(--accent)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          {t('summaryFixWithKaisa')}
        </button>
      )}

      {msg?.text && (
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', whiteSpace: 'nowrap', flexShrink: 0 }}>{msg.text}</span>
      )}
      {msg?.ok && (
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--accent)', whiteSpace: 'nowrap', flexShrink: 0 }}>✓ refined</span>
      )}

      {/* Opt-in AI refinement — only when a vibe was given (deterministic base
          otherwise). Off by default; one bounded server-side call. */}
      {vibe && !msg?.ok && (
        <button
          onClick={refine}
          disabled={busy}
          className="pl-mono pl-caps"
          style={{ fontSize: 9, color: 'var(--accent)', background: 'transparent', border: '1px solid var(--accent)', borderRadius: 6, padding: '4px 10px', cursor: busy ? 'default' : 'pointer', whiteSpace: 'nowrap', flexShrink: 0, opacity: busy ? 0.6 : 1 }}
        >
          {busy ? t('summaryRefining') : t('summaryRefineWithAI')}
        </button>
      )}
      <button
        onClick={clear}
        className="pl-mono pl-caps"
        style={{ fontSize: 9, color: 'var(--fg-3)', background: 'transparent', border: '1px solid var(--rule-2)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        {t('summaryGotIt')}
      </button>
    </div>
  );
}
