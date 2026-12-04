// Public, UNAUTHENTICATED catalog viewer for /share/:id.
// Mounted outside AuthGuard (see main.jsx). Fetches a self-contained
// snapshot via SECURITY DEFINER RPCs, seeds the catalog stores, and
// reuses the existing bare CatalogPage render — no duplicated render code.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import CatalogPage from '../catalog/CatalogPage';
import PresentationView from './PresentationView';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import { hydrateSelectedColumns } from '../../lib/catalogColumnsDoc';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { getShareMeta, getSharedCatalog, logShareEvent } from '../../lib/shareCatalog';
import { migrateStoredMetaKeys } from '../../lib/categoryMetaKeys';
import { buildProductLinkMap, rowIdFromElementId, shouldLinkProducts, clickTarget } from '../../lib/productLinks';

// Random per-tab session key (sessionStorage) — lets the owner count unique
// visits without any cookie/fingerprint of the viewer.
function shareSessionKey(id) {
  const k = `produlog-share-session-${id}`;
  try {
    let v = sessionStorage.getItem(k);
    if (!v) { v = crypto.randomUUID(); sessionStorage.setItem(k, v); }
    return v;
  } catch {
    return '';
  }
}

// Logs 'open' once, then 'page_view' per page as it scrolls into view (60%
// visible, once per page per mount). Pages mount asynchronously while the
// pagination engine measures, so a MutationObserver keeps attaching.
function useShareAnalytics(id, active) {
  useEffect(() => {
    if (!active || !id) return;
    const session = shareSessionKey(id);
    logShareEvent(id, 'open', null, session);

    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const n = Number(e.target.getAttribute('data-page'));
        if (Number.isNaN(n) || seen.has(n)) continue;
        seen.add(n);
        logShareEvent(id, 'page_view', n + 1, session); // 1-indexed for humans
      }
    }, { threshold: 0.6 });

    const observed = new WeakSet();
    const attach = () => {
      document.querySelectorAll('[data-page]').forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        io.observe(el);
      });
    };
    attach();
    const mo = new MutationObserver(attach);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => { io.disconnect(); mo.disconnect(); };
  }, [id, active]);
}

// 🔑 KATALOGEN LEDER TILL BUTIKEN, INTE TILL EN EGEN KASSA (kort
// `share-product-links-to-shop`, Fable-dom 2026-11-04). Varje varumärke vi
// mött har en kassa; vi lägger ingen andra bredvid den.
//
// Inga renderare rörs. Alla mallar ger sina element id:t `row-<radens id>::…`
// (kort, namn, bild, cell), så EN delegerad lyssnare räcker för alla mallar.
// Markören sätts med en genererad stilregel för exakt de rader som har en
// giltig adress, så ett kort utan länk ser aldrig klickbart ut.
// Bara här, i delningsvyn: editorn och PDF:en (render-pdf går via /…?bare=1,
// aldrig via /share) ser ingen skillnad.
function useProductLinks(id, active) {
  useEffect(() => {
    if (!active || !id) return undefined;
    const ds = useCatalogPageStore.getState().documentStyles || {};
    if (!shouldLinkProducts(ds)) return undefined;
    const { headers, rows } = useTableStore.getState();
    const links = buildProductLinkMap(headers, rows);
    if (!links.size) return undefined;

    const style = document.createElement('style');
    style.setAttribute('data-share-product-links', '');
    style.textContent = [...links.keys()]
      .map((rid) => `[data-element-id^="row-${CSS.escape(rid)}::"]`)
      .join(',\n') + ' { cursor: pointer; }';
    document.head.appendChild(style);

    const session = shareSessionKey(id);
    const open = (e) => {
      if (e.type === 'auxclick' && e.button !== 1) return;
      if (e.target.closest('a[href]')) return; // badgen och andra riktiga länkar
      const el = e.target.closest('[data-element-id^="row-"]');
      const rid = el && rowIdFromElementId(el.getAttribute('data-element-id'));
      const href = rid && links.get(rid);
      if (!href) return;
      e.preventDefault();
      logShareEvent(id, 'product_click', null, session, clickTarget(href));
      window.open(href, '_blank', 'noopener,noreferrer');
    };
    document.addEventListener('click', open);
    document.addEventListener('auxclick', open);
    return () => {
      document.removeEventListener('click', open);
      document.removeEventListener('auxclick', open);
      style.remove();
    };
  }, [id, active]);
}

