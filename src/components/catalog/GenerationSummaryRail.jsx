import useGenerationStore from '../../store/useGenerationStore';

// First slice of the review-rail / curation vision: after "generate from a
// spreadsheet", the catalog editor shows what the conductor decided (template,
// grouping, image roles, column types) with the reason for each on hover, so
// the generation is transparent rather than magic. Dismissible. The fuller
// accept / swap / regenerate-section interactions come later.
export default function GenerationSummaryRail() {
  const decisions = useGenerationStore((s) => s.decisions);
  const clear = useGenerationStore((s) => s.clearDecisions);

  if (!decisions || decisions.length === 0) return null;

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
