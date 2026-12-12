import { useState, useEffect, useRef } from 'react';
import ColumnReviewStep from '../onboarding/ColumnReviewStep';
import { importProductsForReview, importErrorText, importErrorKey } from '../../lib/feedImport';
import { applyStoreImport, stashPendingImport, brandNameForImport, isOtherShop } from '../../lib/applyStoreImport';
import { needsTargetChoice, targetOptions, INGEST_MODES } from '../../lib/ingestTarget';
import { diffImport, defaultSelection, selectionCount } from '../../lib/reimportDiff';
import ReimportReview, { reimportButtonLabel } from '../ingest/ReimportReview';
import { flushPendingSaves } from '../../lib/cloudStorage';
import { seedEmptyWorkspace } from '../workspace/emptyWorkspaceSeed';
import useTableStore from '../../store/useTableStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useProfileStore from '../../store/useProfileStore';
import useGuestModal from '../../store/useGuestModal';
import { useT } from '../../i18n/useI18n';
import { SELECT_ALL_ON_FOCUS } from '../../lib/selectOnFocus';

// import-from-url-dialog — "klistra in din butiks-adress" inne i verktyget.
//
// Fanns bara i onboardingen tills 2026-08-25, vilket betydde att den som redan
// var förbi första dagen bara hade EN väg in: Import CSV. Den som inte lever i
// Excel har då ingen väg alls.
//
// Additivt (skyddsräcke 1): dialogen äger ingen data. Den hämtar, visar EXAKT
// samma kolumndoktor som CSV-vägen och skriver via importData — inga nya
// store-actions, ingen parallell modell.
//
// `initialUrl`: tomvyns onramp bär numera SJÄLVA FÄLTET (den ställer EN fråga i
// stället för att erbjuda tolv knappar — wow-empty-state-single-door). Adressen
// är alltså redan skriven när dialogen öppnas, och att då visa ett tomt fält
// hade bett om samma sak två gånger. Dialogen hämtar direkt och landar i
// kolumndoktorn. Fortfarande EN implementation av hämtningen — onrampen äger
// bara gesten, aldrig importen (skyddsräcke 1).
export default function ImportFromUrlDialog({ onClose, initialUrl = '' }) {
  const t = useT();
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  // '' | 'render' — golvet öppnar butiken i en riktig webbläsare (≈20 s).
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // { headers, rows, suggestions }
  // Medlem med produkter: VAR ska importen landa? { finalHeaders } medan frågan
  // står öppen (kort `tbl-member-url-import-asks-target`).
  const [choice, setChoice] = useState(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [applying, setApplying] = useState(false);
  // Samma sortiment igen: visa skillnaden i stället för att fråga var det ska
  // landa (kort `tbl-reimport-shows-the-difference`). { finalHeaders, diff, sel }.
  const [review, setReview] = useState(null);

  const fetchIt = async (override) => {
    // override är ALLTID en sträng när den ges (auto-hämtningen nedan). Vakten
    // finns för att `onClick={fetchIt}` annars hade skickat in click-eventet.
    const value = (typeof override === 'string' ? override : url).trim();
    if (!value || busy) return;
    setBusy(true);
    setPhase('');
    setError('');
    try {
      // Samma golv som gästens startsida (paritet, Calle 2026-11-03): kan
      // butiken inte läsas öppnas den i en riktig webbläsare.
      const { importWithFloor } = await import('../../lib/brandIngest');
      const res = await importWithFloor(value, importProductsForReview, {
        source: 'table-import', review: true, onPhase: setPhase,
      });
      // Gästgrinden har ett svar (skapa konto), inte bara ett fel — men den
      // måste synas HÄR, i rutan blicken redan vilar på. En modal ensam räckte
      // inte i gästflödet (GenerateFlow ligger över den), och samma lärdom
      // gäller varje ruta som kan möta grinden.
      if (res.needsSignup) {
        const message = importErrorKey(res) ? importErrorText(res, t) : (res.error || t('importUrlNeedAccount'));
        setError(message);
        useGuestModal.getState().show({ reason: 'importQuota', payload: { message } });
        return;
      }
      if (res.error) { setError(importErrorText(res, t)); return; }
      setPending({
        headers: res.headers,
        rows: res.rows,
        suggestions: res.suggestions,
        // Butikens eget namn (Shopify meta.json) vinner över en gissning ur
        // raderna — handlaren som heter något annat än sina produkters
        // `vendor` ska se SITT namn på omslaget. Samma ordning som
        // onboardingens feed-dörr.
        shopName: res.shopName || '',
        origin: res.origin || value,
        // Miljöbildskandidater ur hela sortimentet (`ur-lifestyle-cut-by-product-cap`)
        // och hur många produkter butiken FAKTISKT har (`ur-product-cap-is-silent`).
        coverCandidates: res.coverCandidates || [],
        count: res.count ?? (res.rows || []).length,
        total: res.total ?? 0,
        listing: res.listing || null,
        host: res.host || '',
        collection: res.collection || '',
        scope: res.scope || null,
      });
    } catch {
      setError(t('importUrlFailed'));
    } finally {
      setBusy(false);
    }
  };

  // Kom adressen med från onrampens fält: hämta direkt, en gång. Ref-vakten
  // finns för StrictMode, som kör effekten två gånger i dev — utan den hade
  // butiken hämtats dubbelt och gästkvoten brunnit på en klistring.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || !initialUrl.trim()) return;
    autoRan.current = true;
    fetchIt(initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  // 🔑 FRÅGA FÖRE SKRIVNINGEN (kort `tbl-member-url-import-asks-target`).
  // Hände på Calles konto 2026-11-05: en inloggad med 24 rader läste in en
  // annan butik härifrån och tabellen ersattes utan fråga. Samma regel som
  // BrandIngestOverlay: finns det något att förlora, välj var det landar. En
  // gäst får redan ett eget varumärke i beginStoreIngest, och en tom tabell
  // har inget att skydda.
  const confirm = async (finalHeaders) => {
    const rowCount = (useTableStore.getState().rows || []).length;
    const isGuest = useWorkspaceStore.getState().isGuest;
    if (needsTargetChoice({ token: 'ingestProducts', rowCount, isGuest })) {
      // Känner tabellen igen produkterna är det en uppdatering: visa vad som
      // skiljer. Annars (en annan butik) gäller dagens tre val.
      const { headers, rows } = useTableStore.getState();
      const diff = diffImport({ headers, rows }, { headers: finalHeaders, rows: pending.rows });
      if (diff.key && diff.matched > 0) {
        setReview({ finalHeaders, diff, sel: defaultSelection(diff) });
        return;
      }
      setChoice({ finalHeaders });
      return;
    }
    await applyStoreImport({ finalHeaders, pending, mode: INGEST_MODES.REPLACE });
    onClose?.();
  };

  const applyReview = async () => {
    if (applying || !review) return;
    setApplying(true);
    try {
      await applyStoreImport({ finalHeaders: review.finalHeaders, pending, mode: INGEST_MODES.APPEND, selection: review.sel });
    } finally {
      setApplying(false);
    }
    onClose?.();
  };

  const runChoice = async (mode) => {
    if (applying || !choice) return;
    const { finalHeaders } = choice;
    if (mode === INGEST_MODES.NEW_BRAND) {
      setApplying(true);
      try {
        // Samma väg som BrandSwitcher: spara det som väntar, skapa, så ett tomt
        // utrymme, byt, ladda om. Importen slutförs efter omladdningen av
        // PendingImportRunner, med samma applyStoreImport.
        await flushPendingSaves();
        const ws = useWorkspaceStore.getState();
        const newId = await ws.createTeam(brandNameForImport(pending, finalHeaders));
        if (!newId) { setError(t('importUrlFailed')); setApplying(false); return; }
        if (!stashPendingImport({ teamId: newId, finalHeaders, pending })) {
          setError(t('importUrlFailed')); setApplying(false); return;
        }
        seedEmptyWorkspace(newId);
        ws.setActive(newId);
        window.location.reload();
      } catch {
        setError(t('importUrlFailed'));
        setApplying(false);
      }
      return;
    }
    setApplying(true);
    try {
      await applyStoreImport({ finalHeaders, pending, mode });
    } finally {
      setApplying(false);
    }
    onClose?.();
  };

  // Valen i ordning. En ANNAN butik än den varumärket bär → Nytt varumärke
  // först (byrån, en butik per kund). Samma butik → Lägg till först, som i
  // overlayn (grundaren som uppdaterar inför säsongen).
  const choiceOptions = (() => {
    if (!choice) return [];
    const ws = useWorkspaceStore.getState();
    const canCreateBrand = (ws.teams || []).length < (ws.maxTeams || 0);
    const opts = targetOptions({ rowCount: (useTableStore.getState().rows || []).length, canCreateBrand });
    const other = isOtherShop(pending?.host || pending?.origin, useProfileStore.getState().websiteUrl);
    if (!other) return opts;
    const nb = opts.find((o) => o.mode === INGEST_MODES.NEW_BRAND);
    if (!nb) return opts;
    return [{ ...nb, primary: true }, ...opts.filter((o) => o !== nb).map((o) => ({ ...o, primary: false }))];
  })();

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center p-4 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        className="w-full my-8 p-6"
        style={{
          maxWidth: choice || review ? 560 : pending ? 896 : 520,
          background: 'var(--bg)',
          border: '1px solid var(--rule-2)',
          boxShadow: '0 40px 80px rgba(0,0,0,0.5)',
        }}
      >
        {review && !choice ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>
              {t('reimportTitle')}
            </div>
            <ReimportReview diff={review.diff} selection={review.sel} onChange={(sel) => setReview((r) => ({ ...r, sel }))} />
            {error && (
              <div style={{ fontSize: 13, color: 'var(--warn, #d9a441)', lineHeight: 1.5 }}>{error}</div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <button
                data-reimport-other
                onClick={() => setChoice({ finalHeaders: review.finalHeaders })}
                disabled={applying}
                style={{ background: 'transparent', border: 0, color: 'var(--fg-3)', fontSize: 13, cursor: 'pointer', padding: 0, marginRight: 'auto' }}
              >
                {t('reimportOther')} ▾
              </button>
              <button
                onClick={onClose}
                disabled={applying}
                style={{ height: 34, padding: '0 16px', fontSize: 13, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}
              >
                {t('cancel')}
              </button>
              <button
                data-reimport-apply
                onClick={applyReview}
                disabled={applying || !selectionCount(review.diff, review.sel)}
                style={{
                  height: 34, padding: '0 16px', fontSize: 13, fontWeight: 600,
                  cursor: applying ? 'wait' : 'pointer',
                  background: 'var(--accent)', color: 'var(--accent-fg, #0b0b0c)', border: 'none',
                  opacity: applying || !selectionCount(review.diff, review.sel) ? 0.5 : 1,
                }}
              >
                {reimportButtonLabel(t, review.diff, review.sel)}
              </button>
            </div>
          </div>
        ) : choice ? (
          <div data-ingest-target style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)', marginBottom: 4 }}>
              {t('ingestModeQuestion', (useTableStore.getState().rows || []).length)}
            </div>
            {choiceOptions.map((o) => {
              const armed = o.mode === INGEST_MODES.REPLACE && confirmReplace;
              return (
                <button
                  key={o.mode}
                  data-ingest-mode={o.mode}
                  disabled={applying}
                  onClick={() => {
                    // Ersätt frågar en gång till och säger hur många rader som försvinner.
                    if (o.mode === INGEST_MODES.REPLACE && !confirmReplace) { setConfirmReplace(true); return; }
                    runChoice(o.mode);
                  }}
                  style={{
                    textAlign: 'left', padding: '11px 13px', cursor: applying ? 'wait' : 'pointer',
                    background: o.primary ? 'var(--accent)' : 'transparent',
                    color: o.primary ? 'var(--accent-fg, #0b0b0c)' : (armed ? 'var(--bad, #c0392b)' : 'var(--fg)'),
                    border: '1px solid ' + (o.primary ? 'var(--accent)' : (armed ? 'var(--bad, #c0392b)' : 'var(--rule-2)')),
                    opacity: applying ? 0.6 : 1,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{armed ? t('ingestModeReplaceArmed') : t(o.labelKey)}</div>
                  <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
                    {armed ? t(o.confirmKey, ...(o.confirmArgs || [])) : t(o.descKey)}
                  </div>
                </button>
              );
            })}
            {error && (
              <div style={{ marginTop: 6, fontSize: 13, color: 'var(--warn, #d9a441)', lineHeight: 1.5 }}>{error}</div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button
                // Kom vi hit från granskningsrutan går Avbryt tillbaka dit.
                onClick={() => { setChoice(null); setConfirmReplace(false); }}
                disabled={applying}
                style={{ height: 34, padding: '0 16px', fontSize: 13, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        ) : pending ? (
          <ColumnReviewStep
            headers={pending.headers}
            rows={pending.rows}
            suggestions={pending.suggestions}
            storeTotal={pending.total || 0}
            storeScope={pending.scope || null}
            onConfirm={confirm}
            onCancel={() => setPending(null)}
          />
        ) : (
          <>
            <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>
              {t('importUrlTitle')}
            </div>
            <div style={{ fontSize: 13, color: 'var(--fg-2)', marginTop: 6, lineHeight: 1.55 }}>
              {t('importUrlBody')}
            </div>

            <input
              {...SELECT_ALL_ON_FOCUS}
              autoFocus
              value={url}
              onChange={(e) => { setUrl(e.target.value); if (error) setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') fetchIt(); }}
              placeholder={t('obStorePlaceholder')}
              // Samma mobilregler som onboardingens fält: URL-tangentbord utan
              // att versalisera eller rättstava en domän. INTE type="url" —
              // det kräver ett schema, och vi ber om "tekla.com".
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              style={{
                width: '100%', marginTop: 16, height: 40, padding: '0 12px',
                background: 'var(--bg-3)', border: '1px solid var(--rule-2)',
                color: 'var(--fg)', fontSize: 14, outline: 'none',
              }}
            />

            {/* Samma arbetsindikator som startsidan (paritet). */}
            {busy && (
              <>
                <div className="pl-progress-track" data-import-progress aria-hidden="true"><span /></div>
                <div role="status" style={{ marginTop: 8, fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5 }}>
                  {phase === 'render' ? t('obListingRendering') : t('obImportReading')}
                </div>
              </>
            )}
            {error && (
              <div style={{ marginTop: 10, fontSize: 13, color: 'var(--warn, #d9a441)', lineHeight: 1.5 }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
              <button
                onClick={onClose}
                style={{
                  height: 34, padding: '0 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                  background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)',
                }}
              >
                {t('cancel')}
              </button>
              <button
                onClick={() => fetchIt()}
                disabled={!url.trim() || busy}
                style={{
                  height: 34, padding: '0 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  cursor: !url.trim() || busy ? 'default' : 'pointer',
                  background: 'var(--accent, #b6ff3a)', color: 'var(--accent-fg, #0b0b0c)',
                  border: 'none', opacity: !url.trim() || busy ? 0.5 : 1,
                }}
              >
                {busy ? <><span className="pl-spinner" aria-hidden="true" />{t('importUrlFetching')}</> : t('importUrlFetch')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
