import { useState, useEffect, useRef } from 'react';
import ColumnReviewStep from '../onboarding/ColumnReviewStep';
import { importProductsForReview, brandFromTable, importErrorText, importErrorKey } from '../../lib/feedImport';
import { mirrorCsvImagesToLibrary } from '../../utils/mirrorCsvImages';
import { finishImport } from '../../lib/afterImport';
import useTableStore from '../../store/useTableStore';
import useGuestModal from '../../store/useGuestModal';
import { useT } from '../../i18n/useI18n';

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
  const importData = useTableStore((s) => s.importData);
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  // '' | 'render' — golvet öppnar butiken i en riktig webbläsare (≈20 s).
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // { headers, rows, suggestions }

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
        setError(importErrorKey(res) ? importErrorText(res, t) : (res.error || t('importUrlNeedAccount')));
        useGuestModal.getState().show({ reason: 'upload' });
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

  const confirm = async (finalHeaders) => {
    // 🔑 EN IMPORT SOM BARA FYLLER TABELLEN GER INGEN KATALOG.
    //
    // Fram till 2026-09-01 slutade den här dörren på raden ovanför: produkterna
    // landade, och katalogen visade produktsidor och ingenting annat — ingen
    // framsida, ingen innehållsförteckning, och tändes framsidan för hand var
    // den tom (varken namn eller logga hade lästs av). Onboardingens
    // generate-väg gjorde allt det; den här dörren var samma butik, halva
    // resultatet. Regeln bor nu i `afterImport` så alla dörrar ger samma
    // katalog.
    //
    // TOM TABELL = FÄRSK KATALOG. Bara då tänds sidor och sätts kapitel: den
    // som medvetet släckt sitt omslag och importerar om ska inte få det tänt
    // igen bakom ryggen. Måste läsas FÖRE importData skriver.
    //
    // Samma förberedelse som startsidans dörr, FÖRE första skrivningen: en gäst
    // får ett eget varumärke (demot skrivs inte över), en ångra-kopia tas och
    // butik → annan butik börjar rent. Ett nytt varumärke ÄR en färsk katalog,
    // även om förra varumärkets rader fortfarande ligger i minnet.
    let brand = null;
    // Dynamisk import av samma skäl som i afterImport: brandIngest drar in hela
    // avläsnings-stacken, och tabellens bundle ska inte bära den.
    try {
      const { beginStoreIngest } = await import('../../lib/brandIngest');
      brand = await beginStoreIngest({ kind: 'ingestProducts', url: pending.origin });
    } catch { /* importen går före */ }
    const fresh = !!brand || (useTableStore.getState().rows || []).length === 0;
    importData(finalHeaders, pending.rows);
    try { mirrorCsvImagesToLibrary(finalHeaders, pending.rows); } catch { /* ignore */ }
    // Kom raderna ur golvet minns katalogen det (kalkylarksuppmaningen).
    try { (await import('../../lib/brandIngest')).noteImportSource(pending); } catch { /* ignore */ }
    try {
      finishImport({
        headers: finalHeaders,
        rows: pending.rows,
        brandName: pending.shopName || brandFromTable(finalHeaders, pending.rows),
        url: pending.origin,
        // Miljöbilder ur HELA sortimentet — de klipps annars bort av produkttaket.
        siteImages: pending.coverCandidates,
        fresh,
      });
    } catch { /* katalogens dressing får aldrig fälla en lyckad import */ }
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center p-4 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        className="w-full my-8 p-6"
        style={{
          maxWidth: pending ? 896 : 520,
          background: 'var(--bg)',
          border: '1px solid var(--rule-2)',
          boxShadow: '0 40px 80px rgba(0,0,0,0.5)',
        }}
      >
        {pending ? (
          <ColumnReviewStep
            headers={pending.headers}
            rows={pending.rows}
            suggestions={pending.suggestions}
            storeTotal={pending.total || 0}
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
