import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import { trackActivation, ACTIVATION } from '../../lib/activation';

// Empty-account activation ladder. Closes the gap between the polished /demo and
// a fresh own account (Cowork R6 / Vanessa review — the biggest remaining
// pay-will blocker). Three steps, each derived from REAL store state so it ticks
// itself off as the user does the work, and the whole card disappears once all
// three are done. Dismissable for users who'd rather not be nudged.
const DISMISS_KEY = 'pl-activation-dismissed';
const FIRED_KEY = 'pl-activation-fired';

function countImages(folders) {
  let n = 0;
  for (const f of folders || []) {
    n += (f.images?.length || 0);
    if (f.children?.length) n += countImages(f.children);
  }
  return n;
}

export default function ActivationChecklist() {
  const navigate = useNavigate();
  const brandName = useProfileStore((s) => s.brandName);
  const seasonTitle = useProfileStore((s) => s.seasonTitle);
  const folders = useImageStore((s) => s.folders);

  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
  });

  // Fire an activation_checklist_step event the first time each step flips to
  // done — once per step per device (localStorage-tracked), so the funnel sees
  // the ladder's real completion rate without duplicate events on re-render.
  useEffect(() => {
    const doneKeys = [];
    if (brandName && brandName.trim()) doneKeys.push('brand');
    if (countImages(folders) > 0) doneKeys.push('photos');
    if (seasonTitle && seasonTitle.trim()) doneKeys.push('collection');
    let fired;
    try { fired = new Set(JSON.parse(localStorage.getItem(FIRED_KEY) || '[]')); } catch { fired = new Set(); }
    let changed = false;
    for (const key of doneKeys) {
      if (!fired.has(key)) { trackActivation(ACTIVATION.CHECKLIST_STEP, { step: key }); fired.add(key); changed = true; }
    }
    if (changed) { try { localStorage.setItem(FIRED_KEY, JSON.stringify([...fired])); } catch { /* ignore */ } }
  }, [brandName, seasonTitle, folders]);

  const steps = [
    {
      key: 'brand',
      label: 'Name your brand',
      hint: 'Give your catalog a brand identity',
      done: !!brandName && brandName.trim() !== '',
      go: () => navigate('/profile'),
    },
    {
      key: 'photos',
      label: 'Upload product photos',
      hint: 'Real photos are what make a catalog sell',
      done: countImages(folders) > 0,
      go: () => navigate('/images'),
    },
    {
      key: 'collection',
      label: 'Set up your collection page',
      hint: 'The cover story that opens your catalog',
      done: !!seasonTitle && seasonTitle.trim() !== '',
      go: () => navigate('/catalog'),
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;

  // Hide once everything's done (or the user dismissed it).
  if (dismissed || doneCount === steps.length) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage blocked */ }
    setDismissed(true);
  };

  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <div
      style={{
        margin: '16px 16px 20px',
        border: '1px solid var(--rule-2, #2a2a2e)',
        borderRadius: 12,
        background: 'var(--bg-2, #141416)',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px 10px' }}>
        <div>
          <div className="pl-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg)' }}>
            Make your catalog demo-ready
          </div>
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 3 }}>
            {doneCount} of {steps.length} done
          </div>
        </div>
        <button
          onClick={dismiss}
          title="Dismiss"
          style={{ width: 26, height: 26, borderRadius: 6, border: 0, background: 'transparent', color: 'var(--fg-3)', cursor: 'pointer', fontSize: 13 }}
        >
          ✕
        </button>
      </div>

      {/* Progress bar */}
      <div style={{ height: 4, background: 'var(--rule, #26262a)', margin: '0 18px', borderRadius: 3 }}>
        <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent, #b6ff3a)', borderRadius: 3, transition: 'width 0.3s' }} />
      </div>

      <div style={{ padding: '10px 12px 14px' }}>
        {steps.map((s, i) => (
          <div
            key={s.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '9px 8px',
              borderRadius: 8,
              opacity: s.done ? 0.6 : 1,
            }}
          >
            <span
              style={{
                flex: '0 0 auto',
                width: 22,
                height: 22,
                borderRadius: '50%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 700,
                background: s.done ? 'var(--accent, #b6ff3a)' : 'transparent',
                color: s.done ? 'var(--accent-fg, #0b0b0c)' : 'var(--fg-2, #c9c9cf)',
                border: s.done ? 'none' : '1.5px solid var(--rule-2, #3a3a40)',
              }}
            >
              {s.done ? '✓' : i + 1}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--fg)', textDecoration: s.done ? 'line-through' : 'none' }}>
                {s.label}
              </div>
              <div style={{ fontSize: 11, color: 'var(--fg-3)' }}>{s.hint}</div>
            </div>
            {s.done ? (
              <span className="pl-mono" style={{ flex: '0 0 auto', fontSize: 10, color: 'var(--accent, #b6ff3a)' }}>Done</span>
            ) : (
              <button
                onClick={s.go}
                style={{
                  flex: '0 0 auto',
                  height: 30,
                  padding: '0 14px',
                  borderRadius: 7,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: 'var(--accent, #b6ff3a)',
                  color: 'var(--accent-fg, #0b0b0c)',
                  border: 'none',
                }}
              >
                Do it
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
