import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useT, useLang, countKey } from '../../i18n/useI18n';
import { decisionText } from '../../agent/decisionText';
import { useDemoMode } from '../demo/DemoContext';
import useAssistantStore from '../../store/useAssistantStore';
import useSpotlightStore from '../../store/useSpotlightStore';
import useTableStore from '../../store/useTableStore';
import { routeCommand, matchHelpTopic, descriptionColumnIndex } from '../../agent/commandRules';
import { buildAgentContext } from '../../agent/agentContext';
import { applyProposals, MUTATING_TYPES } from '../../agent/applyProposals';
import { restoreAgentSnapshot } from '../../agent/agentSnapshot';
import { llmRouteCommand, hasAiSession } from '../../agent/llmRoute';
import { trackAgentEvent, saveAgentMemory, sourceOfProposal } from '../../agent/agentTelemetry';
import { buildProactiveSuggestions } from '../../agent/proactive';
import { buildCsvImportProposal, fileLooksLikeExcel, fileTooBig } from '../../agent/fileImport';
import { buildIngestPlan, applyIngestPlan, readDroppedItems, readDirectoryFileList } from '../../agent/ingestFolder';
import { classifyDrop, urlFromText } from '../../lib/classifyDrop';
import { runIngestIntent, ingestReceipt } from '../../lib/brandIngest';
import InterpretationPanel from '../ingest/InterpretationPanel';
import useIsMobile from '../../hooks/useIsMobile';
import { conductorCommand } from '../../agent/conductorCommand';
import { interpretAllPdfs, productsToTable } from '../../lib/interpretDocument';
import { batchRewrite } from '../../lib/batchRewrite';
import { findLangVariantIndex } from '../../utils/langVariants';
import useGenerationStore from '../../store/useGenerationStore';
import useGuestModal from '../../store/useGuestModal';
import { routeForTarget, describeTarget, currentRoute } from '../layout/tourTargets';
import useImageStore from '../../store/useImageStore';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { listGaps } from '../../lib/catalogGaps';
import { namesPhrase } from '../../lib/tableHealth';
import { requestTableHealthFilter } from '../../lib/tableFocus';

// Assistenten (arbetsnamn) — Fas 0 av agent-chatten. En chatt-tråd där fri
// text går capture-först till den deterministiska routern (commandRules, 0
// credits); förslag bekräftas med ett klick (ConfirmDiff-kort), utförs via
// applyProposals (composite snapshot-ångra) och kvitteras med klickbara
// rader. Ger routern inget faller SAMMA text vidare till hjälpläget
// (FAQ + show_me-spotlight) — en enda ingång.
//
// Out of beta (2026-07-16): Kaisa is available to everyone. Kept as a kill
// switch — set `localStorage.setItem('produlog:assistant', '0')` to hide it.
export function isAssistantEnabled() {
  try {
    if (localStorage.getItem('produlog:assistant') === '0') return false;
  } catch { /* ignore */ }
  return true;
}

const PANEL_W = 340;

// Brand-ingest intents offered inside the chat (mirrors BrandIngestOverlay so
// both surfaces read identically). token → translation keys.
const INGEST_INTENT_META = {
  ingestBoth: { label: 'intentBoth', desc: 'intentBothDesc' },
  replaceTable: { label: 'intentReplaceTable', desc: 'intentReplaceTableDesc' },
  addColumns: { label: 'intentAddColumns', desc: 'intentAddColumnsDesc' },
  applyDesign: { label: 'intentApplyDesign', desc: 'intentApplyDesignDesc' },
  addToLibrary: { label: 'intentAddToLibrary', desc: 'intentAddToLibraryDesc' },
  captureUrl: { label: 'intentCaptureUrl', desc: 'intentCaptureUrlDesc' },
  ingestProducts: { label: 'intentProducts', desc: 'intentProductsDesc' },
};

// Phrase a runIngestIntent result as a chat receipt line (same keys the overlay
// toast uses). Returns { text, tone, needLogin }.
function ingestResultLine(result, t) {
  if (result.needLogin) return { text: t('ingestNeedLogin'), tone: 'warn', needLogin: true };
  if (result.error) {
    const map = { UNSUPPORTED_FILE: 'ingestErrUnsupported', EMPTY: 'ingestErrEmpty', NO_PRODUCTS: 'ingestErrNoProducts', NOT_IMAGE: 'ingestErrNotImage', NO_DESIGN: 'ingestErrNoDesign' };
    return { text: map[result.error] ? t(map[result.error]) : t('ingestErr', String(result.error)), tone: 'warn' };
  }
  if (result.userError) return { text: result.userError, tone: 'warn' };
  // Formuleringen bor i brandIngest (ingestReceipt) — delad med paste-overlayens
  // toast, så de två ytorna aldrig kan säga olika saker om samma händelse.
  const { key, args } = ingestReceipt(result);
  let text = key ? t(key, ...args) : '';
  // Stilen kräver konto men produkterna kom in — erbjud vägen dit i stället
  // för att tiga om halva det hon bad om.
  if (result.designNeedsLogin) text = `${text} ${t('ingestStyleNeedsLogin')}`.trim();
  // Loggan landade — säg det. En logotyp som tyst dyker upp på omslaget
  // är en ändring av hennes identitet, inte en detalj.
  if (result.logoApplied) text = `${text} ${t('ingestLogoAdded')}`.trim();
  return { text, tone: 'ok', nav: result.nav, needLogin: result.designNeedsLogin };
}

// Hälsningens exempel nämner en produkt som FINNS i katalogen (Nordbrenn-demot
// sa "Cloudberry Hand Wash", ett annat varumärkes produkt, mätt 2026-12-02).
function greetingProductName() {
  const { headers = [], rows = [] } = useTableStore.getState();
  const col = headers.findIndex((h) => /^(name|namn|product ?name|produktnamn|title)$/i.test(String(h?.name || '').trim()));
  const name = String(rows[0]?.cells?.[col >= 0 ? col : 0] ?? '').trim();
  return name && name.length <= 40 ? name : (name ? `${name.slice(0, 38)}…` : 'Product 1');
}

