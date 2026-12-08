import { useEffect, useRef, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Navigation from '../layout/Navigation';
import OnboardingWizard from '../onboarding/OnboardingWizard';
import TablePage from '../table/TablePage';
import CatalogPage from '../catalog/CatalogPage';
import ImagesPage from '../images/ImagesPage';
import ProfilePage from '../profile/ProfilePage';
import CustomStudioPage from '../customizer/CustomStudioPage';
import ProfileDrawer from '../profile/ProfileDrawer';
import SpotlightOverlay from '../layout/SpotlightOverlay';
import NoticeHost from '../common/NoticeHost';
import DialogHost from '../common/DialogHost';
import AssistantWidget from '../assistant/AssistantWidget';
import BrandIngestOverlay from '../ingest/BrandIngestOverlay';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { supabase } from '../../lib/supabase';
import { getGuestWorkspaceId, wsKey, BASE_KEYS } from '../../lib/workspaceKey';
import { refreshGuestWork } from '../../lib/guestClaim';
import { defaultHeaders, defaultRows } from '../../data/sampleData';
import { sampleImageFolders } from '../../data/sampleImages';
import { DemoProvider } from './DemoContext';
import DemoBanner from './DemoBanner';
import DemoBrandPicker from './DemoBrandPicker';
import GuestSignupModal from './GuestSignupModal';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { runTryDoor, tryIdFromPath, tryDoorFor } from '../../lib/tryLink';
import { listGuestBrands } from '../../lib/guestBrands';
import useAppTheme from '../../hooks/useAppTheme';
import PanelBoundary from '../common/PanelBoundary';

// Demo account email (data from this account is loaded for public visitors):
// demo@getprodulog.com

const STORAGE_KEYS = [
  'produlog-data',
  'produlog-catalog-pages',
  'produlog-profile',
  'produlog-images',
  'produlog-onboarding-done',
  'produlog-ui-prefs',
  // Demovarumärkets stämpel följer tabellen (kort demo-says-what-is-kept): återställs
  // tabellen när demot lämnas måste stämpeln det också, annars tror nästa besök att
  // den återställda tabellen är gästens demoarbete.
  'produlog-demo-work-seed',
  'produlog-demo-work-sig',
];

/**
 * Load demo account's saved data from Supabase.
 * Falls back to hardcoded sample data if unavailable.
 */
async function loadDemoAccountData() {
  try {
    // Find demo user ID
    // We can't query auth.users directly, so we query user_data table
    // which has user_id. We look for any user_data entry and check.
    // Alternative: hardcode the demo user ID.

    const results = {};

    // Query without auth — we need a different approach.
    // Since user_data has RLS, we can't read other users' data.
    // Solution: create a public_demo_data table or use a Supabase function.
    // For now: try to load via the anon key with a special demo endpoint.

    // Simplest approach: store demo data in a public table
    const { data, error } = await supabase
      .from('demo_data')
      .select('store_key, data')
      .order('updated_at', { ascending: false });

    if (error || !data || data.length === 0) return null;

    for (const row of data) {
      results[row.store_key] = row.data;
    }

    return results;
  } catch {
    return null;
  }
}

// Does localStorage already hold a catalog worth rendering? True only when the
// products key carries actual rows — the stores write their key on every boot,
// so "the key exists" proves nothing. Deliberately narrow: a false positive
// would render an empty page instead of the demo.
// 🔑 Läs via wsKey, inte basnyckeln: en gäst som läst in SIN butik har raderna
// under `ws-guest<id>-produlog-data`, och render-pdf seedar gästpekaren. Med
// den hårdkodade basnyckeln såg PDF-renderaren ingen katalog, laddade
// demokontot och exporterade Swedign med gästens filnamn (Calle 2026-11-01,
// watchesgalo.com).
function hasSeededCatalog() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.table));
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.rows) && parsed.rows.length > 0
      && Array.isArray(parsed?.headers) && parsed.headers.length > 0;
  } catch {
    return false;
  }
}

