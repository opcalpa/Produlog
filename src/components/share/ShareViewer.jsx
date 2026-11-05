// Public, UNAUTHENTICATED catalog viewer for /share/:id.
// Mounted outside AuthGuard (see main.jsx). Fetches a self-contained
// snapshot via SECURITY DEFINER RPCs, seeds the catalog stores, and
// reuses the existing bare CatalogPage render — no duplicated render code.

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import CatalogPage from '../catalog/CatalogPage';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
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
  const [password, setPassword] = useState('');
  const [pwError, setPwError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const seeded = useRef(false);

  useShareAnalytics(id, phase === 'ready');
  useProductLinks(id, phase === 'ready');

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
        seedStores(row.snapshot);
        seeded.current = true;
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
      seedStores(row.snapshot);
      seeded.current = true;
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
  return (
    // `pl-share-view`: läsarens ram runt PDF-vägens bare-rendering (kort
    // `share-viewer-reads-like-a-catalog`). Bare är byggt för en skrivare —
    // vänsterställt, vitt, editorns hovringsramar kvar — så delningsvyn lägger
    // sin egen ram ovanpå med CSS i index.css. PDF:en (/…?bare=1) ser ingen skillnad.
    <div className="min-h-screen flex flex-col pl-share-view">
      {display?.recipient_name && (
        <div className="w-full text-center text-[11px] tracking-wide uppercase py-2" style={{ color: 'var(--fg-3)', borderBottom: '1px solid var(--rule)' }}>
          Prepared for {display.recipient_name}
        </div>
      )}
      <div className="flex-1 min-w-0">
        {seeded.current && <CatalogPage forceBare />}
      </div>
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
        <div className="w-full text-center text-[11px] text-gray-400 py-3 border-t border-gray-100">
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
            className="text-gray-600 hover:text-gray-900 underline underline-offset-2"
          >
            Produlog
          </a>{' '}
          — create yours
        </div>
      )}
    </div>
  );
}
