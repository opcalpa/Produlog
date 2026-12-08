import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import SharePanel from './SharePanel';
import useProfileStore from '../../store/useProfileStore';
import { useT } from '../../i18n/useI18n';
import { trackActivation, ACTIVATION } from '../../lib/activation';
import usePlgStore from '../../store/usePlgStore';
import { ACTIVE_TEAM_KEY, ACTIVE_CATALOG_KEY, GUEST_WORKSPACE_KEY, BASE_KEYS, wsKey, catalogKey } from '../../lib/workspaceKey';

export default function ExportDialog({ onPrint, onClose }) {
  const t = useT();
  const location = useLocation();
  const brandName = useProfileStore((s) => s.brandName || s.companyName || '');
  const [status, setStatus] = useState('idle'); // idle | working | error | info
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleDownloadPdf() {
    setStatus('working');
    setErrorMsg('');
    try {
      const path = location.pathname || '/catalog';
      const filename = buildFilename(brandName);
      const auth = readSupabaseSession();
      // The cloud renderer is a FRESH browser that only gets the auth token, so
      // it has no idea which WORKSPACE or CATALOG the user is looking at — those
      // are localStorage-only pointers. Without them the app booted into
      // teams[0] (an old workspace) and exported a completely different brand's
      // catalog. Ship the two active pointers so render-pdf can seed them and
      // the headless app hydrates the SAME catalog the user is viewing.
      const seed = readActivePointers();
      const res = await fetch('/api/render-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, filename, format: 'A4', auth, seed }),
      });
      if (!res.ok) {
        // 404 on the /api/render-pdf route means the Cloudflare Pages Function
        // isn't reachable — that's the normal case in local Vite dev (`npm run
        // dev`), where functions/ isn't served. Show a calm note (not a red
        // error) that points at the Print fallback, instead of a scary raw
        // "404 Not Found".
        if (res.status === 404) {
          setStatus('info');
          setErrorMsg(isLocalDev()
            ? (t('downloadPdfDevOnly') || 'High-quality PDF only works on the published site — use Print / Save as PDF below here in local dev.')
            : (t('downloadPdfUnavailable') || 'High-quality PDF is temporarily unavailable — use Print / Save as PDF below.'));
          return;
        }
        // 503 = renderarna är upptagna, inte trasiga. Ett lugnt "prova igen om
        // en stund" är sant och handlingsbart; ett rött "500 {json}" får
        // användaren att tro att katalogen är sönder.
        if (res.status === 503) {
          const busy = await res.json().catch(() => ({}));
          setStatus('info');
          setErrorMsg(busy.error || 'We are busy right now — try the PDF again in a moment.');
          return;
        }
        const detail = await res.text().catch(() => '');
        throw new Error(`${res.status} ${detail || res.statusText}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      trackActivation(ACTIVATION.FIRST_EXPORT, { format: 'A4' });
      usePlgStore.getState().markMilestone('firstExportAt'); // north-star milestone
      // Confirm before closing. The old code closed the dialog the instant the
      // blob arrived, so after ~35 seconds of "PREPARING PDF…" the whole dialog
      // simply vanished — no toast, no filename, nothing. Testers could not tell
      // a finished export from a crash (Cowork: "PDF-exporten tystnar").
      setStatus('done');
      setErrorMsg(filename);
      setTimeout(() => onClose(), 2600);
    } catch (err) {
      setStatus('error');
      setErrorMsg(String(err?.message || err));
    }
  }

  const working = status === 'working';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-8"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="pl-panel-dark w-full max-w-md flex flex-col overflow-hidden"
        style={{ background: 'var(--bg)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--rule)' }}>
          <h2 className="pl-display" style={{ fontSize: 18, fontWeight: 700 }}>{t('export')}</h2>
          <button type="button" onClick={onClose} className="pl-iconbtn" aria-label={t('close')} title={t('close')} style={{ color: 'var(--fg-3)', position: 'relative', zIndex: 1 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Hero output (fable-3): the live share link — always current data,
              trackable per link. PDF is the take-away artifact below it. */}
          <div>
            <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-2">{t('shareLiveLabel')}</p>
            <SharePanel />
            <p className="text-[11px] text-gray-400 mt-2">{t('shareLiveHint')}</p>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-2">{t('pdfSectionLabel')}</p>
            <button
              onClick={handleDownloadPdf}
              disabled={working}
              // Länken är rutans primära handling; PDF:en är andra valet (UX-rond 2026-12-07, småskav 10).
              className="pl-btn pl-btn-line pl-btn-caps w-full disabled:opacity-50 disabled:cursor-wait"
              style={{ fontSize: 11, padding: '12px 16px', justifyContent: 'center' }}
            >
              {working ? (
                <>
                  <span className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  {t('downloadingPdf') || 'Preparing PDF…'}
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  {t('downloadPdf') || 'Download PDF'}
                </>
              )}
            </button>
            <p className="text-[11px] text-gray-400 mt-2">{t('downloadPdfHint') || 'Crisp vector text + images, hosted render — best for sending to buyers.'}</p>
            {status === 'error' && (
              <p className="text-[12px] text-red-600 mt-2">
                {t('downloadPdfFailed') || 'PDF download failed.'} {errorMsg && <span className="text-red-400">— {errorMsg}</span>}
              </p>
            )}
            {status === 'info' && errorMsg && (
              <p className="text-[12px] mt-2" style={{ color: 'var(--fg-3)' }}>{errorMsg}</p>
            )}
            {status === 'done' && (
              <p className="text-[12px] mt-2" style={{ color: 'var(--accent, #b6ff3a)' }}>
                {t('downloadPdfDone') || 'PDF downloaded.'}{errorMsg && <span style={{ color: 'var(--fg-3)' }}> — {errorMsg}</span>}
              </p>
            )}
          </div>

          <div className="border-t border-gray-100 pt-4">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-2">{t('printFallbackLabel') || 'Fallback'}</p>
            <button
              onClick={() => { onPrint?.(); onClose(); }}
              className="w-full bg-white text-gray-700 border border-gray-300 text-[13px] px-4 py-2.5 rounded-xl hover:bg-gray-50 flex items-center justify-center gap-2 font-medium tracking-wide transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              {t('printOrSavePdf') || 'Print / Save as PDF'}
            </button>
            <div className="text-xs text-gray-500 mt-3">
              <p className="font-medium mb-1">{t('exportTipsTitle') || 'Tips for best results:'}</p>
              <ul className="space-y-1 text-gray-400">
                <li>• {t('exportTipMargins') || 'Set margins to "None" in print dialog'}</li>
                <li>• {t('exportTipBgGraphics') || 'Enable "Background graphics"'}</li>
                <li>• {t('exportTipSaveAsPdf') || 'Choose "Save as PDF" as destination'}</li>
              </ul>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

// True when running against the Vite dev server (where CF Pages Functions —
// and thus /api/render-pdf — aren't served), so we can explain the 404 calmly.
function isLocalDev() {
  try {
    if (import.meta.env.DEV) return true;
    const h = window.location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.local');
  } catch {
    return false;
  }
}

function buildFilename(brandName) {
  const date = new Date().toISOString().slice(0, 10);
  const brand = (brandName || 'catalog').toString().trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'catalog';
  return `${brand}-${date}.pdf`;
}

// Lift the user's current Supabase session out of localStorage so the worker
// can re-seed it into the headless browser. The worker uses storageKey verbatim
// — Supabase JS will pick the entry up at boot and AuthGuard passes.
function readSupabaseSession() {
  try {
    const url = import.meta.env.VITE_SUPABASE_URL || '';
    const ref = new URL(url).hostname.split('.')[0];
    if (!ref) return null;
    const storageKey = `sb-${ref}-auth-token`;
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    return { storageKey, value: raw };
  } catch {
    return null;
  }
}

// Everything the headless renderer needs in order to draw THE SAME catalog the
// user is looking at, as [{key, value}] localStorage entries.
//
// Two rounds of the same bug taught this shape:
//
//  1. Pointers only. The cloud renderer is a FRESH browser, so it had no idea
//     which WORKSPACE or CATALOG was open — those are localStorage-only
//     pointers. It booted into teams[0] and exported another brand's catalog.
//  2. Pointers were not enough either. A GUEST has nothing in the cloud to
//     hydrate FROM: their products, design and brand live only in localStorage.
//     The headless browser therefore rendered the pristine demo seed — three
//     different edited catalogs produced byte-identical PDFs (3 340 176 B).
//     That is the worst kind of export bug: it succeeds, and it is wrong.
//
// So we ship the state itself, not just the pointers. For a member this is the
// same data the cloud holds (plus any edit not yet synced — which is what is on
// screen, and therefore what the PDF should show); for a guest it is the only
// copy that exists.
//
// The keys are the SAME ones the stores read at boot, resolved through wsKey()
// here. The renderer navigates to the same path, so demo/member prefixing
// resolves identically on the other side.
const SEED_BUDGET_BYTES = 6_000_000;

function readActivePointers() {
  const seed = [];
  const push = (key, value) => {
    if (typeof key === 'string' && typeof value === 'string' && value !== '') seed.push({ key, value });
  };
  try {
    // Pointers first — tiny, and they decide how every key below is namespaced
    // on the far side.
    push(ACTIVE_TEAM_KEY, localStorage.getItem(ACTIVE_TEAM_KEY));
    // 🔑 GÄSTENS EGNA BUTIK ÄR OCKSÅ EN POINTER. Sedan
    // `ingest-url-into-own-brand-not-over-demo` kan en gäst stå i ett eget
    // `ws-<guestId>-`-utrymme, och den renderande webbläsaren är FÄRSK. Utan
    // den här raden räknar den fram de oprefixade demonycklarna och exporterar
    // demot — samma klass av fel som en gång gav tre olika kataloger en
    // byte-identisk PDF.
    push(GUEST_WORKSPACE_KEY, localStorage.getItem(GUEST_WORKSPACE_KEY));
    push(wsKey(ACTIVE_CATALOG_KEY), localStorage.getItem(wsKey(ACTIVE_CATALOG_KEY)));

    // Essential: without these two the render is not this catalog at all, so
    // they go in whatever they weigh. Everything after them is decoration and
    // yields to the budget.
    [catalogKey(), wsKey(BASE_KEYS.table)].forEach((k) => push(k, localStorage.getItem(k)));

    // Decoration, in the order it changes what the page looks like.
    const optional = [
      wsKey(BASE_KEYS.uiPrefs),                // selected columns, per-row, density
      wsKey(BASE_KEYS.profile),                // brand name, colours, logo
      wsKey(BASE_KEYS.catalogs),               // catalog registry (names)
      wsKey(BASE_KEYS.categoryExtraColumns),
      wsKey(BASE_KEYS.categoryExtraData),
      wsKey(BASE_KEYS.images),                 // image library — can be the heavy one
    ];
    let spent = seed.reduce((n, e) => n + e.value.length, 0);
    for (const k of optional) {
      const v = localStorage.getItem(k);
      if (!v) continue;
      if (spent + v.length > SEED_BUDGET_BYTES) continue; // skip, never truncate
      push(k, v);
      spent += v.length;
    }
  } catch { /* best-effort: a partial seed still beats the wrong catalog */ }
  return seed;
}