export default function DemoPage() {
  useAppTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const backupRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [brand, setBrand] = useState(null); // chosen demo brand (A.4 picker)
  const [tryError, setTryError] = useState(null); // kort plg-try-link: gone | expired | password | failed
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    // 1. Back up current localStorage
    const backup = {};
    STORAGE_KEYS.forEach((key) => {
      backup[key] = localStorage.getItem(key);
    });
    backupRef.current = backup;
    localStorage.setItem('produlog-onboarding-done', '1');

    async function init() {
      const bareMode = new URLSearchParams(window.location.search).get('bare') === '1';
      // Interactive demo: restore a previously-picked brand (survives reload via
      // sessionStorage), otherwise wait for the brand picker. The demo_data path
      // below is bare/headless only (PDF export), so it stays unchanged.
      if (!bareMode) {
        // Direct-link into the onboarding demo (/demo/onboarding) must NOT show
        // the brand picker (cowork fynd 1: cold load landed in "pick a brand").
        // It's a fresh "spreadsheet in, catalog out" flow, so enter a BLANK guest
        // sandbox — no demo-brand identity/cover to bleed into the generated
        // catalog (cowork fynd 2). Unknown seed id → enterGuestMode just flips
        // isGuest without hydrating any brand.
        // Provlänken (kort `plg-try-link`): /demo/try/<id> lägger en delad
        // katalog i besökarens EGET gästvarumärke och går dit avsändaren
        // pekade. Före allt annat: den bestämmer själv vilket utrymme som gäller.
        const tryId = tryIdFromPath(window.location.pathname);
        // Kort try-link-redirect-not-shareable: en kopierad adress (`/demo/custom?row=13&try=<id>`)
        // i en webbläsare som inte har den länkens kopia aktiv går genom dörren först, så
        // mottagaren ser samma produkt som avsändaren.
        if (!tryId) {
          const activeId = getGuestWorkspaceId();
          const activeSid = listGuestBrands().find((b) => b.id === activeId)?.sid || null;
          const door = tryDoorFor(window.location.search, activeSid);
          if (door) { window.location.replace(door); return; }
        }
        if (tryId) {
          await useWorkspaceStore.getState().enterGuestMode('__onboarding_blank__');
          const res = await runTryDoor(tryId, new URLSearchParams(window.location.search).get('p'));
          if (res.reload) { window.location.reload(); return; }
          if (res.reloadTo) { window.location.replace(`/demo${res.next}`); return; }
          if (res.next) {
            setBrand('__onboarding__');
            setLoading(false);
            try { window.__produlog_data_synced = true; } catch { /* ignore */ }
            navigateRef.current(`/demo${res.next}`, { replace: true });
            return;
          }
          setTryError(res.error || 'failed');
          setLoading(false);
          return;
        }
        const path = window.location.pathname.replace(/^\/demo/, '').replace(/\/$/, '');
        if (path === '/onboarding') {
          await useWorkspaceStore.getState().enterGuestMode('__onboarding_blank__');
          setBrand('__onboarding__');
          setLoading(false);
          try { window.__produlog_data_synced = true; } catch { /* ignore */ }
          return;
        }
        // 🔑 HENNES EGET VARUMÄRKE ÖVERLEVER EN OMLADDNING (kort
        // `demo-save-loses-the-work`). Ett gäst-workspace-id betyder att
        // besökaren läst in SIN butik eller sitt kalkylark i sandlådan —
        // arbetet ligger kvar under `ws-guest<id>-` och stores hydrerar det
        // själva. Utan den här grenen föll en omladdning tillbaka till
        // varumärkesväljaren och katalogen såg ut att vara borta, trots att den
        // låg på disk. Mätt 2026-09-04 mot prod: en reload på /demo/catalog
        // nollade en färdig Tekla-katalog.
        // INTE i bare-läget: den vägen är PDF-renderarens och rör basnycklarna.
        if (getGuestWorkspaceId()) {
          // Seedlöst id → enterGuestMode flippar bara `isGuest` och hydrerar
          // ingenting (useWorkspaceStore.js:76). Stores läser själva ur
          // `ws-guest<id>-`-nycklarna vid init.
          await useWorkspaceStore.getState().enterGuestMode('__onboarding_blank__');
          // Ett återbesök är aktivitet: 30-dagarshorisonten (kort
          // `adopt-guest-work-30-days`) räknas från i dag.
          refreshGuestWork();
          setBrand('__onboarding__');
          setLoading(false);
          try { window.__produlog_data_synced = true; } catch { /* ignore */ }
          return;
        }
        const saved = sessionStorage.getItem('produlog-demo-brand');
        if (saved) {
          // RESTORE, not pick: keep whatever the guest imported into this
          // sandbox instead of stamping the sample back over it.
          await useWorkspaceStore.getState().enterGuestMode(saved, { keepExistingWork: true });
          setBrand(saved);
        } else if (path === '/custom') {
          // Kort custom-guest-lands-in-the-studio (Calle 2026-11-13): a link to the studio is a
          // stated intent. A fresh guest lands IN the studio (blank sandbox, the studio loads a
          // shoe itself), never in the catalog's brand picker.
          await useWorkspaceStore.getState().enterGuestMode('__onboarding_blank__');
          setBrand('__onboarding__');
        }
        setLoading(false);
        try { window.__produlog_data_synced = true; } catch { /* ignore */ }
        return;
      }

      // BARE MODE IS THE PDF RENDERER. It arrives with the user's own catalog
      // already seeded into localStorage by /api/render-pdf — and everything
      // below this line used to overwrite exactly those keys with the demo
      // account's data. That is why three different edited catalogs produced
      // byte-identical PDFs: the export rendered the demo seed every time, no
      // matter what the user had built.
      //
      // So: if real work is already present, render THAT and load nothing. The
      // demo-account path stays untouched for the case it was written for — a
      // bare render with an empty storage (the public demo export).
      if (hasSeededCatalog()) {
        setLoading(false);
        try { window.__produlog_data_synced = true; } catch { /* ignore */ }
        return;
      }

      // 2. Try loading demo account data from Supabase (bare/headless)
      const cloudData = await loadDemoAccountData();

      if (cloudData) {
        // Use cloud data from demo account
        if (cloudData['produlog-data']?.headers) {
          useTableStore.setState({
            headers: cloudData['produlog-data'].headers,
            rows: cloudData['produlog-data'].rows || [],
            categoryImages: cloudData['produlog-data'].categoryImages || {},
            categoryDescriptions: cloudData['produlog-data'].categoryDescriptions || {},
          });
          localStorage.setItem('produlog-data', JSON.stringify(cloudData['produlog-data']));
        }

        if (cloudData['produlog-profile']) {
          const state = useProfileStore.getState();
          Object.entries(cloudData['produlog-profile']).forEach(([k, v]) => {
            if (v && typeof state[k] !== 'function') state.setField?.(k, v);
          });
        }

        if (cloudData['produlog-images']?.folders) {
          useImageStore.setState({ folders: cloudData['produlog-images'].folders });
          localStorage.setItem('produlog-images', JSON.stringify(cloudData['produlog-images']));
        }

        if (cloudData['produlog-catalog-pages']?.specialPages) {
          useCatalogPageStore.setState({
            specialPages: cloudData['produlog-catalog-pages'].specialPages,
            pageOrder: cloudData['produlog-catalog-pages'].pageOrder || useCatalogPageStore.getState().pageOrder,
            documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...cloudData['produlog-catalog-pages'].documentStyles },
            ...(cloudData['produlog-catalog-pages']._nextId ? { _nextId: cloudData['produlog-catalog-pages']._nextId } : {}),
          });
          localStorage.setItem('produlog-catalog-pages', JSON.stringify(cloudData['produlog-catalog-pages']));
        }

        if (cloudData['produlog-ui-prefs']) {
          useUiPrefsStore.getState().setPrefs(cloudData['produlog-ui-prefs']);
        }
      } else {
        // 3. Fallback to hardcoded sample data
        const sampleTableData = { headers: defaultHeaders, rows: defaultRows, categoryImages: {}, categoryDescriptions: {} };
        useTableStore.setState(sampleTableData);
        localStorage.setItem('produlog-data', JSON.stringify(sampleTableData));

        const sampleProfile = {
          companyName: 'Nordic Botanics', brandName: 'Nordic Botanics',
          companyAddress: 'Storgatan 12', postalCode: '114 51', city: 'Stockholm', country: 'Sweden',
          websiteUrl: 'https://nordicbotanics.se',
          brandColors: [{ name: 'Primary', hex: '#1a5c3a' }, { name: 'Secondary', hex: '#f5e6d3' }, { name: 'Accent', hex: '#d4a574' }],
        };
        const profileState = useProfileStore.getState();
        Object.entries(sampleProfile).forEach(([key, value]) => {
          if (typeof profileState[key] !== 'function') profileState.setField?.(key, value);
        });

        useImageStore.setState({ folders: sampleImageFolders });
        localStorage.setItem('produlog-images', JSON.stringify({ folders: sampleImageFolders }));
      }

      setLoading(false);
      // Headless PDF renderer waits on this signal before snapshotting.
      try { window.__produlog_data_synced = true; } catch { /* ignore */ }
    }

    init();

    // Cleanup: restore original localStorage
    return () => {
      if (backupRef.current) {
        STORAGE_KEYS.forEach((key) => {
          const original = backupRef.current[key];
          if (original === null) localStorage.removeItem(key);
          else localStorage.setItem(key, original);
        });
        // Storarna återställs bara när inget eget gästvarumärke är aktivt: med ett
        // aktivt eget varumärke hör storarnas innehåll till `ws-guest<id>-`-nycklarna,
        // och basnyckeln bär demots tabell (demoWork.js skriver seeden dit när ett
        // demovarumärke väljs). Utan vakten lade Reacts dubbla effekt i dev, och en
        // ommontering i prod, demots tabell över gästens egen butik.
        if (getGuestWorkspaceId()) return;
        try {
          const tableRaw = backupRef.current['produlog-data'];
          if (tableRaw) {
            const parsed = JSON.parse(tableRaw);
            if (parsed.headers && parsed.rows) useTableStore.setState(parsed);
          }
        } catch {}
        try {
          const profileRaw = backupRef.current['produlog-profile'];
          if (profileRaw) {
            const parsed = JSON.parse(profileRaw);
            const state = useProfileStore.getState();
            Object.entries(parsed).forEach(([k, v]) => { if (typeof state[k] !== 'function') state.setField?.(k, v); });
          }
        } catch {}
        try {
          const uiPrefsRaw = backupRef.current['produlog-ui-prefs'];
          if (uiPrefsRaw) useUiPrefsStore.getState().setPrefs(JSON.parse(uiPrefsRaw));
        } catch {}
      }
    };
  }, []);

  if (tryError) {
    return <TryDoorProblem kind={tryError} />;
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading demo...</p>
        </div>
      </div>
    );
  }

  const bare = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('bare') === '1';

  // A.4: pick a sample brand first. Interactive mode only — bare/headless keeps
  // the existing demo_data/sample path so PDF export stays unaffected.
  if (!bare && !brand) {
    return (
      <DemoBrandPicker
        onPick={(id) => {
          useWorkspaceStore.getState().enterGuestMode(id);
          try { sessionStorage.setItem('produlog-demo-brand', id); } catch { /* ignore */ }
          setBrand(id);
        }}
        // Egen butik → samma blanka sandlåda direktlänken till /demo/onboarding
        // sätter upp i init() ovan, sedan wizarden med adressen i query:n (den
        // läser `feed` själv och hämtar). INGEN demo-brand sparas i
        // sessionStorage — det här är inget varumärke att återställa, och att
        // stämpla ett hade seedat om sandlådan vid nästa omladdning.
        onUrl={async (url) => {
          await useWorkspaceStore.getState().enterGuestMode('__onboarding_blank__');
          try { sessionStorage.removeItem('produlog-demo-brand'); } catch { /* ignore */ }
          setBrand('__onboarding__');
          navigate(`/demo/onboarding?feed=${encodeURIComponent(url)}`);
        }}
      />
    );
  }

  const onCatalog = location.pathname.replace(/^\/demo/, '').replace(/\/$/, '') === '/catalog';

  return (
    <DemoProvider>
      <div className={bare ? "min-h-screen bg-white flex flex-col" : "h-screen h-dvh flex flex-col overflow-hidden"} style={bare ? undefined : { background: 'var(--bg)' }}>
        {!bare && <DemoBanner />}
        {!bare && !onCatalog && <Navigation />}
        {/* pb-14 håller plats för telefonens bottenmeny, som bara finns där
            Navigation renderas. På katalogen blev det en tom remsa under
            Dela-raden (Calle 2026-12-01). */}
        <main className={bare ? "flex-1" : `flex-1 min-h-0 ${onCatalog ? '' : 'pb-14 md:pb-0'}`}>
          <Routes>
            <Route path="/" element={<PanelBoundary label="demo-table"><TablePage /></PanelBoundary>} />
            <Route path="/catalog" element={<PanelBoundary label="demo-catalog-editor"><CatalogPage /></PanelBoundary>} />
            <Route path="/custom" element={<PanelBoundary label="demo-custom-studio"><CustomStudioPage /></PanelBoundary>} />
            {/* Demo shortcut into the onboarding generate flow (Fas 4a/4b),
                testable without an account — see cowork-loop-auth-wall. */}
            <Route path="/onboarding" element={<PanelBoundary label="demo-onboarding"><OnboardingWizard demoMode onComplete={() => navigate('/demo/catalog')} /></PanelBoundary>} />
            <Route path="/images" element={<PanelBoundary label="demo-images"><ImagesPage /></PanelBoundary>} />
            <Route path="/profile" element={<PanelBoundary label="demo-profile"><ProfilePage /></PanelBoundary>} />
            {/* /demo/tables was measured returning a bare shell (body text 210
                chars, no console error): the path simply had no route. Anyone
                who bookmarked or shared the demo table URL landed on an empty
                app. Same catch-all as the member router. */}
            <Route path="/tables" element={<Navigate to="/demo" replace />} />
            <Route path="*" element={<Navigate to="/demo" replace />} />
          </Routes>
        </main>
        {!bare && <ProfileDrawer />}
        {!bare && <GuestSignupModal />}
        {!bare && <PanelBoundary label="demo-assistant" silent><AssistantWidget /></PanelBoundary>}
        {!bare && <PanelBoundary label="demo-brand-ingest" silent><BrandIngestOverlay /></PanelBoundary>}
        <SpotlightOverlay />
        <NoticeHost />
        <DialogHost />
      </div>
    </DemoProvider>
  );
}

