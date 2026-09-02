import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { defaultRows } from '../../data/sampleData';
import { useT } from '../../i18n/useI18n';

// "Start from an example" — the empty-account door that closes the gap between
// the polished /demo and a fresh own account (which boots with an imageless
// placeholder table — the "grey placeholder cards"). One click instantiates a
// FINISHED, premium demo catalog (imagery + cover + template) into the user's
// OWN workspace, where it persists and is fully editable. Sits alongside the
// "start blank" and "generate from a spreadsheet" doors as an equal choice.
//
// Shown ONLY on a pristine account so it can never overwrite real work: a fresh
// store holds the very `defaultRows` reference, so `rows === defaultRows` is a
// zero-cost, reliable "unworked" signal — any edit swaps the array. Guarded
// further by an empty brand name and an empty image library.

function countImages(folders) {
  let n = 0;
  for (const f of folders || []) {
    n += (f.images?.length || 0);
    if (f.children?.length) n += countImages(f.children);
  }
  return n;
}

// `suppressed`: tomvyn (0 rader) tillhör EmptyTableOnramp ensam sedan
// wow-empty-state-single-door — kortet var ett av fyra staplade system där.
// Det slutar alltså vara ETT EGET KORT på den ytan, men försvinner inte:
// onrampens textlänk "börja från ett exempel" fäller upp det, med
// varumärkesvalen i behåll. På alla andra ytor (t.ex. ett färskt konto som
// bootar med defaultRows, där rows.length > 0) är det oförändrat.
export default function SampleStarterCard({ suppressed = false }) {
  const navigate = useNavigate();
  const t = useT();
  const rows = useTableStore((s) => s.rows);
  const folders = useImageStore((s) => s.folders);
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  const loadSampleIntoWorkspace = useWorkspaceStore((s) => s.loadSampleIntoWorkspace);

  const [brands, setBrands] = useState([]);
  const [busy, setBusy] = useState(false);

  // Lazy-load the light brand index so the (heavy) seed data never lands in the
  // main bundle — same code-split intent as enterGuestMode's dynamic import.
  useEffect(() => {
    let alive = true;
    import('../../data/demoSeeds').then((m) => { if (alive) setBrands(m.BRAND_INDEX || []); });
    return () => { alive = false; };
  }, []);

  // Show only when there's no real PRODUCT data yet (nothing to overwrite) and
  // no uploaded images. Covers a fresh account (which boots holding the very
  // `defaultRows` reference — a zero-cost "unworked" signal) AND a new, still-
  // empty brand (0-row custom schema). Brand name is intentionally NOT required:
  // loadSeedProfile preserves a name the user already set, so offering the
  // sample on a named-but-empty brand stays non-destructive.
  const hasProductData = rows.some((r) => (r.cells || []).some((c) => (c || '').trim() !== ''));
  const pristine = !isGuest
    && countImages(folders) === 0
    && (rows === defaultRows || !hasProductData);

  if (!pristine || suppressed) return null;

  const start = async (sampleId) => {
    if (busy) return;
    setBusy(true);
    try {
      await loadSampleIntoWorkspace(sampleId);
      navigate('/catalog');
    } catch {
      setBusy(false); // stay put on failure so the user can retry
    }
  };

  return (
    <div
      style={{
        margin: '16px 16px 8px',
        border: '1px solid var(--accent, #b6ff3a)',
        borderRadius: 12,
        background: 'var(--bg-2, #141416)',
        overflow: 'hidden',
      }}
    >
      <div style={{ padding: '16px 18px 14px' }}>
        <div className="pl-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--fg)' }}>
          {t('sampleStarterTitle')}
        </div>
        <div style={{ fontSize: 13, color: 'var(--fg-2)', marginTop: 5, lineHeight: 1.55, maxWidth: 560 }}>
          {t('sampleStarterBody')}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <button
            onClick={() => start(undefined)}
            disabled={busy}
            style={{
              height: 34,
              padding: '0 16px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              cursor: busy ? 'default' : 'pointer',
              opacity: busy ? 0.6 : 1,
              background: 'var(--accent, #b6ff3a)',
              color: 'var(--accent-fg, #0b0b0c)',
              border: 'none',
            }}
          >
            {busy ? t('sampleStarterLoading') : `${t('sampleStarterCta')} →`}
          </button>

          {brands.length > 1 && (
            <>
              <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginLeft: 4 }}>
                {t('sampleStarterPick')}
              </span>
              {brands.map((b) => (
                <button
                  key={b.id}
                  onClick={() => start(b.id)}
                  disabled={busy}
                  title={b.blurb || b.label}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    height: 30,
                    padding: '0 11px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: busy ? 'default' : 'pointer',
                    background: 'var(--bg-3, #1c1c20)',
                    color: 'var(--fg, #eaeaef)',
                    border: '1px solid var(--rule-2, #2a2a2e)',
                  }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: b.accent || 'var(--accent)', flex: '0 0 auto' }} />
                  {b.label}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