function setMeta(name, content, attr = 'name') {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function seedStores(snapshot) {
  if (!snapshot) return;
  if (snapshot.table) {
    // Lager 2-migrering på DELNINGSVÄGEN. Länkar som publicerades före
    // 2026-08-25 bär namn-nycklad kategorimetadata; utan detta hade en redan
    // utskickad länk plötsligt visat kategorier utan bild eller beskrivning.
    // Idempotent → nyare snapshots påverkas inte.
    const t = snapshot.table;
    const migrated = migrateStoredMetaKeys(t.headers, {
      categoryDescriptions: t.categoryDescriptions,
      categoryImages: t.categoryImages,
    });
    useTableStore.setState(migrated.changed
      ? { ...t, categoryDescriptions: migrated.categoryDescriptions, categoryImages: migrated.categoryImages }
      : t);
  }
  if (snapshot.catalog) useCatalogPageStore.setState(snapshot.catalog);
  if (snapshot.profile) useProfileStore.setState(snapshot.profile);
  if (snapshot.images) useImageStore.setState({ ...snapshot.images, hydrated: true });
  if (snapshot.uiPrefs) useUiPrefsStore.setState(snapshot.uiPrefs);
  // Katalogens eget kolumnval följer med i länken (kort `catalog-owns-its-columns`):
  // utan det såg mottagaren automatiskt valda fält, inte de ägaren valt.
  hydrateSelectedColumns({ readOnly: true });
}

// `?bare=1` = render-pdf:s huvudlösa webbläsare. Då ritas bara sidorna: ingen
// läsarram, ingen mätning (en PDF är ingen öppning) och inga knappar.
function isBareRender() {
  return typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('bare') === '1';
}

// Butikens adress som värdnamn ("bjorkandberries.com"), eller '' om den saknas.
function shopHost(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

// 🔑 SIDAN RYMS PÅ TELEFONEN (kort `share-viewer-reads-like-a-catalog`, mätt
// 2026-11-05: 794 px sida i ett 390 px fönster = sidledsscroll). Skalan läggs
// som transform på en EGEN behållare runt katalogen, aldrig som CSS-zoom: en
// transform påverkar inte offsetHeight/offsetWidth, så pagineringsmotorns
// mätningar är exakt desamma som i editorn och PDF:en. Ytterbehållaren får den
// skalade höjden, annars hade sidan haft en tom svans lika lång som skillnaden.
const STAGE_GUTTER = 12;
function useFitToWidth(active) {
  const stageRef = useRef(null);
  const [fit, setFit] = useState({ scale: 1, width: 0, height: 0 });
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const area = document.getElementById('print-area');
    if (!stage || !area) return;
    const w = area.offsetWidth;
    if (!w) return;
    const scale = Math.min(1, (window.innerWidth - STAGE_GUTTER * 2) / w);
    const height = stage.offsetHeight;
    setFit((f) => (f.scale === scale && f.width === w && f.height === height ? f : { scale, width: w, height }));
  }, []);
  useLayoutEffect(() => {
    if (!active) return undefined;
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    const mo = new MutationObserver(measure);
    if (stageRef.current) mo.observe(stageRef.current, { childList: true, subtree: true });
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', measure); };
  }, [active, measure]);
  return { stageRef, fit };
}