export default function AssistantWidget() {
  const t = useT();
  // 🔑 MOBILMENYN LIGGER UNDER OSS. Navigation renderar `fixed bottom-0` med
  // h-14 (56 px) + safe-area på mobil. FAB:en satt på bottom:18 och hamnade
  // därmed rakt ovanpå "Logga in"-fliken — träfftest på iPhone-viewport
  // 2026-08-25: ett tryck mitt på fliken landade i KAISA, inte i inloggningen.
  // En gäst som vill skapa konto från mobilmenyn kunde alltså inte.
  const isMobile = useIsMobile();
  const lang = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  // På telefonens katalog finns ingen bottenmeny, men sidraden + Dela-raden
  // (≈112 px). Knappen låg rakt ovanpå Dela (Calle 2026-12-01).
  const onMobileCatalog = isMobile && /\/catalog\/?$/.test(location.pathname);
  const mobileBase = onMobileCatalog ? 112 : 56;
  const fabBottom = isMobile ? `calc(${mobileBase}px + env(safe-area-inset-bottom) + 14px)` : 18;
  // ux-rond 2026-11-12b: in the custom studio the round button lay over the panel's last row
  // ("Skiss"). On a wide screen it sits in the canvas's corner instead, left of the 320 px panel.
  const inStudio = /\/custom\/?$/.test(location.pathname) && typeof window !== 'undefined' && window.innerWidth >= 768;
  const fabRight = inStudio ? 338 : 18;
  const isDemo = useDemoMode();
  // Utan inloggning förstår hon bara kommandona (regelmotorn); hälsningen
  // säger det i stället för att lova fritext (Cowork-fynd 25 aug).
  const [aiSession, setAiSession] = useState(null);
  useEffect(() => { let on = true; hasAiSession().then((v) => { if (on) setAiSession(v); }); return () => { on = false; }; }, []);
  const showSpotlight = useSpotlightStore((s) => s.show);
  const open = useAssistantStore((s) => s.open);
  const setOpen = useAssistantStore((s) => s.setOpen);
  const messages = useAssistantStore((s) => s.messages);
  const addMessage = useAssistantStore((s) => s.addMessage);
  const updateMessage = useAssistantStore((s) => s.updateMessage);
  const proactiveShown = useAssistantStore((s) => s.proactiveShown);
  const setProactiveShown = useAssistantStore((s) => s.setProactiveShown);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  // Per-proposal review state for batch text-transforms:
  // { [proposalId]: { [rowId]: { skip: bool, value: string } } }
  const [batchState, setBatchState] = useState({});
  const [listening, setListening] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  // Telefonen: fil, mapp och mikrofon bakom ett "+" (kort mobile-quality-2026-12, B).
  const [plusOpen, setPlusOpen] = useState(false);
  const threadRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  // Fas 6: fil i chatten. En släppt/vald CSV går genom EXAKT samma pipeline
  // som manuella importen (parse → inferens → typade headers) och blir ett
  // vanligt bekräfta-kort — inget importeras förrän Genomför klickas.
  async function handleFile(file) {
    if (!file) return;
    addMessage({ role: 'user', text: `📄 ${file.name}` });
    if (fileLooksLikeExcel(file.name)) {
      addMessage({ role: 'assistant', text: t('assistantFileExcelHint') });
      return;
    }
    if (fileTooBig(file.size)) {
      addMessage({ role: 'assistant', text: t('assistantFileTooBig') });
      return;
    }
    let text = '';
    try { text = await file.text(); } catch { /* felmeddelande nedan */ }
    const res = buildCsvImportProposal(file.name, text, t);
    if (res.error) {
      addMessage({ role: 'assistant', text: res.error });
      return;
    }
    addMessage({ role: 'assistant', proposals: [{ ...res.proposal, state: 'pending' }] });
    trackAgentEvent('proposed', { source: 'rules', actionType: 'import_data' });
  }

  // Shared ingest tail: given a manifest (from a folder drop OR the folder
  // picker), build a catalog with the same deterministic engine as the
  // onboarding door and report what it built — then AI-interpret any PDFs the
  // engine couldn't read. `readManifest` is a thunk so a drag-drop can capture
  // its DataTransfer entries synchronously (webkitGetAsEntry is event-scoped).
  async function runIngest(readManifest, userLabel) {
    addMessage({ role: 'user', text: userLabel });
    addMessage({ role: 'assistant', text: t('assistantReadingFolder') || 'Reading the folder…' });
    try {
      const manifest = await readManifest();
      const plan = buildIngestPlan(manifest, {});
      if (plan.dataMode === 'empty') { addMessage({ role: 'assistant', text: t('assistantFolderEmpty') || 'No images or spreadsheet found in that folder.' }); return; }
      const result = await applyIngestPlan(plan);
      useGenerationStore.getState().setDecisions(result.decisions || [], '', result.gaps || []);
      const lines = plan.decisions.map((d) => { const x = decisionText(d, t, lang); return `• ${x.label}: ${x.value}`; }).join('\n');
      const gaps = plan.gaps.length ? '\n\n' + plan.gaps.map((g) => `⚠︎ ${g.hint}`).join('\n') : '';
      addMessage({ role: 'assistant', text: (t('assistantFolderDone') || 'Done — built a catalog from your folder:') + '\n' + lines + gaps, showTarget: '/catalog' });
      trackAgentEvent('applied', { source: 'rules', actionType: 'ingest_folder' });

      // Fas 2 slice B — the "request afterward" step, automated: a PDF the
      // deterministic engine couldn't read gets interpreted with AI (opt-in via
      // the explicit Kaisa drop; server-key, credit-capped). If the folder had
      // no real spreadsheet, the PDF IS the data source, so import it; otherwise
      // keep the spreadsheet and just surface the extracted rows.
      if (plan.interpretable?.length) {
        const { products, perFile } = await interpretAllPdfs(plan.interpretable, (pdf) => {
          addMessage({ role: 'assistant', text: `✦ ${t('assistantInterpreting') || 'Reading'} ${pdf.name}…` });
        });
        if (products.length) {
          const files = perFile.filter((f) => f.count).length;
          if (plan.dataMode !== 'sheet') {
            // AI-extracted rows are the one hallucination-prone step (wrong price,
            // a shipping line read as a product). Gate them behind the SAME
            // confirm-first proposal a CSV drop gets — a pending import_data the
            // user reviews and applies — instead of writing them silently as
            // catalog truth. The model's per-file notes ride along as context.
            const table = productsToTable(products);
            const notes = perFile.map((f) => f.note).filter(Boolean).join(' · ');
            addMessage({ role: 'assistant', proposals: [{
              id: `pdf_${Date.now()}`,
              action: { type: 'import_data', headers: table.headers, rows: table.rows },
              summary: t('assistantPdfReadAdded', products.length, files),
              confidence: 0.75,
              reason: notes ? `${t('assistantPdfReviewNote')} ${notes}` : t('assistantPdfReviewNote'),
              state: 'pending',
            }] });
            trackAgentEvent('proposed', { source: 'llm', actionType: 'import_data' });
          } else {
            // Spreadsheet is the source of truth — the PDF rows are just surfaced.
            addMessage({ role: 'assistant', text: `✦ ${t('assistantPdfReadKept', products.length, files)}` });
            trackAgentEvent('applied', { source: 'llm', actionType: 'ingest_interpret' });
          }
        } else {
          const first = perFile[0] || {};
          if (first.userError) addMessage({ role: 'assistant', text: first.userError });
          else if (first.error === 'LOGIN_REQUIRED') addMessage({ role: 'assistant', text: t('assistantInterpretLogin') || 'Log in to interpret PDFs with AI.' });
          else addMessage({ role: 'assistant', text: `${t('assistantInterpretFailed') || "Couldn't read that PDF automatically"} — add it by hand.` });
        }
      }
      navigate('/catalog');
    } catch (err) {
      addMessage({ role: 'assistant', text: (t('assistantFolderFailed') || 'Could not read that folder: ') + (err?.message || '') });
    }
  }

  // Door 2 — drop a whole folder (or a batch of images) straight into Kaisa.
  // A single CSV keeps its confirm-first proposal (handleFile); a FOLDER or
  // image drop is an unambiguous "ingest this" gesture, so it runs the shared
  // engine (same as the onboarding door). readDroppedItems must capture the
  // DataTransfer entries synchronously, so it's passed as a thunk to runIngest.
  async function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const dt = e.dataTransfer;
    const items = dt?.items;
    const files = dt?.files ? Array.from(dt.files) : [];
    let hasDir = false;
    if (items) {
      for (let i = 0; i < items.length; i++) { if (items[i].webkitGetAsEntry?.()?.isDirectory) hasDir = true; }
    }
    // A real folder → the multi-file ingest engine (richer: synth tables, gaps).
    if (hasDir) {
      await runIngest(() => (items ? readDroppedItems(items) : Promise.resolve({ images: [], sheets: [], others: [] })), '📁 ' + (t('assistantFolderDropped') || 'Folder'));
      return;
    }
    // Otherwise Kaisa classifies the drop and OFFERS the intents in-chat
    // (replace / add columns / match style / library / both) — the deep
    // integration: the conversation itself routes through brand-ingest instead
    // of silently doing one thing. Falls back to the CSV confirm-card for a
    // single unclassifiable file.
    const url = dt?.getData ? (dt.getData('text/uri-list') || dt.getData('text/plain') || '').trim() : '';
    const cls = classifyDrop({ files, text: url });
    if (cls.intents?.length) { offerIngest(cls, { files, file: files[0], url: cls.meta?.url }); return; }
    if (files[0]) handleFile(files[0]);
  }

  // Post the "Aha, this looks like…" choice card into the thread. The user picks
  // an intent; runChosenIntent executes it via the shared brand-ingest runner.
  function offerIngest(cls, payload) {
    const count = cls.meta?.files?.length || cls.meta?.batch?.length || 0;
    addMessage({ role: 'user', text: '📎 ' + (cls.label || t('assistantFileDropped') || 'Dropped') });
    addMessage({ role: 'assistant', ingestChoice: { cls, payload, count } });
    trackAgentEvent('proposed', { source: 'rules', actionType: 'brand_ingest' });
  }

  async function runChosenIntent(msg, token) {
    if (busy) return;
    setBusy(true);
    updateMessage(msg.id, { ingestChoice: { ...msg.ingestChoice, chosen: token } });
    try {
      const res = await runIngestIntent(token, msg.ingestChoice.cls, { ...msg.ingestChoice.payload, source: 'kaisa' });
      const line = ingestResultLine(res, t);
      if (line.needLogin) { addMessage({ role: 'assistant', text: line.text, loginCta: 'styleMatch' }); return; }
      const showTarget = line.tone === 'ok'
        ? (line.nav === 'images' ? 'images-bulk' : line.nav === 'data' ? 'column-header' : 'section-template')
        : null;
      // Samma tolkningspanel som paste-overlayn: kvittot säger vad som hände,
      // panelen vad vi läste av. EN komponent, båda dörrarna.
      addMessage({ role: 'assistant', text: line.text, showTarget, read: res.read, host: res.host });
      if (line.tone === 'ok') trackAgentEvent('applied', { source: 'rules', actionType: 'brand_ingest' });
    } catch (err) {
      addMessage({ role: 'assistant', text: t('ingestErr', String(err?.message || err)) });
    } finally {
      setBusy(false);
    }
  }

  // Door 2b — the "Choose folder" fallback. Not everyone can (or wants to) drag
  // an OS folder into the widget, and drag-drop can't be automated/tested. A
  // webkitdirectory picker reaches the exact same shared ingest engine, mirroring
  // the onboarding door. webkitdirectory is set imperatively (JSX-unfriendly).
  async function handleFolderPick(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length) await runIngest(() => readDirectoryFileList(files), '📁 ' + (t('assistantFolderDropped') || 'Folder'));
  }
  const pickFolder = () => { const el = folderInputRef.current; if (el) { el.webkitdirectory = true; el.multiple = true; el.value = ''; el.click(); } };

  // Fas 5: röst via Web Speech API där det finns (Chrome/Edge — Produlog är
  // desktop-tung). Mic-knappen döljs helt där stödet saknas (Safari/iOS);
  // recorder+server-transkribering är ett separat framtida spår (BACKLOG:
  // kaisa-rost-server-transkribering). Rösten FYLLER fältet — användaren
  // skickar själv (samma bekräfta-först-filosofi som allt annat).
  const SpeechRec = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : null;

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    recognitionRef.current = rec;
    rec.lang = lang === 'en' ? 'en-US' : 'sv-SE';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim();
      if (text) setInput(text);
    };
    rec.onend = () => { setListening(false); recognitionRef.current = null; inputRef.current?.focus(); };
    rec.onerror = () => { setListening(false); recognitionRef.current = null; };
    try {
      rec.start();
      setListening(true);
    } catch { /* redan startad / mic saknas — knappen återgår */ }
  }

  const enabled = isAssistantEnabled();

  // En yta utanför Kaisa (hälsoraden i tabellen) ber henne om något: öppna
  // panelen med frågan FÖRIFYLLD, inte skickad. Hon ser vad som ska hända och
  // trycker själv; AI-anropet sker först då.
  useEffect(() => {
    const onAsk = (e) => {
      const text = e.detail?.text;
      if (!text) return;
      setOpen(true);
      setInput(text);
      setTimeout(() => inputRef.current?.focus(), 50);
    };
    window.addEventListener('produlog:kaisa-ask', onAsk);
    return () => window.removeEventListener('produlog:kaisa-ask', onAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll till senaste meddelandet + fokus på fältet när panelen öppnas.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Fas 4: proaktiva förslag — beräknas när panelen öppnas, max en gång per
  // DATASIGNATUR (rad-/kolumnuppsättning): en import ska ge färska tips vid
  // nästa öppning utan sidomladdning (cowork R4 fynd 4), men oförändrat data
  // tjatar aldrig om samma sak. ALDRIG auto-apply: actionable blir samma
  // bekräfta-kort som allt annat, tips blir text + Visa mig-chip (ingen
  // auto-spotlight — ringen tänds först när användaren klickar chippen).
  const proactiveSigRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const { headers, rows } = useTableStore.getState();
    const sig = `${rows.length}|${headers.map((h) => h.id).join(',')}`;
    // Första öppningen i sessionen respekterar gamla en-gångs-gaten; därefter
    // krävs en faktisk dataändring för en ny skanning.
    if (proactiveShown && proactiveSigRef.current === sig) return;
    if (!proactiveShown && messages.length > 0) { proactiveSigRef.current = sig; return; }
    const { actionable, tips } = buildProactiveSuggestions(t);
    proactiveSigRef.current = sig;
    if (!actionable.length && !tips.length) { setProactiveShown(true); return; }
    setProactiveShown(true);
    // Omskanning i en tråd som redan hälsat ska inte hälsa igen — dubbla
    // "Hej, jag är Kaisa!"-block i samma konversation (cowork R5 nit 4b).
    addMessage({ role: 'assistant', text: t(messages.length > 0 ? 'assistantProactiveUpdate' : 'assistantProactiveIntro') });
    for (const tip of tips) {
      addMessage({ role: 'assistant', text: tip.text, showTarget: tip.target });
    }
    if (actionable.length) {
      addMessage({ role: 'assistant', proposals: actionable.map((p) => ({ ...p, state: 'pending' })) });
      for (const p of actionable) trackAgentEvent('proposed', { source: 'rules', actionType: p.action.type });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  if (!enabled) return null;

  const base = isDemo ? '/demo' : '';
  const routeForSurface = (surface) => {
    if (surface === 'catalog') return `${base}/catalog`;
    if (surface === 'images') return `${base}/images`;
    return base || '/';
  };

  function goToSurface(surface) {
    const route = routeForSurface(surface);
    if (route !== location.pathname) navigate(route);
  }

  // show_me: navigera till målets yta + ringa in kontrollen (samma mönster
  // som FAQ-chipsen i FeedbackButton).
  // "Vad saknas?" (kort `tbl-one-help-slot-kaisa`): listan med namn, bara när
  // någon ber om den. Luckorna syns redan i cellerna; det här är överblicken.
  function postGaps() {
    const { headers, rows } = useTableStore.getState();
    const { folders } = useImageStore.getState();
    const { brandName, companyName } = useProfileStore.getState();
    const { documentStyles, specialPages } = useCatalogPageStore.getState();
    const gaps = listGaps({ headers, rows, folders, brandName, companyName, documentStyles, specialPages });
    addMessage({ role: 'user', text: t('gapChip') });
    addMessage({ role: 'assistant', text: t(gaps.length ? 'gapIntro' : 'gapNone'), gaps });
  }

  function gapText(g) {
    const who = namesPhrase(g.names || [], { and: t('gapAnd'), more: (n) => t('gapMore', n) });
    switch (g.id) {
      case 'missingName': return t('gapMissingName', who);
      case 'missingPrice': return t('gapMissingPrice', who);
      case 'missingImage': return t('gapMissingImage', who);
      case 'longDescription': return t('gapLongDescription', who);
      case 'noPhotos': return t('readinessGapPhotosNone');
      case 'cover': return t('readinessGapCover');
      case 'brand': return t('readinessGapBrand');
      default: return '';
    }
  }

  function runGap(g) {
    const base = location.pathname.startsWith('/demo') ? '/demo' : '';
    if (g.action.kind === 'ask') { send(t('assistantPresetShortenCmd')); return; }
    if (g.action.kind === 'nav') { navigate(base + g.action.to); return; }
    // Visa i tabellen: filtrera till raderna (samma filter som tabellen har).
    requestTableHealthFilter(g.action.id);
    if (location.pathname !== (base || '/')) navigate(base || '/');
  }

  function doShowMe(target, label) {
    const route = routeForTarget(target, isDemo);
    if (route && route !== location.pathname) navigate(route);
    showSpotlight(target, { poll: true, label });
  }

  // export_catalog: gå till katalogen och öppna export-dialogen — själva
  // dialogen är bekräftelseytan (PDF/print/länk väljs där).
  function doExport() {
    const route = routeForSurface('catalog');
    if (route !== location.pathname) {
      navigate(route);
      // Dialogen bor i CatalogPage; vänta in mounten innan eventet.
      setTimeout(() => window.dispatchEvent(new CustomEvent('produlog:open-export')), 400);
    } else {
      window.dispatchEvent(new CustomEvent('produlog:open-export'));
    }
  }

  function answerText(p) {
    if (p.summary) return p.summary;
    if (p.action.key) return t(p.action.key, ...(p.action.values || []));
    return '';
  }

  // Rendera en uppsättning kuvert (deterministiska eller LLM — samma pipeline).
  function renderEnvelopes(envelopes) {
    const cards = envelopes.filter((p) => MUTATING_TYPES.has(p.action.type) || p.action.type === 'export_catalog');
    const answers = envelopes.filter((p) => p.action.type === 'answer');
    const showMes = envelopes.filter((p) => p.action.type === 'show_me');
    for (const a of answers) addMessage({ role: 'assistant', text: answerText(a) });
    for (const s of showMes) {
      // Svaret och etiketten ur registret (tourTargets) när routern inte gav text.
      const d = describeTarget(s.action.target, lang);
      addMessage({ role: 'assistant', text: s.action.text || (d ? d.text : t('assistantShowMeIntro')), showTarget: s.action.target, showLabel: d?.label });
      doShowMe(s.action.target, d?.label);
    }
    if (cards.length) {
      addMessage({ role: 'assistant', proposals: cards.map((p) => ({ ...p, state: 'pending' })) });
      for (const p of cards) trackAgentEvent('proposed', { source: sourceOfProposal(p), actionType: p.action.type });
    }
    return cards.length + answers.length + showMes.length > 0;
  }

  // textOverride: preset-chipsen skickar sitt kanoniska kommando genom EXAKT
  // samma pipeline som skriven text (capture-först, 0 credits) — chipen lär
  // samtidigt ut frasen. Obs: knappens onClick skickar ett event — bara
  // strängar räknas som override.
  async function send(textOverride) {
    const text = (typeof textOverride === 'string' ? textOverride : input).trim();
    if (!text || busy) return;
    if (typeof textOverride !== 'string') setInput('');

    // A pasted/typed URL is the most natural "match my brand" gesture. Catch it
    // client-side (0 credits) and offer the same in-chat ingest card as a drop,
    // instead of shipping it to the router which answers "not related to your
    // catalog" (Cowork fynd 3). urlFromText requires the WHOLE message to be a
    // URL (bare domains need a known TLD) so abbreviations like "t.ex" or a
    // sentence that merely contains a link are never hijacked.
    const urlMsg = urlFromText(text);
    if (urlMsg) {
      const cls = classifyDrop({ text: urlMsg });
      if (cls.intents?.length) {
        addMessage({ role: 'user', text });
        addMessage({ role: 'assistant', ingestChoice: { cls, payload: { url: cls.meta?.url }, count: 0 } });
        trackAgentEvent('proposed', { source: 'rules', actionType: 'brand_ingest' });
        return;
      }
    }

    addMessage({ role: 'user', text });

    // "ångra (det där)" i chatten = tryck på senaste kvittots ÅNGRA-knapp.
    // Kaisa får aldrig svara "ångra hanterar jag inte" när knappen sitter
    // två rader upp i samma panel (cowork R3 fynd 7a).
    if (/^\s*(ångra|angra|undo)(\s+(det(\s+d[äa]r)?|senaste|allt|that|last|it))?\s*[.!]?\s*$/i.test(text)) {
      const target = [...messages].reverse().find(
        (m) => m.receipt && !m.receipt.undone && m.receipt.items?.some((r) => r.ok)
      );
      if (target) {
        undoReceipt(target);
        addMessage({ role: 'assistant', text: t('assistantUndone') });
      } else {
        addMessage({ role: 'assistant', text: t('assistantNothingToUndo') });
      }
      return;
    }

    // Dirigenten: "bygg/designa hela katalogen [som X]" — matchas FÖRE den
    // stora routern (som lämnas orörd) och blir ett generate_catalog-kort.
    const conductorEnv = conductorCommand(text, buildAgentContext(), lang);
    if (conductorEnv && renderEnvelopes([conductorEnv])) return;

    // Fil 1: deterministiska regeltabellen — alltid först, 0 credits.
    const proposals = routeCommand(text, buildAgentContext(), lang);
    const unknowns = proposals.filter((p) => p.action.type === 'unknown');

    // Batch text-omskrivning: en async edge-fn-op (metered, login) — inte ett
    // deterministiskt kuvert. Kör den separat och visa en per-rad-diff.
    const rewriteIntent = proposals.find((p) => p.action.type === 'batch_text_rewrite_intent');
    if (rewriteIntent) { await handleBatchRewrite(rewriteIntent.action); return; }

    if (renderEnvelopes(proposals.filter((p) => p.action.type !== 'unknown'))) return;

    // Fil 2: LLM-routern — bara inloggade (verify_jwt + kostnadsskydd).
    const signedIn = await hasAiSession();
    if (signedIn) {
      setBusy(true);
      try {
        const res = await llmRouteCommand(text, lang);
        if (res.userError) {
          addMessage({ role: 'assistant', text: res.userError });
          return;
        }
        if (res.proposals?.length) {
          const llmUnknowns = res.proposals.filter((p) => p.action.type === 'unknown');
          if (renderEnvelopes(res.proposals.filter((p) => p.action.type !== 'unknown'))) return;
          if (llmUnknowns.length) {
            // LLM:ens reason ÄR svaret (en ärlig hel mening) — den kanoniska
            // fallback-frasen klistrades tidigare på direkt efter, ibland
            // mitt i ett kapat ord (cowork R3 fynd 6). En röst räcker.
            const reason = llmUnknowns[0].action.reason || llmUnknowns[0].summary;
            addMessage({ role: 'assistant', text: reason || t('assistantUnknown') });
            return;
          }
        }
      } catch { /* LLM-filen föll bort — ärligt vidare till hjälpen nedan */ }
      finally { setBusy(false); }
    }

    // Hjälp-fallback på samma text (en enda ingång, aldrig tyst tomhet).
    if (unknowns.length) {
      addMessage({ role: 'assistant', text: `${unknowns[0].reason || unknowns[0].summary}. ${t('assistantUnknown')}` });
      return;
    }
    const helpTarget = matchHelpTopic(text, currentRoute());
    if (helpTarget) {
      const d = describeTarget(helpTarget, lang);
      addMessage({ role: 'assistant', text: d ? d.text : t('assistantUnknown'), showTarget: helpTarget, showLabel: d?.label });
      return;
    }
    addMessage({
      role: 'assistant',
      text: t('assistantUnknown') + (signedIn ? '' : `\n\n${t('assistantGuestAiHint')}`),
    });
  }

  // Genomför en delmängd av ett meddelandes förslag (ett kort eller alla).
  function applyFromMessage(msg, ids) {
    const chosen = msg.proposals.filter((p) => ids.includes(p.id) && p.state === 'pending');
    if (!chosen.length) return;
    const mutating = chosen.filter((p) => MUTATING_TYPES.has(p.action.type));
    const exports = chosen.filter((p) => p.action.type === 'export_catalog');
    // "Fräscha upp översättningen" — panel-ägd (som export): kör om samma intent
    // med force, vilket skriver över den befintliga språkkolumnen.
    const retranslate = chosen.find((p) => p.action.type === 'confirm_retranslate');
    if (retranslate) {
      updateMessage(msg.id, {
        proposals: msg.proposals.map((p) => (p.id === retranslate.id ? { ...p, state: 'applied' } : p)),
      });
      handleBatchRewrite(retranslate.action.intent);
      return;
    }

    let receipt = null;
    if (mutating.length) {
      const { snapshot, receipts } = applyProposals(mutating);
      receipt = { items: receipts, snapshot, undone: false };
    }
    updateMessage(msg.id, {
      proposals: msg.proposals.map((p) => (ids.includes(p.id) && p.state === 'pending' ? { ...p, state: 'applied' } : p)),
    });
    for (const p of chosen) trackAgentEvent('applied', { source: sourceOfProposal(p), actionType: p.action.type });
    if (receipt) addMessage({ role: 'assistant', receipt });
    if (exports.length) doExport();

    // Fas 6: efter en filimport — kör städ-checkarna direkt när användaren
    // faktiskt bryr sig (samma deterministiska checkar som proaktiven).
    if (mutating.some((p) => p.action.type === 'import_data')) {
      const { actionable, tips } = buildProactiveSuggestions(t);
      if (actionable.length || tips.length) {
        addMessage({ role: 'assistant', text: t('assistantPostImportIntro') });
        for (const tip of tips) addMessage({ role: 'assistant', text: tip.text, showTarget: tip.target });
        if (actionable.length) {
          addMessage({ role: 'assistant', proposals: actionable.map((p) => ({ ...p, state: 'pending' })) });
          for (const p of actionable) trackAgentEvent('proposed', { source: 'rules', actionType: p.action.type });
        }
      }
    }
  }

  // Batch text-omskrivning (ton-omskrivning m.fl.): async edge-fn-op. Läser
  // målkolumnens text, kör en metered rewrite, och lägger fram resultatet som
  // ett batch_text_transform-förslag med per-rad-diff (gammal → ny, redigerbar,
  // hoppa). Login + kostnadstak gäller server-side; gäst får inloggnings-hint.
  async function handleBatchRewrite(action) {
    const signedIn = await hasAiSession();
    if (!signedIn) {
      addMessage({ role: 'assistant', text: `${t('assistantRewriteLoginHint')}\n\n${t('assistantGuestAiHint')}`, loginCta: true });
      return;
    }
    const mode = action.mode || 'rewrite';
    const { colIndex, colName, instruction, targetLang, langLabel } = action;
    const { headers, rows } = useTableStore.getState();
    const nameIdx = buildAgentContext().nameColIndex;

    // Språk-hushållning: EN kolumn per språk och baskolumn. Finns översättningen
    // redan → bränn inga tokens; fråga om användaren vill fräscha upp den
    // (ny AI-körning som SKRIVER ÖVER samma kolumn) eller behålla den som är.
    const existingVariantIdx = mode === 'translate' ? findLangVariantIndex(headers, colIndex, targetLang) : -1;
    if (existingVariantIdx >= 0 && !action.force) {
      addMessage({
        role: 'assistant',
        text: t('assistantTranslateExists', langLabel, headers[existingVariantIdx].name),
        proposals: [{
          id: `retr_${Date.now()}`,
          summary: t('assistantTranslateRefresh', langLabel),
          action: { type: 'confirm_retranslate', intent: { ...action, force: true } },
          state: 'pending',
        }],
      });
      return;
    }

    // Bygg attribut-kontext för fyll-läget: produktens övriga (icke-tomma)
    // kolumnvärden, exkl. målkolumnen + bild-/URL-kolumner. Modellen skriver
    // BARA ur dessa fakta (edge-fn:en hittar aldrig på).
    const isContextCol = (h, i) =>
      i !== colIndex && h.type !== 'image' &&
      !/bild|image|photo|foto|url|länk|link|logo|thumbnail/i.test((h.name || ''));
    const buildContext = (r) => headers
      .map((h, i) => ({ h, i, v: String(r.cells?.[i] ?? '').trim() }))
      .filter(({ h, i, v }) => v && isContextCol(h, i))
      .map(({ h, v }) => `${h.name}: ${v}`)
      .join('; ')
      .slice(0, 500);

    // fill → TOMMA celler (skriv nya); rewrite/translate → celler MED text.
    const source = rows.filter((r) => !r.hidden);
    const items = (mode === 'fill'
      ? source.filter((r) => !String(r.cells?.[colIndex] ?? '').trim())
      : source.filter((r) => String(r.cells?.[colIndex] ?? '').trim())
    ).map((r) => ({
      rowId: r.id,
      name: nameIdx >= 0 ? String(r.cells?.[nameIdx] ?? '').trim() : '',
      text: String(r.cells?.[colIndex] ?? '').trim(),
      ...(mode === 'fill' ? { context: buildContext(r) } : {}),
    }));
    // fyll kräver att produkten har NÅGOT att beskrivas ur (namn eller attribut).
    const usable = mode === 'fill' ? items.filter((it) => it.name || it.context) : items;
    if (!usable.length) {
      const emptyMsg = mode === 'fill' ? t('assistantFillNothing', colName)
        : mode === 'translate' ? t('assistantTranslateNothing', colName)
        : mode === 'extract' ? t('assistantExtractNothing', colName)
        : t('assistantRewriteNothing', colName);
      addMessage({ role: 'assistant', text: emptyMsg });
      return;
    }
    setBusy(true);
    const workingMsg = mode === 'fill' ? t(countKey('assistantFillWorking', usable.length), usable.length, colName)
      : mode === 'translate' ? t('assistantTranslateWorking', usable.length, langLabel)
      : mode === 'extract' ? t('assistantExtractWorking', usable.length, colName)
      : t('assistantRewriteWorking', usable.length, colName);
    const workingId = addMessage({ role: 'assistant', text: workingMsg });
    try {
      // EXTRAHERA skickar med befintliga (icke-bild) kolumnnamn så modellen
      // föreslår GENUINT nya attribut, inte sådant som redan har en egen kolumn.
      const existingColumns = mode === 'extract'
        ? headers.filter((h) => h.type !== 'image' && !/bild|image|photo|foto|url|länk|link|logo|thumbnail/i.test(h.name || '')).map((h) => h.name).filter(Boolean)
        : undefined;
      // Fler rader än en omgång rymmer → flera omgångar, och arbetsraden säger
      // vilken som pågår ("omgång 2 av 2"), aldrig en tyst kapning.
      const res = await batchRewrite(
        { instruction, columnName: colName, items: usable, lang, mode, targetLang, existingColumns },
        { onRound: (i, n) => updateMessage(workingId, { text: `${workingMsg} ${t('assistantBatchRound', i, n)}` }) },
      );
      if (res.userError) { addMessage({ role: 'assistant', text: res.userError }); return; }
      if (res.error) { addMessage({ role: 'assistant', text: t(mode === 'extract' ? 'assistantExtractFailed' : 'assistantRewriteFailed') }); return; }
      // En senare omgång fallerade: säg hur långt det kom innan granskningen visas.
      if (res.partial) {
        addMessage({ role: 'assistant', text: t('assistantBatchPartial', res.partial.done, res.partial.total) + (res.partial.userError ? ` ${res.partial.userError}` : '') });
      }
      const textById = new Map(usable.map((it) => [it.rowId, it.text]));
      const nameById = new Map(usable.map((it) => [it.rowId, it.name]));

      // EXTRAHERA: svaret är kolumner + per-rad värde-arrayer (inte text-edits).
      // Guard: en äldre deployad edge-fn (utan extract-mode) svarar utan
      // columns → ärligt fel i stället för fel-applicering.
      if (mode === 'extract') {
        const columns = (res.columns || []).map((c) => String(c ?? '').trim()).filter(Boolean);
        if (!columns.length) { addMessage({ role: 'assistant', text: t('assistantExtractNoChange') }); return; }
        // Sanningsenlig review: applyren skriver BARA tomma celler (ny kolumn
        // eller befintlig tom cell). Räkna ut det HÄR så korten aldrig visar en
        // rad som sedan tyst hoppas — annars ser en no-op ut som ett fel.
        const eq = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
        const colTargetIdx = columns.map((name) => { const i = headers.findIndex((h) => eq(h.name, name)); return i; });
        const rowById = new Map(rows.map((r) => [r.id, r]));
        const isWritable = (colIdx, rowId) => {
          const ci = colTargetIdx[colIdx];
          if (ci < 0) return true;                                    // ny kolumn → allt tomt
          const row = rowById.get(rowId);
          return !!row && !String(row.cells?.[ci] ?? '').trim();      // befintlig → bara tom cell
        };
        // Behåll bara kolumner som har minst en skrivbar, icke-tom cell.
        const keepIdx = columns
          .map((_c, i) => i)
          .filter((i) => (res.edits || []).some((e) => Array.isArray(e.values) && String(e.values[i] ?? '').trim() && textById.has(e.rowId) && isWritable(i, e.rowId)));
        const keepCols = keepIdx.map((i) => columns[i]);
        const exRows = (res.edits || [])
          .filter((e) => textById.has(e.rowId) && Array.isArray(e.values))
          .map((e) => ({
            rowId: e.rowId,
            name: nameById.get(e.rowId) || '',
            values: keepIdx.map((i) => (isWritable(i, e.rowId) ? String(e.values[i] ?? '').trim() : '')),
          }))
          .filter((r) => r.values.some((v) => v.trim()));
        if (!keepCols.length || !exRows.length) { addMessage({ role: 'assistant', text: t('assistantExtractNoChange') }); return; }
        addMessage({
          role: 'assistant',
          proposals: [{
            id: `ex_${Date.now()}`,
            summary: t('assistantExtractReview', exRows.length, keepCols.join(' · ')),
            action: { type: 'extract_columns', columns: keepCols, rows: exRows, colName },
            state: 'pending',
          }],
        });
        trackAgentEvent('proposed', { source: 'edge', actionType: 'extract_columns' });
        return;
      }
      // För översättning skrivs resultatet till en NY grupperad variant-kolumn,
      // inte över bas-cellen → oldValue = original (visas som referens, inte
      // överskrivs). För fill är oldValue tom. För rewrite = befintlig text.
      const edits = (res.edits || [])
        .filter((e) => textById.has(e.rowId) && String(e.text ?? '').trim() &&
          (mode === 'translate' || String(e.text ?? '') !== textById.get(e.rowId)))
        .map((e) => ({ rowId: e.rowId, colIndex, name: nameById.get(e.rowId) || '', oldValue: textById.get(e.rowId), newValue: String(e.text) }));
      if (!edits.length) {
        const noneMsg = mode === 'fill' ? t('assistantFillNoChange')
          : mode === 'translate' ? t('assistantTranslateNoChange') : t('assistantRewriteNoChange');
        addMessage({ role: 'assistant', text: noneMsg });
        return;
      }
      // Översättning → add_language_column (skapar variant-kolumnen + fyller).
      // MEN finns kolumnen redan (användaren valde "fräscha upp") skrivs samma
      // kolumn om via batch_text_transform → aldrig en dubblett per språk.
      // fill/rewrite → batch_text_transform (skriver i samma kolumn).
      const transformAction = mode !== 'translate'
        ? { type: 'batch_text_transform', edits, colName, mode }
        : existingVariantIdx >= 0
          ? { type: 'batch_text_transform', mode: 'translate', colName: headers[existingVariantIdx].name,
              edits: edits.map((e) => ({ ...e, colIndex: existingVariantIdx, oldValue: rows.find((r) => r.id === e.rowId)?.cells?.[existingVariantIdx] || '' })) }
          : { type: 'add_language_column', edits, baseColIndex: colIndex, baseColName: colName, targetLang, langLabel };
      const summary = mode === 'fill' ? t(countKey('assistantFillReview', edits.length), edits.length, colName)
        : mode === 'translate'
          ? (existingVariantIdx >= 0
              ? t('assistantTranslateReviewRefresh', edits.length, headers[existingVariantIdx].name)
              : t('assistantTranslateReview', edits.length, langLabel))
        : t('assistantRewriteReview', edits.length, colName);
      addMessage({
        role: 'assistant',
        proposals: [{ id: `rw_${Date.now()}`, summary, action: transformAction, state: 'pending' }],
      });
      trackAgentEvent('proposed', { source: 'edge', actionType: transformAction.type });
    } catch {
      addMessage({ role: 'assistant', text: t('assistantRewriteFailed') });
    } finally {
      setBusy(false);
    }
  }

  // Genomför en granskad batch: applicera bara icke-hoppade rader, med den (ev.
  // redigerade) texten. Samma applyProposals-väg → kvitto + Ångra ärvs.
  function applyBatch(msg, p) {
    const rowState = batchState[p.id] || {};
    const finalEdits = p.action.edits
      .filter((e) => !rowState[e.rowId]?.skip)
      .map((e) => ({ ...e, newValue: rowState[e.rowId]?.value != null ? rowState[e.rowId].value : e.newValue }));
    if (!finalEdits.length) { dismissProposal(msg, p.id); return; }
    const appliedSummary = p.action.type === 'add_language_column'
      ? t('assistantTranslateApplied', finalEdits.length, p.action.langLabel || '')
      : p.action.mode === 'translate'
      ? t('assistantTranslateRefreshed', finalEdits.length, p.action.colName || '')
      : p.action.mode === 'fill'
      ? t(countKey('assistantFillApplied', finalEdits.length), finalEdits.length, p.action.colName || '')
      : t('assistantRewriteApplied', finalEdits.length, p.action.colName || '');
    const applied = {
      ...p,
      summary: appliedSummary,
      action: { ...p.action, edits: finalEdits },
    };
    const { snapshot, receipts } = applyProposals([applied]);
    updateMessage(msg.id, {
      proposals: msg.proposals.map((x) => (x.id === p.id ? { ...x, state: 'applied' } : x)),
    });
    trackAgentEvent('applied', { source: 'edge', actionType: 'batch_text_transform' });
    addMessage({ role: 'assistant', receipt: { items: receipts, snapshot, undone: false } });
  }

  // Genomför en granskad extrahering: bara icke-hoppade rader, med (ev.
  // redigerade) värden. batchState per rad: { skip, values: { [colIdx]: v } }.
  // Samma applyProposals-väg → kvitto + Ångra ärvs.
  function applyExtract(msg, p) {
    const rowState = batchState[p.id] || {};
    const finalRows = p.action.rows
      .filter((r) => !rowState[r.rowId]?.skip)
      .map((r) => ({
        ...r,
        values: r.values.map((v, i) => {
          const ov = rowState[r.rowId]?.values?.[i];
          return ov != null ? ov : v;
        }),
      }))
      .filter((r) => r.values.some((v) => String(v ?? '').trim()));
    if (!finalRows.length) { dismissProposal(msg, p.id); return; }
    const applied = {
      ...p,
      summary: t('assistantExtractApplied', finalRows.length, p.action.columns.join(' · ')),
      action: { ...p.action, rows: finalRows },
    };
    const { snapshot, receipts } = applyProposals([applied]);
    updateMessage(msg.id, {
      proposals: msg.proposals.map((x) => (x.id === p.id ? { ...x, state: 'applied' } : x)),
    });
    trackAgentEvent('applied', { source: 'edge', actionType: 'extract_columns' });
    addMessage({ role: 'assistant', receipt: { items: receipts, snapshot, undone: false } });
  }

  function dismissProposal(msg, id) {
    const prop = msg.proposals.find((p) => p.id === id);
    updateMessage(msg.id, {
      proposals: msg.proposals.map((p) => (p.id === id && p.state === 'pending' ? { ...p, state: 'dismissed' } : p)),
    });
    if (prop) trackAgentEvent('dismissed', { source: sourceOfProposal(prop), actionType: prop.action.type });
  }

  function pickCandidate(msg, prop, rowId) {
    const cand = prop.candidates.find((c) => c.rowId === rowId);
    if (!cand) return;
    const prev = prop.candidates.find((c) => c.rowId === prop.action.rowId);
    updateMessage(msg.id, {
      proposals: msg.proposals.map((p) => (p.id === prop.id
        ? {
          ...p,
          action: { ...p.action, rowId: cand.rowId },
          // Kvittot byggs från summaryn — håll den i synk med valet.
          summary: prev ? p.summary.replace(prev.label, cand.label) : p.summary,
        }
        : p)),
    });
    // Re-pick = rättelsesignal (Fas 3): spara som correction-minne så
    // framtida LLM-tolkningar löser samma referens rätt direkt.
    if (prev && prev.rowId !== cand.rowId) {
      trackAgentEvent('corrected', { source: sourceOfProposal(prop), actionType: prop.action.type });
      const msgs = useAssistantStore.getState().messages;
      const idx = msgs.findIndex((m) => m.id === msg.id);
      const userText = [...msgs.slice(0, idx)].reverse().find((m) => m.role === 'user')?.text || '';
      saveAgentMemory('correction', userText
        ? `Korrigering: med "${userText.slice(0, 80)}" menade användaren produkten "${cand.label}" (inte "${prev.label}").`
        : `Korrigering: vid tvetydig produktreferens menade användaren "${cand.label}" (inte "${prev.label}").`);
    }
  }

  function undoReceipt(msg) {
    if (!msg.receipt?.snapshot || msg.receipt.undone) return;
    restoreAgentSnapshot(msg.receipt.snapshot);
    updateMessage(msg.id, { receipt: { ...msg.receipt, undone: true } });
    // The "Generated for you" rail describes the design that was just reverted —
    // leaving it up claims a design that no longer exists and undermines the undo.
    // Clearing when empty is a no-op, so this is safe for any receipt.
    useGenerationStore.getState().clearDecisions();
    trackAgentEvent('undone', { actionType: msg.receipt.items?.[0]?.summary ? 'receipt' : null });
  }

  // Start a fresh Kaisa thread. The proactive "build the whole catalog?" offer
  // only fires on an empty thread, and the thread lives per BRAND — so after the
  // first generation it never reappears (e.g. in a new catalog). This resets the
  // gate and re-scans immediately, so a new odesignad katalog gets the offer
  // again. (The open-effect won't refire on its own — the panel is already open.)
  function newThread() {
    useAssistantStore.getState().clearThread();
    proactiveSigRef.current = null;
    const { actionable, tips } = buildProactiveSuggestions(t);
    setProactiveShown(true);
    if (!actionable.length && !tips.length) return;
    addMessage({ role: 'assistant', text: t('assistantProactiveIntro') });
    for (const tip of tips) addMessage({ role: 'assistant', text: tip.text, showTarget: tip.target });
    if (actionable.length) {
      addMessage({ role: 'assistant', proposals: actionable.map((p) => ({ ...p, state: 'pending' })) });
      for (const p of actionable) trackAgentEvent('proposed', { source: 'rules', actionType: p.action.type });
    }
  }

  // Preset-chips (Fas 2-rest): kanoniska batch-transform-kommandon som chips
  // ovanför inputfältet — visas bara när det finns en beskrivnings-kolumn med
  // text (samma heuristik som routingen), så de aldrig pekar in i tomma luften.
  // Klick = skicka frasen genom vanliga send() (capture-först, bekräfta-först).
  const TRANSFORM_PRESETS = [
    ['assistantPresetShorten', 'assistantPresetShortenCmd'],
    ['assistantPresetEven', 'assistantPresetEvenCmd'],
    ['assistantPresetCleanup', 'assistantPresetCleanupCmd'],
    ['assistantPresetExtract', 'assistantPresetExtractCmd'],
  ];
  let showPresets = false;
  let showGapChip = false;
  if (open) {
    try {
      const { headers, rows } = useTableStore.getState();
      const di = descriptionColumnIndex(headers);
      showPresets = di >= 0 && rows.some((r) => !r.hidden && String(r.cells?.[di] ?? '').trim());
      showGapChip = rows.some((r) => !r.hidden && (r.cells || []).some((c) => String(c ?? '').trim()));
    } catch { /* table store unavailable — chips stay hidden */ }
  }

  const mono9 = { fontSize: 9, letterSpacing: '0.08em' };
  const btnSmall = {
    fontSize: 10, letterSpacing: '0.05em', padding: '5px 10px', cursor: 'pointer',
    background: 'var(--accent)', color: 'var(--bg)', border: 0,
  };
  const btnGhost = {
    ...btnSmall, background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)',
  };

  return (
    <>
      {/* FAB */}
      <button
        onClick={() => setOpen(!open)}
        title={t('assistantTooltip')}
        aria-label={t('assistantTooltip')}
        data-tour="assistant"
        style={{
          position: 'fixed', right: fabRight, bottom: fabBottom, zIndex: 90,
          width: 42, height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: open ? 'var(--bg-2)' : 'var(--accent)', color: open ? 'var(--accent)' : 'var(--bg)',
          border: open ? '1px solid var(--accent)' : 0, borderRadius: 21, cursor: 'pointer',
          boxShadow: '0 6px 18px -6px rgba(0,0,0,0.45)',
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l1.7 4.6L18.3 9l-4.6 1.4L12 15l-1.7-4.6L5.7 9l4.6-1.4L12 3z" />
          <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" />
        </svg>
      </button>

      {/* Chatt-panel */}
      {open && (
        <div
          className="pl-grid-menu border rounded-lg"
          // Claims the keyboard while the panel is open. DataTable listens on
          // `document`, so without this marker a click in here that misses the
          // textarea let the next keystroke land in the active grid cell —
          // overwriting product data silently. See DataTable's pointerdown guard.
          data-keyboard-scope="assistant"
          // Stabil krok för regressionstestet. Måste vara SKILD från
          // data-keyboard-scope: ett test som lokaliserar panelen via vakten
          // kan inte bevisa att vakten fungerar — det faller då på att
          // lokatorn försvann, inte på att data skrevs över.
          data-testid="assistant-panel"
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          style={{
            // Telefonen: ett helskärmsark som en vanlig chatt, inte en svävande
            // ruta mitt på sidan (Calle 2026-12-02: "helt kaos … likt en mobil
            // chatt-dialog"). Ritat på förslags-canvasen 2026-12-02.
            ...(isMobile ? {
              position: 'fixed', inset: 0, zIndex: 120, width: '100%', height: '100dvh',
              paddingBottom: 'env(safe-area-inset-bottom)',
            } : {
              position: 'fixed', right: fabRight, bottom: 68, zIndex: 91,
              // dvh = den synliga höjden; vh räknas i iOS utan verktygsfälten.
              width: PANEL_W, maxWidth: 'calc(100vw - 36px)', height: 460, maxHeight: 'calc(100dvh - 120px)',
            }),
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            outline: dragOver ? '2px dashed var(--accent)' : 'none', outlineOffset: -4,
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: isMobile ? '12px 8px 10px 16px' : '10px 13px 9px', borderBottom: '1px solid var(--rule-2)' }}>
            <span className="pl-mono pl-caps" style={{ ...mono9, fontSize: 10, color: 'var(--fg)' }}>{t('assistantName')}</span>
            {messages.length > 0 && (
              <button
                onClick={newThread}
                className="pl-mono pl-caps"
                style={{ marginLeft: 'auto', ...mono9, fontSize: 8.5, color: 'var(--fg-3)', background: 'transparent', border: '1px solid var(--rule-2)', borderRadius: 5, padding: '3px 7px', cursor: 'pointer' }}
                title={t('assistantNewThreadHint')}
              >{t('assistantNewThread')}</button>
            )}
            <button
              onClick={() => setOpen(false)}
              style={{ marginLeft: messages.length > 0 ? 6 : 'auto', width: isMobile ? 44 : 20, height: isMobile ? 44 : 20, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, color: 'var(--fg-3)', cursor: 'pointer', fontSize: 13 }}
              aria-label={t('close')}
            >✕</button>
          </div>

          {/* Tråd */}
          <div ref={threadRef} style={{ flex: 1, overflowY: 'auto', padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 9 }}>
            {messages.length === 0 && (
              <div style={{ fontSize: isMobile ? 14 : 11.5, color: 'var(--fg-2)', lineHeight: 1.55, whiteSpace: 'pre-line' }}>
                {t(aiSession === false ? 'assistantGreetingGuest' : 'assistantGreeting', greetingProductName())}
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                {/* Ren text-bubbla */}
                {m.text && (
                  <div style={{
                    maxWidth: '88%', fontSize: 11.5, lineHeight: 1.5, padding: '7px 10px',
                    background: m.role === 'user' ? 'var(--accent)' : 'var(--bg-3)',
                    color: m.role === 'user' ? 'var(--bg)' : 'var(--fg)',
                    border: m.role === 'user' ? 0 : '1px solid var(--rule-2)',
                    whiteSpace: 'pre-line',
                  }}>
                    {m.text}
                  </div>
                )}
                {/* Vad vi läste av ur sajten — under kvittotexten, samma
                    komponent som paste-overlayn använder. */}
                {m.read && (
                  <div style={{ marginTop: 6, maxWidth: '96%' }}>
                    <InterpretationPanel read={m.read} host={m.host} compact />
                  </div>
                )}
                {/* "Vad saknas?": en rad per lucka, med namn och en knapp. */}
                {m.gaps?.length > 0 && (
                  <div data-kaisa-gaps style={{ marginTop: 6, maxWidth: '96%', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {m.gaps.map((g) => (
                      <div key={g.id} data-kaisa-gap={g.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, lineHeight: 1.4, padding: '6px 9px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)' }}>
                        <span style={{ flex: 1, color: 'var(--fg)' }}>{gapText(g)}</span>
                        <button
                          onClick={() => runGap(g)}
                          className="pl-mono"
                          style={{ flexShrink: 0, fontSize: 10, padding: '3px 8px', border: '1px solid var(--accent)', color: 'var(--accent)', background: 'transparent', cursor: 'pointer' }}
                        >
                          {t(g.action.kind === 'ask' ? 'gapShorten' : g.action.kind === 'nav' ? 'gapOpen' : 'gapShow')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {/* show_me-chip under ett hjälpsvar */}
                {m.showTarget && (
                  <button
                    onClick={() => doShowMe(m.showTarget, m.showLabel)}
                    className="pl-mono"
                    style={{ marginTop: 5, fontSize: 10, padding: '3px 8px', border: '1px solid var(--accent)', color: 'var(--accent)', background: 'transparent', borderRadius: 4, cursor: 'pointer' }}
                  >
                    {t('helperShowMe')}
                  </button>
                )}
                {/* Clickable log-in when Kaisa's answer was gated on an account —
                    the hint used to be dead text (cowork fynd 10). Opens the same
                    signup gate the save/export actions use. */}
                {m.loginCta && (
                  <button
                    onClick={() => useGuestModal.getState().show({ reason: typeof m.loginCta === 'string' ? m.loginCta : 'save' })}
                    className="pl-mono"
                    style={{ marginTop: 5, fontSize: 10, padding: '3px 8px', border: '1px solid var(--accent)', color: 'var(--bg)', background: 'var(--accent)', borderRadius: 4, cursor: 'pointer' }}
                  >
                    {m.loginCta === 'styleMatch' ? t('ingestLogin') : t('assistantLoginCta')}
                  </button>
                )}

                {/* Brand-ingest "Aha, this looks like…" choice card — Kaisa
                    offers replace / add columns / match style / library / both
                    right in the conversation. */}
                {m.ingestChoice && (
                  <div style={{ width: '100%', border: '1px solid var(--rule-2)', background: 'var(--bg-3)', padding: '8px 10px' }}>
                    <div style={{ fontSize: 11.5, color: 'var(--fg)', lineHeight: 1.45 }}>
                      <span style={{ color: 'var(--accent)' }}>{t('ingestAha')} </span>{t(m.ingestChoice.cls.question, m.ingestChoice.count)}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 }}>
                      {m.ingestChoice.cls.intents.map((it) => {
                        const meta = INGEST_INTENT_META[it.token] || { label: it.token, desc: it.token };
                        const chosen = m.ingestChoice.chosen;
                        const highlight = it.primary && !chosen;
                        return (
                          <button
                            key={it.token}
                            disabled={!!chosen || busy}
                            onClick={() => runChosenIntent(m, it.token)}
                            className="pl-mono"
                            style={{
                              textAlign: 'left', padding: '7px 9px',
                              border: '1px solid ' + (highlight ? 'var(--accent)' : 'var(--rule-2)'),
                              background: highlight ? 'var(--accent)' : 'transparent',
                              color: highlight ? 'var(--bg)' : 'var(--fg)',
                              opacity: chosen && chosen !== it.token ? 0.4 : 1,
                              cursor: chosen ? 'default' : 'pointer',
                            }}
                          >
                            <div style={{ fontWeight: 600, fontSize: 11.5 }}>{t(meta.label)}{chosen === it.token ? ' ✓' : ''}</div>
                            <div style={{ fontSize: 10, color: highlight ? 'var(--bg)' : 'var(--fg-3)', marginTop: 2 }}>{t(meta.desc)}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Förslagskort (ConfirmDiff) */}
                {m.proposals && (
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {m.proposals.map((p) => (
                      <div key={p.id} style={{ border: '1px solid var(--rule-2)', background: 'var(--bg-3)', padding: '8px 10px', opacity: p.state === 'dismissed' ? 0.45 : 1 }}>
                        <div style={{ fontSize: 11.5, color: 'var(--fg)', lineHeight: 1.45 }}>{p.summary}</div>
                        {p.reason && <div style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 3, lineHeight: 1.4 }}>{p.reason}</div>}
                        {p.action.type === 'extract_columns' ? (
                          /* Extrahering: per-rad kort med ett litet fält per attribut-kolumn */
                          p.state === 'pending' ? (
                            <>
                              <div className="pl-scroll-x-hidden" style={{ maxHeight: 260, overflowY: 'auto', marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {p.action.rows.map((r) => {
                                  const rs = (batchState[p.id] || {})[r.rowId] || {};
                                  const skip = !!rs.skip;
                                  return (
                                    <div key={r.rowId} style={{ border: '1px solid var(--rule-2)', padding: '5px 6px', opacity: skip ? 0.4 : 1 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'baseline' }}>
                                        <span className="pl-mono pl-caps" style={{ ...mono9, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name || '—'}</span>
                                        <button
                                          className="pl-mono pl-caps"
                                          style={{ ...mono9, background: 'transparent', border: 0, color: skip ? 'var(--accent)' : 'var(--fg-3)', cursor: 'pointer', flexShrink: 0 }}
                                          onClick={() => setBatchState((s) => ({ ...s, [p.id]: { ...(s[p.id] || {}), [r.rowId]: { ...rs, skip: !skip } } }))}
                                        >
                                          {skip ? t('assistantRewriteInclude') : t('assistantRewriteSkip')}
                                        </button>
                                      </div>
                                      {p.action.columns.map((c, i) => (
                                        <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
                                          <span className="pl-mono pl-caps" style={{ ...mono9, color: 'var(--fg-4)', flexShrink: 0, width: 76, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c}>{c}</span>
                                          <input
                                            value={rs.values?.[i] != null ? rs.values[i] : r.values[i]}
                                            disabled={skip}
                                            onChange={(ev) => { const nv = ev.target.value; setBatchState((s) => { const prevRs = (s[p.id] || {})[r.rowId] || {}; return { ...s, [p.id]: { ...(s[p.id] || {}), [r.rowId]: { ...prevRs, values: { ...(prevRs.values || {}), [i]: nv } } } }; }); }}
                                            style={{ flex: 1, minWidth: 0, fontSize: 11, background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--rule-2)', padding: '2px 5px' }}
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  );
                                })}
                              </div>
                              <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                                <button className="pl-mono pl-caps" style={btnSmall} onClick={() => applyExtract(m, p)}>{t('assistantApply')}</button>
                                <button className="pl-mono pl-caps" style={btnGhost} onClick={() => dismissProposal(m, p.id)}>{t('assistantDismiss')}</button>
                              </div>
                            </>
                          ) : (
                            <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                              <span className="pl-mono pl-caps" style={{ ...mono9, color: p.state === 'applied' ? 'var(--accent)' : 'var(--fg-3)' }}>
                                {p.state === 'applied' ? t('assistantApplied') : t('assistantDismissed')}
                              </span>
                            </div>
                          )
                        ) : (p.action.type === 'batch_text_transform' || p.action.type === 'add_language_column') ? (
                          /* Batch text-transform / översättning: per-rad-diff (källa → ny, redigerbar, hoppa) */
                          p.state === 'pending' ? (
                            <>
                              <div className="pl-scroll-x-hidden" style={{ maxHeight: 260, overflowY: 'auto', marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {p.action.edits.map((e) => {
                                  const rs = (batchState[p.id] || {})[e.rowId] || {};
                                  const skip = !!rs.skip;
                                  const val = rs.value != null ? rs.value : e.newValue;
                                  return (
                                    <div key={e.rowId} style={{ border: '1px solid var(--rule-2)', padding: '5px 6px', opacity: skip ? 0.4 : 1 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'baseline' }}>
                                        <span className="pl-mono pl-caps" style={{ ...mono9, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name || '—'}</span>
                                        <button
                                          className="pl-mono pl-caps"
                                          style={{ ...mono9, background: 'transparent', border: 0, color: skip ? 'var(--accent)' : 'var(--fg-3)', cursor: 'pointer', flexShrink: 0 }}
                                          onClick={() => setBatchState((s) => ({ ...s, [p.id]: { ...(s[p.id] || {}), [e.rowId]: { ...rs, skip: !skip } } }))}
                                        >
                                          {skip ? t('assistantRewriteInclude') : t('assistantRewriteSkip')}
                                        </button>
                                      </div>
                                      {e.oldValue
                                        ? <div style={{ fontSize: 10, color: 'var(--fg-4)', textDecoration: p.action.type === 'add_language_column' ? 'none' : 'line-through', marginTop: 2, lineHeight: 1.35 }}>{e.oldValue}</div>
                                        : <div style={{ fontSize: 10, color: 'var(--fg-4)', fontStyle: 'italic', marginTop: 2 }}>{t('assistantFillEmptyBefore')}</div>}
                                      <textarea
                                        value={val}
                                        disabled={skip}
                                        rows={2}
                                        onChange={(ev) => { const nv = ev.target.value; setBatchState((s) => ({ ...s, [p.id]: { ...(s[p.id] || {}), [e.rowId]: { ...rs, value: nv } } })); }}
                                        style={{ width: '100%', fontSize: 11, marginTop: 3, background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--rule-2)', padding: '3px 5px', resize: 'vertical', lineHeight: 1.4 }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                              <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                                <button className="pl-mono pl-caps" style={btnSmall} onClick={() => applyBatch(m, p)}>{t('assistantApply')}</button>
                                <button className="pl-mono pl-caps" style={btnGhost} onClick={() => dismissProposal(m, p.id)}>{t('assistantDismiss')}</button>
                              </div>
                            </>
                          ) : (
                            <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                              <span className="pl-mono pl-caps" style={{ ...mono9, color: p.state === 'applied' ? 'var(--accent)' : 'var(--fg-3)' }}>
                                {p.state === 'applied' ? t('assistantApplied') : t('assistantDismissed')}
                              </span>
                            </div>
                          )
                        ) : (
                          <>
                            {/* Kandidat-väljare vid osäker match */}
                            {p.candidates && p.state === 'pending' && (
                              <div style={{ marginTop: 6 }}>
                                <div className="pl-mono pl-caps" style={{ ...mono9, color: 'var(--fg-3)', marginBottom: 3 }}>{t('assistantWhich')}</div>
                                <select
                                  value={p.action.rowId}
                                  onChange={(e) => pickCandidate(m, p, e.target.value)}
                                  style={{ width: '100%', fontSize: 11, padding: '4px 6px', background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}
                                >
                                  {p.candidates.map((c) => <option key={c.rowId} value={c.rowId}>{c.label}</option>)}
                                </select>
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                              {p.state === 'pending' ? (
                                <>
                                  <button className="pl-mono pl-caps" style={btnSmall} onClick={() => applyFromMessage(m, [p.id])}>{t('assistantApply')}</button>
                                  <button className="pl-mono pl-caps" style={btnGhost} onClick={() => dismissProposal(m, p.id)}>{t('assistantDismiss')}</button>
                                </>
                              ) : (
                                <span className="pl-mono pl-caps" style={{ ...mono9, color: p.state === 'applied' ? 'var(--accent)' : 'var(--fg-3)' }}>
                                  {p.state === 'applied' ? t('assistantApplied') : t('assistantDismissed')}
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                    {m.proposals.filter((p) => p.state === 'pending').length > 1 && (
                      <button
                        className="pl-mono pl-caps"
                        style={{ ...btnSmall, alignSelf: 'flex-start' }}
                        onClick={() => applyFromMessage(m, m.proposals.filter((p) => p.state === 'pending').map((p) => p.id))}
                      >
                        {t('assistantApplyAll')}
                      </button>
                    )}
                  </div>
                )}

                {/* Kvitto */}
                {m.receipt && (
                  <div style={{ width: '100%', border: '1px solid var(--rule-2)', background: 'var(--bg-3)', padding: '8px 10px' }}>
                    <div className="pl-mono pl-caps" style={{ ...mono9, color: m.receipt.items.some((r) => r.ok) ? 'var(--accent)' : 'var(--warn, #ff8a5c)', marginBottom: 5 }}>
                      {m.receipt.items.some((r) => r.ok) ? t('assistantReceiptHeading') : t('assistantReceiptHeadingFailed')}
                    </div>
                    {m.receipt.items.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => r.nav && goToSurface(r.nav)}
                        style={{
                          display: 'block', width: '100%', textAlign: 'left', padding: '3px 0',
                          background: 'transparent', border: 0, cursor: r.nav ? 'pointer' : 'default',
                          fontSize: 11, lineHeight: 1.45,
                          color: r.ok ? 'var(--fg)' : 'var(--warn, #ff8a5c)',
                          textDecoration: r.nav ? 'underline' : 'none', textUnderlineOffset: 2,
                        }}
                      >
                        {r.ok ? '· ' : '✕ '}{r.summary}{!r.ok ? ` — ${t('assistantFailed')}` : ''}
                      </button>
                    ))}
                    {m.receipt.items.some((r) => r.ok) && m.receipt.undone && (
                      <div style={{ marginTop: 6 }}>
                        <span className="pl-mono pl-caps" style={{ ...mono9, color: 'var(--fg-3)' }}>{t('assistantUndone')}</span>
                      </div>
                    )}
                    {/* Ångra visas bara när snapshot finns kvar (samma session) —
                        en persisterad tråd (efter omladdning) tappar snapshot. */}
                    {m.receipt.items.some((r) => r.ok) && !m.receipt.undone && m.receipt.snapshot && (
                      <div style={{ marginTop: 6 }}>
                        <button className="pl-mono pl-caps" style={btnGhost} onClick={() => undoReceipt(m)}>{t('assistantUndo')}</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div style={{ alignSelf: 'flex-start', fontSize: 11.5, color: 'var(--fg-3)', padding: '7px 10px', fontStyle: 'italic' }}>
                {t('assistantThinking')}
              </div>
            )}
          </div>

          {/* Preset-chips: batch-transform-genvägar (skickar kanoniska kommandon) */}
          {(showPresets || showGapChip) && (!isMobile || messages.length === 0) && (
            <div style={{ display: 'flex', gap: 5, padding: '7px 13px 0', overflowX: 'auto', scrollbarWidth: 'none', flexShrink: 0, borderTop: '1px solid var(--rule-2)' }}>
              {showGapChip && (
                <button
                  data-kaisa-gap-chip
                  className="pl-mono pl-caps"
                  disabled={busy}
                  onClick={postGaps}
                  style={{ ...mono9, flexShrink: 0, padding: '3px 8px', background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)', borderRadius: 10, cursor: 'pointer' }}
                >
                  ✦ {t('gapChip')}
                </button>
              )}
              {showPresets && TRANSFORM_PRESETS.map(([labelKey, cmdKey]) => (
                <button
                  key={labelKey}
                  className="pl-mono pl-caps"
                  disabled={busy}
                  onClick={() => send(t(cmdKey))}
                  style={{ ...mono9, flexShrink: 0, padding: '3px 8px', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)', borderRadius: 3, cursor: 'pointer', whiteSpace: 'nowrap', opacity: busy ? 0.5 : 1 }}
                >
                  ✦ {t(labelKey)}
                </button>
              ))}
            </div>
          )}

          {/* Telefonen: "+" fäller ut fil, mapp och mikrofon som en rad med ord. */}
          {isMobile && plusOpen && (
            <div data-kaisa-plus-row style={{ display: 'flex', gap: 8, padding: '10px 12px 0', borderTop: '1px solid var(--rule-2)' }}>
              <button onClick={() => { setPlusOpen(false); fileInputRef.current?.click(); }} style={{ ...btnGhost, flex: 1, padding: '10px 6px', fontSize: 12 }}>{t('kaisaPlusFile')}</button>
              <button onClick={() => { setPlusOpen(false); pickFolder(); }} style={{ ...btnGhost, flex: 1, padding: '10px 6px', fontSize: 12 }}>{t('kaisaPlusFolder')}</button>
              {SpeechRec && <button onClick={() => { setPlusOpen(false); toggleMic(); }} style={{ ...btnGhost, flex: 1, padding: '10px 6px', fontSize: 12 }}>{t('kaisaPlusMic')}</button>}
            </div>
          )}
          {/* Input */}
          <div style={{ display: 'flex', gap: 7, padding: isMobile ? '10px 12px' : '9px 13px', borderTop: (showPresets || showGapChip || (isMobile && plusOpen)) ? 0 : '1px solid var(--rule-2)' }}>
            {isMobile && (
              <button
                onClick={() => setPlusOpen((o) => !o)}
                aria-expanded={plusOpen}
                aria-label={t('kaisaPlusTitle')}
                title={t('kaisaPlusTitle')}
                data-kaisa-plus
                style={{ width: 44, flexShrink: 0, fontSize: 20, lineHeight: 1, background: plusOpen ? 'var(--bg-3)' : 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', borderRadius: 22, cursor: 'pointer' }}
              >{plusOpen ? '×' : '+'}</button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              style={{ display: 'none' }}
              onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
            />
            {!isMobile && <button
              onClick={() => fileInputRef.current?.click()}
              title={t('assistantAttach')}
              aria-label={t('assistantAttach')}
              data-testid="assistant-attach"
              style={{ width: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)', cursor: 'pointer' }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>}
            <input
              ref={folderInputRef}
              type="file"
              style={{ display: 'none' }}
              onChange={handleFolderPick}
            />
            {!isMobile && <button
              onClick={pickFolder}
              title={t('assistantPickFolder')}
              aria-label={t('assistantPickFolder')}
              data-testid="assistant-pick-folder"
              style={{ width: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)', cursor: 'pointer' }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </button>}
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
              placeholder={listening ? t('assistantListening') : t('assistantPlaceholder')}
              style={{ flex: 1, minWidth: 0, fontSize: isMobile ? 16 : 12, padding: isMobile ? '10px 14px' : '7px 10px', borderRadius: isMobile ? 22 : 0, background: 'var(--bg-3)', border: `1px solid ${listening ? 'var(--accent)' : 'var(--rule-2)'}`, color: 'var(--fg)', outline: 'none' }}
            />
            {SpeechRec && !isMobile && (
              <button
                onClick={toggleMic}
                title={listening ? t('assistantListening') : t('assistantMic')}
                aria-label={listening ? t('assistantListening') : t('assistantMic')}
                data-testid="assistant-mic"
                style={{
                  width: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: listening ? 'var(--accent)' : 'transparent',
                  color: listening ? 'var(--bg)' : 'var(--fg-3)',
                  border: '1px solid ' + (listening ? 'var(--accent)' : 'var(--rule-2)'), cursor: 'pointer',
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
                </svg>
              </button>
            )}
            <button
              onClick={send}
              disabled={!input.trim()}
              className="pl-mono pl-caps"
              style={{ ...btnSmall, ...(isMobile ? { borderRadius: 22, padding: '0 16px', minHeight: 44 } : {}), opacity: input.trim() ? 1 : 0.5 }}
            >
              {t('assistantSend')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