// Kort plg-try-link: när provlänken inte går att öppna säger vi varför och vad
// som händer nu, och lösenordet skrivs här (länken bär det som ?p=).
function TryDoorProblem({ kind }) {
  const [pw, setPw] = useState('');
  const sv = (typeof navigator !== 'undefined' && /^sv/i.test(navigator.language || '')) || /\/sv\b/.test(window.location.search);
  const T = sv
    ? { gone: 'Den här provlänken finns inte längre.', expired: 'Den här provlänken har gått ut.', failed: 'Provlänken gick inte att öppna just nu. Försök igen om en stund.', password: 'Provlänken är skyddad. Skriv lösenordet du fick.', open: 'Öppna', demo: 'Prova Produlog med exempeldata i stället →' }
    : { gone: 'This try link no longer exists.', expired: 'This try link has expired.', failed: 'The try link could not be opened right now. Try again in a moment.', password: 'This try link is protected. Enter the password you were given.', open: 'Open', demo: 'Try Produlog with sample data instead →' };
  const submit = (e) => {
    e.preventDefault();
    const u = new URL(window.location.href); u.searchParams.set('p', pw); window.location.replace(u.toString());
  };
  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'var(--bg)' }} data-try-problem={kind}>
      <div className="max-w-sm w-full text-center">
        <p className="text-[15px] mb-4" style={{ color: 'var(--fg)' }}>{T[kind] || T.failed}</p>
        {kind === 'password' && (
          <form onSubmit={submit} className="flex gap-2 mb-4">
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus className="flex-1 px-3 py-2 rounded border border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]" />
            <button type="submit" className="pl-btn pl-btn-sm pl-btn-acid" disabled={!pw}>{T.open}</button>
          </form>
        )}
        <a href="/demo" className="text-[13px] underline" style={{ color: 'var(--fg-2)' }}>{T.demo}</a>
      </div>
    </div>
  );
}

