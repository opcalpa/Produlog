import { useState, useEffect, useRef, useCallback } from 'react';
import { useT } from '../../i18n/useI18n';
import { classifyDrop, urlFromText } from '../../lib/classifyDrop';
import { isIngestableDrag } from '../../lib/dragTypes';
import { runIngestIntent, restoreDesignSnapshot, ingestReceipt } from '../../lib/brandIngest';
import { readIngestSnapshot, restoreIngestSnapshot } from '../../lib/ingestSnapshot';
import { trackActivation, FUNNEL } from '../../lib/activation';
import useGuestModal from '../../store/useGuestModal';
import InterpretationPanel from './InterpretationPanel';
import useTableStore from '../../store/useTableStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { needsTargetChoice, targetOptions, INGEST_MODES } from '../../lib/ingestTarget';

/* BrandIngestOverlay — the global "drop → detect → confirm → apply" layer.

   Two independent surfaces:
   1. A drag HINT overlay (pointer-events:none, pure visual) shown while a file/
      link is dragged over the app. Because it never captures pointer events, the
      5 existing drop zones (Kaisa, image library, design inspector, column
      uploader, onboarding) keep working untouched.
   2. A confirm DIALOG (a real modal) that asks Calle's "Aha, this looks like…"
      question and routes the chosen intent through brandIngest → existing store
      actions.

   Window-level listeners own the logic. On drop we bow out when a specific zone
   already handled it (`e.defaultPrevented`), so this only acts on drops that
   would otherwise do nothing. */

const INTENT_META = {
  ingestBoth: { label: 'intentBoth', desc: 'intentBothDesc' },
  replaceTable: { label: 'intentReplaceTable', desc: 'intentReplaceTableDesc' },
  addColumns: { label: 'intentAddColumns', desc: 'intentAddColumnsDesc' },
  applyDesign: { label: 'intentApplyDesign', desc: 'intentApplyDesignDesc' },
  addToLibrary: { label: 'intentAddToLibrary', desc: 'intentAddToLibraryDesc' },
  captureUrl: { label: 'intentCaptureUrl', desc: 'intentCaptureUrlDesc' },
  ingestProducts: { label: 'intentProducts', desc: 'intentProductsDesc' },
};

// Does this drag carry something we ingest (files or a link)?
//
// 🔑 Regeln bor i `lib/dragTypes` för att den måste hållas ihop med den som
// SÄTTER typerna. Den gamla varianten här sa ja till allt med `text/plain` —
// vilket ett internt fältdrag också sätter — så att möblera om ett kort tände
// tolkningsläget och kunde sluta i ett import-fel. Se dragTypes.js.
function dragHasPayload(e, internalDragActive) {
  return isIngestableDrag(e.dataTransfer, { internalDragActive });
}