// "Download PDF": samma render-pdf som exportdialogen, med delningens egen
// adress (publik, se isPublicPath i functions/api/render-pdf.js). Tar ~30 s,
// så knappen säger att den jobbar och vad som gick fel om det gick fel.
function useSharePdf(id, filename) {
  const [state, setState] = useState('idle'); // idle | working | error | busy
  const download = useCallback(async () => {
    if (state === 'working') return;
    setState('working');
    try {
      const res = await fetch('/api/render-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: `/share/${id}`, filename, format: 'A4' }),
      });
      if (res.status === 503) { setState('busy'); return; }
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      try { logShareEvent(id, 'pdf_download', null, shareSessionKey(id)); } catch { /* mätning blockerar aldrig */ }
      setState('idle');
    } catch {
      setState('error');
    }
  }, [id, filename, state]);
  return { state, download };
}

export default function ShareViewer() {
  const { id } = useParams();
  // `?owner=1` — länken vi skickar till någon vars EGEN butik katalogen är
  // byggd av. Läses ur URL:en, inte ur databasen: markören hör till hur länken
  // delades, inte till katalogen. Samma resurs kan skickas till handlaren
  // (ägare) och vidare till hens inköpare (mottagare), och då ska de mötas av
  // olika saker.
  const isOwnerLink = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('owner') === '1';
  const [phase, setPhase] = useState('loading'); // loading | password | ready | notfound | expired | error
  const [meta, setMetaState] = useState(null);
  const [display, setDisplay] = useState(null); // { recipient_name, show_powered_by }
  // Provlänkens rad (snapshot.try finns): ägardörren öppnar en EGEN kopia av
  // just den här katalogen i stället för en ny butiksinläsning (kort
  // share-edit-door-to-try). Ingen ny data: samma rad, adressen /try/<id>.
  const [isTryRow, setIsTryRow] = useState(false);
  // Kort custom-send-is-a-presentation-page: a row with snapshot.presentation is a sales page for
  // one picture, not a catalog. Nothing is seeded into the editor stores.
  const [presentation, setPresentation] = useState(null);
  const [password, setPassword] = useState('');
  const [pwError, setPwError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const seeded = useRef(false);

  const bare = isBareRender();
  useShareAnalytics(id, phase === 'ready' && !bare);
  useProductLinks(id, phase === 'ready' && !bare);
  const { stageRef, fit } = useFitToWidth(phase === 'ready' && !bare);
  // Förstora i telefonen (mottagarpasset 2026-12-04: produktnamnen ~5,7 px i
  // 390 px). Knapp eller dubbeltryck växlar mellan hela sidan och full storlek,
  // och punkten under fingret står kvar. Nypa-zoom fungerar fortfarande.
  const [big, setBig] = useState(false);
  const shelfRef = useRef(null);
  const zoomAnchor = useRef(null);
  const toggleBig = (clientX, clientY) => {
    const shelf = shelfRef.current;
    if (shelf) {
      const r = shelf.getBoundingClientRect();
      const x = clientX != null ? clientX - r.left : window.innerWidth / 2;
      const y = clientY != null ? clientY - r.top : window.innerHeight / 2 - r.top;
      const from = big ? 1 : fit.scale;
      const to = big ? fit.scale : 1;
      zoomAnchor.current = { x, y, left: shelf.scrollLeft, top: r.top, k: to / from };
    }
    setBig((b) => !b);
  };
  useLayoutEffect(() => {
    const z = zoomAnchor.current;
    const shelf = shelfRef.current;
    if (!z || !shelf) return;
    zoomAnchor.current = null;
    shelf.scrollLeft = Math.max(0, (z.left + z.x) * z.k - z.x);
    const r = shelf.getBoundingClientRect();
    window.scrollBy(0, (r.top + z.y * z.k) - (z.top + z.y));
  }, [big]);
  const profileForBar = phase === 'ready' ? useProfileStore.getState() : null;
  const brandLabel = (profileForBar?.brandName || profileForBar?.companyName || meta?.title || '').trim();
  const host = shopHost(profileForBar?.websiteUrl);
  const pdfName = `${(brandLabel || 'catalog').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'catalog'}.pdf`;
  const pdf = useSharePdf(id, pdfName);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const m = await getShareMeta(id);
        if (cancelled) return;
        if (!m || !m.row_exists) { setPhase('notfound'); return; }
        if (m.expired) { setPhase('expired'); return; }
        setMetaState(m);
        document.title = m.og_title || m.title || 'Shared catalog';
        setMeta('description', m.og_description, 'name');
        setMeta('og:title', m.og_title || m.title, 'property');
        setMeta('og:description', m.og_description, 'property');
        setMeta('og:image', m.og_image, 'property');
        if (m.has_password) { setPhase('password'); return; }
        const row = await getSharedCatalog(id, null);
        if (cancelled) return;
        if (!row || !row.snapshot) { setPhase('error'); return; }
        if (row.snapshot.presentation) { setPresentation(row.snapshot.presentation); setPhase('ready'); return; }
        seedStores(row.snapshot);
        seeded.current = true;
        setIsTryRow(!!row.snapshot.try);
        // render-pdf väntar på den här signalen innan den räknar sidorna klara.
        try { window.__produlog_data_synced = true; } catch { /* ignore */ }
        setDisplay({ recipient_name: row.recipient_name, show_powered_by: row.show_powered_by });
        setPhase('ready');
      } catch {
        if (!cancelled) setPhase('error');
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  async function submitPassword(e) {
    e.preventDefault();
    setSubmitting(true);
    setPwError(false);
    try {
      const row = await getSharedCatalog(id, password);
      if (!row || !row.snapshot) { setPwError(true); setSubmitting(false); return; }
      if (row.snapshot.presentation) { setPresentation(row.snapshot.presentation); setPhase('ready'); return; }
      seedStores(row.snapshot);
      seeded.current = true;
      setIsTryRow(!!row.snapshot.try);
      setDisplay({ recipient_name: row.recipient_name, show_powered_by: row.show_powered_by });
      setPhase('ready');
    } catch {
      setPwError(true);
      setSubmitting(false);
    }
  }

  if (phase === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center pl-themed-screen">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (phase === 'notfound' || phase === 'expired' || phase === 'error') {
    const msg = phase === 'expired'
      ? 'This share link has expired.'
      : phase === 'notfound'
        ? 'This share link does not exist.'
        : 'Something went wrong loading this catalog.';
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-6 gap-2 pl-themed-screen">
        <p className="text-lg font-medium" style={{ color: 'var(--fg)' }}>{msg}</p>
        <p className="text-sm" style={{ color: 'var(--fg-3)' }}>Ask the sender for an updated link.</p>
      </div>
    );
  }

  if (phase === 'password') {
    return (
      <div className="min-h-screen flex items-center justify-center pl-themed-screen px-6">
        <form onSubmit={submitPassword} className="w-full max-w-sm space-y-4">
          <div className="text-center space-y-1">
            <h1 className="text-lg font-medium" style={{ color: 'var(--fg)' }}>{meta?.title || 'Protected catalog'}</h1>
            <p className="text-sm" style={{ color: 'var(--fg-3)' }}>This catalog is password-protected.</p>
          </div>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => { setPassword(e.target.value); setPwError(false); }}
            placeholder="Password"
            className="w-full rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2"
            style={{
              background: 'var(--bg-2)',
              color: 'var(--fg)',
              border: `1px solid ${pwError ? 'var(--bad)' : 'var(--rule-2)'}`,
            }}
          />
          {pwError && <p className="text-xs" style={{ color: 'var(--bad)' }}>Incorrect password.</p>}
          <button
            type="submit"
            disabled={submitting || !password}
            className="w-full text-sm py-2.5 rounded-lg disabled:opacity-40"
            style={{ background: 'var(--fg)', color: 'var(--bg)' }}
          >
            {submitting ? 'Unlocking…' : 'View catalog'}
          </button>
        </form>
      </div>
    );
  }

  // ready — stores seeded; reuse the bare catalog render.
  // render-pdf (?bare=1): bara sidorna, exakt som PDF-vägen alltid sett dem.
  if (bare) {
    return seeded.current ? <CatalogPage forceBare /> : null;
  }

  // Ägardörren: bara på `?owner=1` och bara när butikens adress är känd. Den
  // leder till Produlogs onboarding med butiken redan inläst (mätt 2026-11-05:
  // landar på "bjorkandberries.com, de första 24 av 50 produkterna" + EN knapp).
  // På en provlänks rad leder dörren till provkopian (designen följer med,
  // ingen väntan), oavsett om butikens adress är känd.
  const doorHref = !isOwnerLink
    ? null
    : isTryRow
      ? `/try/${encodeURIComponent(id)}`
      : host
        ? `/demo/onboarding?feed=${encodeURIComponent(`https://${host}`)}&ref=owner&sid=${encodeURIComponent(id)}`
        : null;
  const canDownload = !meta?.has_password;
  const pdfLabel = pdf.state === 'working'
    ? 'Preparing PDF… (about 30 s)'
    : pdf.state === 'busy'
      ? 'Busy right now, try again'
      : pdf.state === 'error'
        ? 'Could not make the PDF, try again'
        : 'Download PDF';
  if (presentation) {
    // Reply = product_click with target 'reply' (the event kinds are fixed by a check constraint;
    // no migration for a first version). "Made with" = badge_click, as on the catalog page.
    return (
      <PresentationView p={presentation} id={id}
        onReply={() => { try { logShareEvent(id, 'product_click', null, shareSessionKey(id), 'reply'); } catch { /* never block */ } }}
        onWeb={() => { try { logShareEvent(id, 'product_click', null, shareSessionKey(id), 'web'); } catch { /* never block */ } }}
        onMade={() => { try { logShareEvent(id, 'badge_click', null, shareSessionKey(id)); } catch { /* never block */ } }} />
    );
  }
  const scaled = fit.scale < 1;
  const stageScale = scaled && !big ? fit.scale : 1;

  return (
    // `pl-share-view`: läsrummet runt PDF-vägens bare-rendering (kort
    // `share-viewer-reads-like-a-catalog`, Fable-dom 2026-11-05): mörk neutral
    // bakgrund som en delad PDF i Drive/Canva, katalogen är det enda som syns,
    // allt annat viskar. CSS i index.css. PDF:en (?bare=1) går grenen ovan.
    <div className="min-h-screen flex flex-col pl-share-view">
      <header className="pl-share-bar" data-share-bar>
        <span className="pl-share-bar-brand">{brandLabel}</span>
        {canDownload && (
          <button
            type="button"
            className="pl-share-bar-btn"
            data-share-pdf
            onClick={pdf.download}
            disabled={pdf.state === 'working'}
            aria-busy={pdf.state === 'working'}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 2v8m0 0L4.5 6.5M8 10l3.5-3.5M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {pdfLabel}
          </button>
        )}
      </header>
      {doorHref && (
        <a
          href={doorHref}
          target="_blank"
          rel="noopener noreferrer"
          className="pl-share-door"
          data-share-owner-door
          data-share-door-kind={isTryRow ? 'try' : 'shop'}
          onClick={() => { try { logShareEvent(id, 'door_click', null, shareSessionKey(id), isTryRow ? 'try' : null); } catch { /* aldrig blockera länken */ } }}
        >
          {isTryRow ? (
            <>{host ? `Made from ${host}. ` : ''}<span>Change the logo and colours yourself: opens your own copy, no account needed →</span></>
          ) : (
            <>This catalog was made from {host}. <span>Make your own version: Produlog opens with your shop already loaded →</span></>
          )}
        </a>
      )}
      {display?.recipient_name && (
        <div className="pl-share-recipient">
          Prepared for {display.recipient_name}
        </div>
      )}
      <div
        // Skalad: fast höjd = den skalade katalogens. `flex-1` (basis 0 i en
        // kolumn) hade skrivit över höjden och lämnat 5 000 px tom svans (mätt).
        // Förstorad: full höjd och sidledsscroll i den här hyllan.
        ref={shelfRef}
        data-share-shelf
        onDoubleClick={scaled ? (e) => toggleBig(e.clientX, e.clientY) : undefined}
        className={scaled ? 'min-w-0' : 'flex-1 min-w-0'}
        style={scaled ? { height: fit.height * stageScale + (big ? STAGE_GUTTER : 0), overflowX: big ? 'auto' : 'hidden', overflowY: 'hidden', flex: 'none', touchAction: 'manipulation' } : undefined}
      >
        <div
          ref={stageRef}
          data-share-stage
          style={scaled
            ? { width: fit.width, transform: stageScale !== 1 ? `scale(${stageScale})` : undefined, transformOrigin: 'top left', marginLeft: STAGE_GUTTER }
            : undefined}
        >
          {seeded.current && <CatalogPage forceBare />}
        </div>
      </div>
      {scaled && (
        <button type="button" onClick={() => toggleBig()} aria-pressed={big} data-share-zoom
          title="Shows the page at full size so the text is easy to read. Double-tap the page does the same."
          className="pl-share-zoom">
          {big ? 'Fit page' : 'Zoom in'}
        </button>
      )}
      {/* 🔑 BADGEN ÄR LOOPEN, INTE EN ARTIGHET (kort `share-powered-by-loop`).
          Raden fanns redan och är medvetet stillsam — Calles regel: känns en
          delad katalog reklamig används den inte, och då finns ingen loop alls.
          Så formen rörs inte: samma tunna rad, samma ton, ingen bar, inga
          färger. Tre saker som saknades läggs till, och de är alla osynliga:

          1. `?ref=share` — landningen kan möta MOTTAGAREN i stället för
             handlaren. Den som fått en katalog är per definition i branschen;
             det är den varmaste trafik vi någonsin får.
          2. `share_badge_click` i samma share_events-ström som open/page_view.
             Utan mätning finns ingen loop, bara en förhoppning — och ägaren
             kan äntligen se att hens länk drog in någon.
          3. "create yours" — EN gest tillagd. Utan den är raden en signatur;
             med den är den en dörr. `rel=noopener` för att det öppnas i ny flik.

          `sid` är delnings-id:t, inte något om personen: samma integritetsregel
          som resten av share_events (per LÄNK, aldrig per människa).

          🔑 EN TREDJE KONTEXT: `?owner=1` (kortet `share-url-carries-the-brand`).
          När VI bygger en katalog av NÅGON ANNANS butik och skickar den till
          hen — den kalla outreach-gesten, mätt på Gustav/goatlane 2026-09-03 —
          är hen varken handlare-främling eller mottagare av någon annans
          katalog. Hen tittar på SINA egna produkter. "Like that catalog? Make
          yours." vore då fel i sak: den ÄR hens. Markören bärs i länken vi
          skickar, inte i databasen, så gesten kostar ingen migrering och Calle
          styr den genom hur han klistrar adressen. */}
      {display?.show_powered_by !== false && (
        <div className="pl-share-badge">
          Made with{' '}
          <a
            href={`https://getprodulog.com/?ref=${isOwnerLink ? 'owner' : 'share'}&sid=${encodeURIComponent(id)}`}
            target="_blank"
            // `noreferrer` kostar inget här: kontexten bärs av ?ref=share i
            // URL:en, inte av Referer-huvudet — så vi tappar ingen mätning på
            // att stänga läckan.
            rel="noopener noreferrer"
            data-share-badge
            onClick={() => { try { logShareEvent(id, 'badge_click', null, shareSessionKey(id)); } catch { /* aldrig blockera länken */ } }}
            className="underline underline-offset-2"
          >
            Produlog
          </a>{' '}
          — create yours
        </div>
      )}
    </div>
  );
}
