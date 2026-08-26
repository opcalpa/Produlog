import { useState, useEffect, useCallback } from 'react';
import { useT } from '../../i18n/useI18n';
import { readIngestSnapshot, restoreIngestSnapshot, clearIngestSnapshot } from '../../lib/ingestSnapshot';
import { trackActivation, FUNNEL } from '../../lib/activation';

// "Inläst från <host> · Ångra inläsningen" — den KVARSTÅENDE vägen tillbaka.
//
// Varför inte bara toasten: den lever 12 sekunder. Frågan användaren faktiskt
// ställer sig — "blev det här bra?" — tar längre tid än så, och 2026-08-26
// mättes kostnaden live i en investerardemo: gästen hann se att inläsningen var
// dålig långt efter att toasten försvunnit, och hade då ingen väg tillbaka alls.
// Affordansen ligger därför kvar så länge det finns en snapshot att gå tillbaka
// till (ett dygn), och försvinner i samma sekund som den används eller stängs.
//
// Komponenten äger inget tillstånd av egen kraft: snapshotten på disk ÄR
// tillståndet. Det gör att den överlever en omladdning — vilket är hela poängen,
// eftersom gästens import också gör det.
export default function IngestUndoBar({ onDone, dark = false }) {
  const t = useT();
  const [snap, setSnap] = useState(() => readIngestSnapshot());
  const [busy, setBusy] = useState(false);

  // En inläsning som sker medan baren redan är monterad ska dyka upp här.
  // localStorage-eventet täcker bara ANDRA flikar, så vi lyssnar också på vårt
  // eget interna event (samma flik) — utan det syns baren först vid nästa render.
  useEffect(() => {
    const refresh = () => setSnap(readIngestSnapshot());
    window.addEventListener('storage', refresh);
    window.addEventListener('produlog-ingest-snapshot', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('produlog-ingest-snapshot', refresh);
    };
  }, []);

  const undo = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const receipt = await restoreIngestSnapshot(snap);
      trackActivation(FUNNEL.INGEST_UNDO, {
        kind: snap?.kind || null,
        host: snap?.host || null,
        secondsSinceImport: snap?.at ? Math.round((Date.now() - snap.at) / 1000) : null,
        reseeded: !!receipt.reseeded,
        leftGuestBrand: !!receipt.leftGuestBrand,
      });
      setSnap(null);
      // Ångringen bytte UTRYMME i stället för att skriva tillbaka slices —
      // stores läser sina nycklar vid modulstart, så bara en omladdning kan
      // visa demot igen. (Samma väg som varumärkesväljaren redan använder.)
      if (receipt.needsReload) { window.location.reload(); return; }
      onDone?.(receipt);
    } finally {
      setBusy(false);
    }
  }, [snap, busy, onDone]);

  if (!snap) return null;

  const fg = dark ? '#fafaf7' : 'var(--fg, #fff)';
  const dim = dark ? '#8a8a80' : 'var(--fg-2, #ccc)';
  const accent = dark ? '#d4ed1f' : 'var(--accent, #8b8bff)';

  return (
    <span className="flex items-center gap-2 min-w-0" style={{ fontSize: 11, color: dim }}>
      <span className="truncate hidden sm:inline" style={{ color: fg }}>
        {snap.host ? t('ingestReadFromHost', snap.host) : t('ingestUndoAll')}
      </span>
      <button
        onClick={undo}
        disabled={busy}
        className="pl-mono"
        style={{
          background: 'none', border: 'none', padding: 0, fontSize: 11, fontWeight: 700,
          color: accent, cursor: busy ? 'wait' : 'pointer', whiteSpace: 'nowrap',
        }}
      >
        {t('ingestUndoAll')}
      </button>
      <button
        onClick={() => { clearIngestSnapshot(); setSnap(null); }}
        aria-label="×"
        style={{ background: 'none', border: 'none', padding: 0, color: dim, cursor: 'pointer', fontSize: 14, lineHeight: 1 }}
      >
        ×
      </button>
    </span>
  );
}