export default function BrandIngestOverlay() {
  const t = useT();
  const [dragging, setDragging] = useState(false);
  const [dialog, setDialog] = useState(null);   // { cls, payload }
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);   // runIngestIntent result + { intent }
  const depth = useRef(0);
  const lastOver = useRef(0);
  // Började draget inne i appen? Ett släpp UTIFRÅN (fil från Finder, länk från
  // adressfältet, mapp) föregås aldrig av ett `dragstart` i vårt dokument.
  // Se dragTypes.js för varför den här spärren behövdes utöver märket.
  const internalDrag = useRef(false);

  const reset = useCallback(() => {
    depth.current = 0;
    internalDrag.current = false;
    setDragging(false);
  }, []);

  useEffect(() => {
    // Ett drag som STARTAR i appen tillhör användarens möblering, aldrig
    // importen. Capture-fas: flaggan måste vara satt innan något dragenter
    // hinner läsas, och innan ev. stopPropagation uppströms.
    const onDragStart = () => { internalDrag.current = true; };
    const onDragEnd = () => { internalDrag.current = false; };

    const onEnter = (e) => {
      if (!dragHasPayload(e, internalDrag.current)) return;
      lastOver.current = Date.now();
      depth.current += 1;
      setDragging(true);
    };
    const onLeave = () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const onOver = (e) => {
      lastOver.current = Date.now();
      // Allow drops on otherwise-inert areas of the app.
      if (dragHasPayload(e, internalDrag.current)) e.preventDefault();
    };
    // 🔑 RUTAN FÅR ALDRIG FASTNA (Calle 2026-11-16: "Drop to add to your
    // catalog" stod kvar över tabellen och gick inte att få bort). En yta som
    // själv tar emot släppet (bildcellen, biblioteket) kan stoppa händelsen
    // innan den når fönstret, och då kom varken drop eller sista dragleave hit.
    // Tre vakter som inte kan stoppas uppströms:
    // 1. drop och dragend i CAPTURE-fas släcker rutan (den riktiga hanteringen
    //    nedan körs ändå i bubbel-fas, och släcker också).
    // 2. dragover kommer var ~50 ms medan något dras över fönstret; uteblir den
    //    i 400 ms är draget slut eller utanför, och rutan släcks.
    // 3. Esc släcker den.
    const onDropCapture = () => { depth.current = 0; setDragging(false); };
    const onKey = (e) => { if (e.key === 'Escape') reset(); };
    const watchdog = setInterval(() => {
      if (depth.current > 0 && Date.now() - lastOver.current > 400) reset();
    }, 200);
    const onDrop = (e) => {
      // A specific zone (Kaisa / library / canvas) already took it → stay out.
      if (e.defaultPrevented) { reset(); return; }
      if (!dragHasPayload(e, internalDrag.current)) { reset(); return; }
      e.preventDefault();
      reset();
      const files = Array.from(e.dataTransfer.files || []);
      const text = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '';
      const cls = classifyDrop({ files, text });
      if (!cls.intents?.length) {
        setResult({ error: cls.kind === 'unknown' ? 'UNSUPPORTED_FILE' : 'EMPTY', intent: null });
        return;
      }
      setResult(null);
      setDialog({
        cls,
        payload: { file: files[0], files, url: cls.kind === 'url' ? cls.meta?.url : undefined },
      });
    };
    // Cmd/Ctrl+V anywhere that ISN'T a text field = the same ingest gesture as a
    // drop (Cowork fynd 3: pasting a URL was the natural move but nothing
    // listened). We bow out when the paste lands in an input/textarea/
    // contentEditable so fields keep their own paste, and only act on a pasted
    // file or a bare URL — never on ordinary copied text.
    const onPaste = (e) => {
      // A surface that took the paste itself (the custom studio puts a pasted picture
      // on the product, kort custom-paste-image) says so with preventDefault.
      if (e.defaultPrevented) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      const cd = e.clipboardData;
      if (!cd) return;
      const files = Array.from(cd.files || []);
      const raw = cd.getData('text/uri-list') || cd.getData('text/plain') || '';
      const url = urlFromText(raw);
      if (!files.length && !url) return;   // nothing ingestable (plain copied text)
      const cls = classifyDrop({ files, text: files.length ? '' : url });
      if (!cls.intents?.length) return;
      e.preventDefault();
      setResult(null);
      setDialog({
        cls,
        payload: { file: files[0], files, url: cls.kind === 'url' ? cls.meta?.url : undefined },
      });
    };
    // Samma valkort, öppnat från en KNAPP (Varumärke ▸ "Hämta från min
    // webbplats") i stället för en gest. Calle 2026-08-25 klistrade in sin
    // butik där och fick BARA loggan — ingen fråga, ingen stil, inga produkter
    // — och läste det som ett fel. Tre beteenden för samma "URL in" är den
    // sortens inkonsekvens som gör en produkt svår att lita på. Följer
    // konventionen från produlog:open-export.
    const onIngestUrl = (e) => {
      const url = urlFromText(e?.detail?.url || '');
      if (!url) return;
      const cls = classifyDrop({ files: [], text: url });
      if (!cls.intents?.length) return;
      setResult(null);
      setDialog({ cls, payload: { url } });
    };
    window.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('dragend', onDragEnd, true);
    window.addEventListener('drop', onDropCapture, true);
    window.addEventListener('dragend', onDropCapture, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    window.addEventListener('produlog:ingest-url', onIngestUrl);
    return () => {
      clearInterval(watchdog);
      window.removeEventListener('drop', onDropCapture, true);
      window.removeEventListener('dragend', onDropCapture, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('dragend', onDragEnd, true);
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('produlog:ingest-url', onIngestUrl);
    };
  }, [reset]);

  // VART produkterna ska landa, när användaren redan har några
  // (`ingest-replace-add-new-for-members`). Frågan ställs FÖRE körningen: allt
  // som skrivs är oåterkalleligt för den som inte hittar Ångra, och en
  // inloggad med 300 produkter fick tidigare tabellen utbytt utan ett ord.
  const [pendingToken, setPendingToken] = useState(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const run = useCallback(async (token, mode) => {
    if (!dialog) return;
    setPendingToken(null);
    setConfirmReplace(false);
    setRunning(true);
    const res = await runIngestIntent(token, dialog.cls, { ...dialog.payload, mode, source: dialog.payload?.source || 'ingest-overlay' });
    setRunning(false);
    setDialog(null);
    if (res.needLogin) {
      useGuestModal.getState().show({ reason: 'importQuota' });
      setResult({ needLogin: true, intent: token });
      return;
    }
    setResult({ ...res, intent: token });
  }, [dialog]);

  // Ett val som väljer läge om det behövs, annars kör direkt.
  const pick = useCallback((token) => {
    const rowCount = useTableStore.getState().rows.length;
    const isGuest = useWorkspaceStore.getState().isGuest;
    if (needsTargetChoice({ token, rowCount, isGuest })) setPendingToken(token);
    else run(token);
  }, [run]);

  const count = dialog?.cls?.meta?.files?.length || 0;
  const questionText = dialog ? t(dialog.cls.question, count) : '';
  const existingRows = typeof window !== 'undefined' ? useTableStore.getState().rows.length : 0;

  return (
    <>
      {/* 1. Drag hint — pure visual, never captures pointer events */}
      {dragging && !dialog && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 9998, pointerEvents: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(15,15,20,0.55)', backdropFilter: 'blur(2px)',
          }}
        >
          <div style={{
            border: '2px dashed var(--accent, #6366f1)', borderRadius: 18, padding: '34px 48px',
            background: 'var(--bg-2, #16161c)', color: 'var(--fg, #fff)', textAlign: 'center',
            boxShadow: '0 24px 80px rgba(0,0,0,0.45)', maxWidth: 460,
          }}>
            <div style={{ fontSize: 34, marginBottom: 10 }}>⤵</div>
            <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 6 }}>{t('ingestDropTitle')}</div>
            <div style={{ fontSize: 13, color: 'var(--fg-3, #9aa)' }}>{t('ingestDropHint')}</div>
          </div>
        </div>
      )}

      {/* 2. Confirm dialog */}
      {dialog && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)' }}
            onClick={() => !running && setDialog(null)} />
          <div style={{
            position: 'relative', width: 'min(460px, 92vw)', background: 'var(--bg-2, #16161c)',
            color: 'var(--fg, #fff)', border: '1px solid var(--rule, #333)', borderRadius: 16,
            padding: '22px 22px 18px', boxShadow: '0 24px 90px rgba(0,0,0,0.5)',
          }}>
            <div style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--fg-3, #9aa)', marginBottom: 6 }}>
              {dialog.cls.label}
            </div>
            <div style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.35, marginBottom: 16 }}>
              <span style={{ color: 'var(--accent, #8b8bff)' }}>{t('ingestAha')} </span>{questionText}
            </div>
            {pendingToken ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-ingest-target>
                <div style={{ fontSize: 13, color: 'var(--fg-2, #ccc)', marginBottom: 4, lineHeight: 1.5 }}>
                  {t('ingestModeQuestion', existingRows)}
                </div>
                {targetOptions({ rowCount: existingRows, canCreateBrand: false }).map((o) => {
                  const armed = o.mode === INGEST_MODES.REPLACE && confirmReplace;
                  return (
                    <button
                      key={o.mode}
                      data-ingest-mode={o.mode}
                      onClick={() => {
                        // Ersätt frågar EN gång till, och säger hur många rader
                        // som försvinner. Ett tal gör risken verklig; ett
                        // "är du säker?" gör den inte det.
                        if (o.mode === INGEST_MODES.REPLACE && !confirmReplace) { setConfirmReplace(true); return; }
                        run(pendingToken, o.mode);
                      }}
                      disabled={running}
                      style={{
                        textAlign: 'left', padding: '11px 13px', borderRadius: 11, cursor: running ? 'wait' : 'pointer',
                        background: o.primary ? 'var(--accent, #6366f1)' : 'transparent',
                        color: o.primary ? 'var(--bg, #0d0d12)' : (armed ? 'var(--bad, #ff6b6b)' : 'var(--fg, #fff)'),
                        border: '1px solid ' + (o.primary ? 'var(--accent, #6366f1)' : (armed ? 'var(--bad, #ff6b6b)' : 'var(--rule-2, #444)')),
                        opacity: running ? 0.6 : 1,
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{armed ? t('ingestModeReplaceArmed') : t(o.labelKey)}</div>
                      <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
                        {armed ? t(o.confirmKey, ...(o.confirmArgs || [])) : t(o.descKey)}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {dialog.cls.intents.map((it) => {
                const meta = INTENT_META[it.token] || { label: it.token, desc: it.token };
                return (
                  <button
                    key={it.token}
                    onClick={() => pick(it.token)}
                    disabled={running}
                    style={{
                      textAlign: 'left', padding: '11px 13px', borderRadius: 11, cursor: running ? 'wait' : 'pointer',
                      background: it.primary ? 'var(--accent, #6366f1)' : 'transparent',
                      color: it.primary ? 'var(--bg, #0d0d12)' : 'var(--fg, #fff)',
                      border: '1px solid ' + (it.primary ? 'var(--accent, #6366f1)' : 'var(--rule-2, #444)'),
                      opacity: running ? 0.6 : 1,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t(meta.label)}</div>
                    <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>{t(meta.desc)}</div>
                  </button>
                );
              })}
            </div>
            )}
            <button
              onClick={() => !running && (pendingToken ? (setPendingToken(null), setConfirmReplace(false)) : setDialog(null))}
              disabled={running}
              style={{
                marginTop: 12, width: '100%', padding: '8px', borderRadius: 9, cursor: 'pointer',
                background: 'transparent', color: 'var(--fg-3, #9aa)', border: 'none', fontSize: 13,
              }}
            >
              {running ? t('ingestBusy') : t('ingestCancel')}
            </button>
          </div>
        </div>
      )}

      {/* 3. Result toast */}
      {result && <ResultToast result={result} t={t} onClose={() => setResult(null)} />}
    </>
  );
}

function ResultToast({ result, t, onClose }) {
  const [undone, setUndone] = useState(false);
  const [undoneAll, setUndoneAll] = useState(null);
  // A design ingest silently rewrote typography + palette — give the user a real
  // way back before the toast fades. Keep that toast up longer (12s) than a
  // plain confirmation (6s) so "Undo style match" is actually reachable.
  const canUndoDesign = result.ok && !!result.undo
    && (result.kind === 'applyDesign' || result.kind === 'captureUrl' || result.kind === 'ingestBoth');
  // 🔑 HELA inläsningen, inte bara stilen. Produktbenet (importData) låg utanför
  // varje ångra-spår som fanns, så en ren `ingestProducts` hade ingen knapp alls
  // och en `ingestBoth` erbjöd bara halva vägen tillbaka. Snapshotten på disk är
  // sanningen om vad som går att ångra — den lever kvar efter att toasten
  // försvunnit (se IngestUndoBar), så knappen här är den SNABBA vägen, inte den
  // enda.
  const undoAllSnap = (result.ok && !undone && !undoneAll) ? readIngestSnapshot() : null;
  const canUndoAll = !!undoAllSnap;
  useEffect(() => {
    if (result.error || result.ok) {
      const id = setTimeout(onClose, (canUndoDesign || canUndoAll) && !undone && !undoneAll ? 12000 : 6000);
      return () => clearTimeout(id);
    }
  }, [result, onClose, canUndoDesign, canUndoAll, undone, undoneAll]);

  let msg = '';
  let tone = 'ok';
  if (undoneAll) { msg = undoneAll.imagesOmitted ? t('ingestUndoneAllNoImages') : t('ingestUndoneAll'); tone = 'ok'; }
  else if (undone) { msg = t('ingestUndoneDesign'); tone = 'ok'; }
  else if (result.needLogin) { msg = t('ingestNeedLogin'); tone = 'warn'; }
  else if (result.error) {
    tone = 'warn';
    const map = { UNSUPPORTED_FILE: 'ingestErrUnsupported', EMPTY: 'ingestErrEmpty', NO_PRODUCTS: 'ingestErrNoProducts', NOT_IMAGE: 'ingestErrNotImage', NO_DESIGN: 'ingestErrNoDesign' };
    msg = map[result.error] ? t(map[result.error]) : t('ingestErr', String(result.error));
  } else if (result.userError) { tone = 'warn'; msg = result.userError; }
  else if (result.ok) {
    // Delad formulering med Kaisa-chatten — se ingestReceipt.
    const { key, args } = ingestReceipt(result);
    if (key) msg = t(key, ...args);
    if (result.designNeedsLogin) msg = `${msg} ${t('ingestStyleNeedsLogin')}`.trim();
  // Loggan landade — säg det. En logotyp som tyst dyker upp på omslaget
  // är en ändring av hennes identitet, inte en detalj.
  if (result.logoApplied) msg = `${msg} ${t('ingestLogoAdded')}`.trim();
  }

  return (
    <div style={{ position: 'fixed', bottom: 22, left: '50%', transform: 'translateX(-50%)', zIndex: 10000, maxWidth: '92vw', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      {/* Tolkningen visas OVANFÖR kvittot, och bara när den faktiskt gjordes:
          kvittot säger vad som hände, panelen vad vi läste av. Ångrat resultat
          → ingen tolkning kvar att visa. */}
      {!undone && !undoneAll && result.ok && result.read && (
        <InterpretationPanel read={result.read} host={result.host} compact />
      )}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 12,
        background: 'var(--bg-2, #16161c)', color: 'var(--fg, #fff)',
        border: '1px solid ' + (tone === 'warn' ? 'var(--warn, #d9a441)' : 'var(--accent, #6366f1)'),
        boxShadow: '0 16px 50px rgba(0,0,0,0.4)', fontSize: 14,
      }}>
        <span>{tone === 'warn' ? '⚠' : '✓'}</span>
        <span>{msg}</span>
        {/* Hela inläsningen först: den är det användaren menar med "nej, ta bort
            det där". Stilmatchningen är det finkorniga valet och står kvar
            bredvid för den som VILL behålla produkterna men inte looken. */}
        {canUndoAll && (
          <button onClick={async () => {
            const receipt = await restoreIngestSnapshot(undoAllSnap);
            if (receipt.ok) {
              trackActivation(FUNNEL.INGEST_UNDO, {
                kind: undoAllSnap?.kind || null,
                host: undoAllSnap?.host || null,
                secondsSinceImport: undoAllSnap?.at ? Math.round((Date.now() - undoAllSnap.at) / 1000) : null,
                reseeded: !!receipt.reseeded,
              });
              setUndoneAll(receipt);
            }
          }}
            style={{ background: 'none', border: 'none', color: 'var(--accent, #8b8bff)', cursor: 'pointer', fontWeight: 700, whiteSpace: 'nowrap' }}>
            {t('ingestUndoAll')}
          </button>
        )}
        {canUndoDesign && !undone && !undoneAll && (
          <button onClick={() => { if (restoreDesignSnapshot(result.undo)) setUndone(true); }}
            style={{ background: 'none', border: 'none', color: 'var(--fg-2, #ccc)', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' }}>
            {t('ingestUndoDesign')}
          </button>
        )}
        {/* Även den DELVIS lyckade vägen (produkterna kom in, stilen kräver
            konto) ska ha knappen — annars är hintens uppmaning en återvändsgränd. */}
        {(result.needLogin || result.designNeedsLogin) && (
          <button onClick={() => { useGuestModal.getState().show({ reason: 'styleMatch' }); onClose(); }}
            style={{ background: 'none', border: 'none', color: 'var(--accent, #8b8bff)', cursor: 'pointer', fontWeight: 600 }}>
            {t('ingestLogin')}
          </button>
        )}
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--fg-3, #9aa)', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>×</button>
      </div>
    </div>
  );
}
