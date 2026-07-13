import { useState } from 'react';
import useGenerationStore from '../../store/useGenerationStore';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { refineVibeDesign, specToDocumentStyles, columnSummary } from '../../lib/vibeRefine';

// First slice of the review-rail / curation vision: after "generate from a
// spreadsheet", the catalog editor shows what the conductor decided (template,
// grouping, image roles, column types) with the reason for each on hover, so
// the generation is transparent rather than magic. An opt-in "Refine with AI"
// action sits alongside — ONE bounded server-side call that nudges the design
// toward the vibe (base generation stays 0 credits). Dismissible.
export default function GenerationSummaryRail() {
  const decisions = useGenerationStore((s) => s.decisions);
  const vibe = useGenerationStore((s) => s.vibe);
  const clear = useGenerationStore((s) => s.clearDecisions);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok } | { text }

  if (!decisions || decisions.length === 0) return null;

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
        ✦ Generated for you
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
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
            <span className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{d.label}</span>
            <span style={{ color: 'var(--fg)' }}>{d.value}</span>
          </span>
        ))}
      </div>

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
          {busy ? 'Refining…' : '✦ Refine with AI'}
        </button>
      )}
      <button
        onClick={clear}
        className="pl-mono pl-caps"
        style={{ fontSize: 9, color: 'var(--fg-3)', background: 'transparent', border: '1px solid var(--rule-2)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        Got it ✕
      </button>
    </div>
  );
}
