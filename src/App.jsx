import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navigation from './components/layout/Navigation';
import TablePage from './components/table/TablePage';
import CatalogPage from './components/catalog/CatalogPage';
import ImagesPage from './components/images/ImagesPage';
import ProfilePage from './components/profile/ProfilePage';
import CustomStudioPage from './components/customizer/CustomStudioPage';
import ProfileDrawer from './components/profile/ProfileDrawer';
import SpotlightOverlay from './components/layout/SpotlightOverlay';
import NoticeHost from './components/common/NoticeHost';
import DialogHost from './components/common/DialogHost';
import AssistantWidget from './components/assistant/AssistantWidget';
import BrandIngestOverlay from './components/ingest/BrandIngestOverlay';
import OnboardingWizard from './components/onboarding/OnboardingWizard';
import { loadStoreForTeam, cloudChangedElsewhere, markAdoptedFromCloud, stashLocalCopy, pruneLocalCopies } from './lib/cloudStorage';
import { write as idbWrite } from './lib/idbStorage';
import useTableStore from './store/useTableStore';
import useCatalogPageStore from './store/useCatalogPageStore';
import useCatalogsStore from './store/useCatalogsStore';
import useProfileStore from './store/useProfileStore';
import { mergeCloudProfile, tableStateFromCloud } from './lib/cloudMerge';
import useImageStore from './store/useImageStore';
import useUiPrefsStore from './store/useUiPrefsStore';
import useWorkspaceStore from './store/useWorkspaceStore';
import useSyncStore from './store/useSyncStore';
import useAppTheme from './hooks/useAppTheme';
import PanelBoundary from './components/common/PanelBoundary';
import PendingImportRunner from './components/ingest/PendingImportRunner';
import { ACTIVE_CATALOG_KEY, BASE_KEYS, catalogKeyForTeam, setActiveTeamId, getTabTeamId } from './lib/workspaceKey';

// Rename every `ws-<oldId>-*` localStorage cache key to `ws-<newId>-*`
// so stores that already hydrated with the old prefix still find their
// data after we reload. Called when we discover the real team UUID
// differs from whatever the pre-boot prefix resolver used.
function renameLocalCachePrefix(oldId, newId) {
  if (!oldId || !newId || oldId === newId) return;
  const oldPrefix = `ws-${oldId}-`;
  const newPrefix = `ws-${newId}-`;
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(oldPrefix));
  for (const k of keys) {
    const value = localStorage.getItem(k);
    if (value !== null) {
      localStorage.setItem(newPrefix + k.slice(oldPrefix.length), value);
      localStorage.removeItem(k);
    }
  }
}

// The synchronous resolver in workspaceKey.js may have picked up a
// legacy 'default' id from `produlog-workspaces`, or nothing at all, when
// stores first hydrated. Read whatever it landed on so we can migrate from.
function resolvePreBootActiveId() {
  // Flikens låsta varumärke (kort brand-switch-other-tabs): ett byte i en
  // annan flik får inte peka om den här flikens boot.
  return getTabTeamId();
}

const ONBOARDING_DONE_KEY = 'produlog-onboarding-done';

export default function App() {
  useAppTheme(); // Apply active theme CSS variables
  const location = useLocation();
  // Sync completion is signalled via window.__produlog_data_synced (read by the
  // PDF renderer); the state value itself is currently unread.
  const [, setSynced] = useState(false);
  // Tristate: true=show wizard, false=skip, null=undecided (wait for cloud sync).
  // A localStorage flag gives an instant answer for returning users. Incognito
  // or fresh-device users land on null and we let cloud sync decide, so they
  // don't get looped through onboarding just because local storage is empty.
  const [showOnboarding, setShowOnboarding] = useState(() =>
    localStorage.getItem(ONBOARDING_DONE_KEY) ? false : null
  );

  // Bootstrap: load teams, pick active, migrate legacy cache if needed,
  // then hydrate stores from cloud for that team.
  useEffect(() => {
    async function doSync() {
      try {
        // Hydrate IndexedDB-backed stores before reading them. Images used to
        // live in localStorage but hit the ~5-10MB quota for users with many
        // uploads; IDB has much more headroom. Migration is automatic on first
        // read inside lib/idbStorage.
        // SKIP on the demo route: guest mode is seed-driven (enterGuestMode),
        // and hydrating stale IDB here would race with / overwrite the seed —
        // which made switching demo brands show the previous brand's images.
        const onDemo = window.location.pathname.startsWith('/demo');
        if (!onDemo) {
          await useImageStore.getState().hydrate();
        }

        const preBootId = resolvePreBootActiveId();

        // Load (or auto-create) the user's teams.
        let activeId = await useWorkspaceStore.getState().loadTeams();
        let freshTeam = false;
        if (!activeId) {
          activeId = await useWorkspaceStore.getState().createTeam('Min brand');
          if (activeId) {
            useWorkspaceStore.getState().setActive(activeId);
            freshTeam = true;
          }
        }
        if (!activeId) {
          // No team and no auth probably — just mark synced and bail.
          // Also resolve the onboarding tristate so we don't get stuck on a
          // loading spinner: default to showing the wizard since we don't
          // know the user's state.
          if (showOnboarding === null) setShowOnboarding(true);
          setSynced(true);
          useSyncStore.getState().setSynced(true);
          return;
        }

        // A brand-new account owns NOTHING in this browser. Whatever
        // localStorage happens to hold (a /demo session, a previous user's
        // cache, pre-workspace bare keys) is someone else's state — the
        // stores already hydrated it at module init, and the first persist
        // would upload it to the new account's cloud rows. That is how a
        // fresh signup ended up with Maja Linen Studio branding and COJA
        // custom pages in its catalog (cowork-rapport 2026-07-10, fynd 3).
        // Wipe the un-prefixed legacy keys + onboarding flag and reload:
        // stores re-hydrate under the new (empty) ws-prefix and onboarding
        // starts from a clean slate.
        if (freshTeam) {
          try {
            for (const k of Object.values(BASE_KEYS)) localStorage.removeItem(k);
            localStorage.removeItem('produlog-workspaces');
            localStorage.removeItem(ONBOARDING_DONE_KEY);
          } catch { /* ignore */ }
          setActiveTeamId(activeId);
          window.location.reload();
          return;
        }

        // If the synchronous pre-boot resolver landed on a different id,
        // repoint the prefix and reload so stores re-hydrate. ONLY the
        // first-gen legacy id ('default') gets its cache MIGRATED into the
        // real team UUID — any other mismatch (another user's team id, a
        // demo id) is foreign state and must never be renamed into this
        // account's namespace.
        if (preBootId && preBootId !== activeId) {
          if (preBootId === 'default') {
            renameLocalCachePrefix(preBootId, activeId);
          }
          setActiveTeamId(activeId);
          // Clean up legacy registry key — no longer used.
          localStorage.removeItem('produlog-workspaces');
          window.location.reload();
          return;
        }
        if (!preBootId) {
          setActiveTeamId(activeId);
        }

        // Cloud sync — fetch each store_key for the active team. Pass the FULL
        // workspace-prefixed key so we read exactly what the runtime saveStore
        // writes. stripWsPrefix() is lossy for UUID team ids (it only strips up
        // to the first hyphen), so a save via wsKey() lands on a
        // `<uuid-tail>-<key>` cloud row, while loading the bare BASE_KEY hit a
        // stale pre-workspace `<key>` row — making the app boot with old
        // catalog/image data even though newer data existed. Load what we save.
        // Multi-catalog: the active catalog id is a per-team localStorage pointer
        // (null/'default' → legacy unsuffixed key). Load THAT catalog's row.
        const activeCatalogId = (() => {
          try { return localStorage.getItem(`ws-${activeId}-${ACTIVE_CATALOG_KEY}`) || null; } catch { return null; }
        })();
        const catKey = catalogKeyForTeam(activeId, activeCatalogId);
        const [tableData, catalogData, profileData, imageData, uiPrefsData, registryData] = await Promise.all([
          loadStoreForTeam(activeId, `ws-${activeId}-${BASE_KEYS.table}`),
          loadStoreForTeam(activeId, catKey),
          loadStoreForTeam(activeId, `ws-${activeId}-${BASE_KEYS.profile}`),
          loadStoreForTeam(activeId, `ws-${activeId}-${BASE_KEYS.images}`),
          loadStoreForTeam(activeId, `ws-${activeId}-${BASE_KEYS.uiPrefs}`),
          loadStoreForTeam(activeId, `ws-${activeId}-${BASE_KEYS.catalogs}`),
        ]);

        const tableKey = `ws-${activeId}-${BASE_KEYS.table}`;
        const imagesKey = `ws-${activeId}-${BASE_KEYS.images}`;
        const uiPrefsKey = `ws-${activeId}-${BASE_KEYS.uiPrefs}`;

        // Table: only apply cloud if local is empty
        const localTable = localStorage.getItem(tableKey);
        const localTableEmpty = !localTable || (() => { try { const p = JSON.parse(localTable); return !p.rows || p.rows.length === 0; } catch { return true; } })();
        // Molnet vinner också när en annan dator sparat sedan den här senast synkade
        // (kort cloud-older-local-overwrites-newer); den lokala kopian läggs undan i sju dagar.
        pruneLocalCopies();
        const tableNewerElsewhere = !localTableEmpty && cloudChangedElsewhere(activeId, tableKey);
        if (tableData?.headers && (localTableEmpty || tableNewerElsewhere)) {
          if (tableNewerElsewhere) stashLocalCopy(tableKey, localTable);
          // Samma fält som sparningen skriver (kort cloud-table-load-drops-collection-meta):
          // med fyra av sex sparades kollektionernas bilder och texter tomma vid första ändringen.
          useTableStore.setState(tableStateFromCloud(tableData));
          localStorage.setItem(tableKey, JSON.stringify(tableData));
          markAdoptedFromCloud(activeId, tableKey);
        }

        // Catalog: only apply cloud if local is empty
        const localCatalog = localStorage.getItem(catKey);
        const catalogNewerElsewhere = !!localCatalog && cloudChangedElsewhere(activeId, catKey);
        if (catalogData?.specialPages && (!localCatalog || catalogNewerElsewhere)) {
          if (catalogNewerElsewhere) stashLocalCopy(catKey, localCatalog);
          useCatalogPageStore.setState({
            specialPages: catalogData.specialPages,
            pageOrder: catalogData.pageOrder || useCatalogPageStore.getState().pageOrder,
            documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...catalogData.documentStyles },
            ...(catalogData._nextId ? { _nextId: catalogData._nextId } : {}),
            // Per-catalog element overrides — previously dropped on cloud load
            // (localStorage-only), which lost per-element edits on a fresh device.
            ...(catalogData.overrides ? { overrides: catalogData.overrides } : catalogNewerElsewhere ? { overrides: {} } : {}),
          });
          localStorage.setItem(catKey, JSON.stringify(catalogData));
          markAdoptedFromCloud(activeId, catKey);
        }

        // Catalog registry (multi-catalog list + names): apply cloud if local is
        // empty (new device). The active-id pointer was already read at init, so
        // applyCloud only adopts the LIST, not the active cursor.
        const registryKey = `ws-${activeId}-${BASE_KEYS.catalogs}`;
        const localRegistry = localStorage.getItem(registryKey);
        if (registryData?.catalogs && !localRegistry) {
          useCatalogsStore.getState().applyCloud(registryData);
          localStorage.setItem(registryKey, JSON.stringify(registryData));
        }

        // Profile: cloud fills every field that is still what a profile is born with
        // (placeholder palette, [] and {} included), never one the user set herself,
        // and saves ONCE (kort cloud-profile-merge-keeps-brand: the old `!state[k]`
        // treated the placeholder palette and empty lists as filled, so a new device
        // never got the brand back and its first save wrote the placeholders to the cloud).
        if (profileData) {
          const patch = mergeCloudProfile(useProfileStore.getState(), profileData);
          if (Object.keys(patch).length) useProfileStore.getState().applyCloudProfile(patch);
        }

        // Images: apply cloud when the local store has no actual images. We
        // hydrated from IndexedDB earlier (useImageStore.hydrate()), so the
        // in-memory store is authoritative for "do we have anything?".
        // NOTE: the store always boots with a default folder tree, so the old
        // `folders.length === 0` test treated a fresh device as non-empty and
        // never restored cloud images — catalogs looked image-less on any
        // browser that hadn't uploaded locally. Count images, not folders, and
        // only overwrite the (image-less) default tree when the cloud has
        // something to show.
        const countImagesDeep = (folders) =>
          (folders || []).reduce(
            (n, f) => n + (f.images?.length || 0) + countImagesDeep(f.children),
            0
          );
        const localFolders = useImageStore.getState().folders || [];
        const localImagesEmpty = countImagesDeep(localFolders) === 0;
        if (imageData?.folders && localImagesEmpty && countImagesDeep(imageData.folders) > 0) {
          useImageStore.setState({ folders: imageData.folders });
          // Persist to IndexedDB so we don't refetch from Supabase on next boot.
          idbWrite(imagesKey, imageData);
        }

        // UI Prefs: only apply cloud if local is empty
        const localUiPrefs = localStorage.getItem(uiPrefsKey);
        if (uiPrefsData && !localUiPrefs) {
          useUiPrefsStore.getState().setPrefs(uiPrefsData);
        }

        // Derive onboarding state from cloud: if any data already exists for
        // this team, the user has definitively been through onboarding — don't
        // show the wizard on a fresh device / incognito session.
        if (showOnboarding === null) {
          const hasCloudData =
            (tableData?.rows?.length ?? 0) > 0 ||
            !!catalogData?.specialPages ||
            !!profileData?.brandName ||
            (imageData?.folders?.length ?? 0) > 0;
          if (hasCloudData) {
            try { localStorage.setItem(ONBOARDING_DONE_KEY, '1'); } catch { /* ignore */ }
            setShowOnboarding(false);
          } else {
            setShowOnboarding(true);
          }
        }
      } catch (e) {
        console.log('Cloud sync skipped:', e.message);
        // If cloud sync failed and we don't know, default to showing onboarding
        // rather than leaving the user on an empty splash forever.
        if (showOnboarding === null) setShowOnboarding(true);
      }
      setSynced(true);
      useSyncStore.getState().setSynced(true);
      // Headless PDF renderer waits on this signal before declaring the page
      // ready, so it only snapshots after cloud-synced data has hydrated stores.
      try { window.__produlog_data_synced = true; } catch { /* ignore */ }
    }
    doSync();
    // showOnboarding intentionally omitted — we only want to decide once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bare = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('bare') === '1';

  // Bare mode is the headless PDF renderer (CF Browser Rendering) — it seeds
  // ONLY the auth token into a pristine browser profile, so the onboarding
  // gate would otherwise swallow the page (no #print-area ever mounts and the
  // render times out at 45s for every fresh account). The renderer must always
  // get the catalog; onboarding is meaningless without a human.
  if (!bare) {
    // Waiting for cloud sync to decide if this user needs onboarding.
    // Only hit on fresh devices / incognito where localStorage is empty.
    if (showOnboarding === null) {
      return (
        <div className="h-screen flex items-center justify-center bg-gray-50">
          <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
        </div>
      );
    }

    if (showOnboarding) {
      return <OnboardingWizard onComplete={() => {
        try { localStorage.setItem(ONBOARDING_DONE_KEY, '1'); } catch { /* ignore */ }
        setShowOnboarding(false);
      }} />;
    }
  }
  // Per-route dark chrome: the catalog editor owns its full dark bar
  // (EditorAppBar) so the global Navigation is suppressed there to avoid
  // a stacked double bar. Other routes use Navigation as their top bar.
  const onCatalog = location.pathname.replace(/^\/demo/, '').replace(/\/$/, '') === '/catalog';

  return (
    <div className={bare ? "min-h-screen bg-white flex flex-col" : "h-screen h-dvh flex flex-col overflow-hidden"} style={bare ? undefined : { background: 'var(--bg)' }}>
      {!bare && !onCatalog && <Navigation />}
      {!bare && <PendingImportRunner />}
      <main className={bare ? "flex-1 min-w-0" : `flex-1 min-h-0 min-w-0 overflow-x-hidden ${onCatalog ? '' : 'pb-14 md:pb-0'}`}>
        <Routes>
          <Route path="/" element={<PanelBoundary label="table"><TablePage /></PanelBoundary>} />
          <Route path="/catalog" element={<PanelBoundary label="catalog-editor"><CatalogPage /></PanelBoundary>} />
          <Route path="/images" element={<PanelBoundary label="images"><ImagesPage /></PanelBoundary>} />
          <Route path="/profile" element={<PanelBoundary label="profile"><ProfilePage /></PanelBoundary>} />
          {/* Custom-studio (logga/färg/mönster på produktfoto). Ingen menyrad än: nås via
              /custom tills Goatlane-piloten sagt ja (kort ur-goatlane-custom-proposal-deck). */}
          <Route path="/custom" element={<PanelBoundary label="custom-studio"><CustomStudioPage /></PanelBoundary>} />
          {/* The table view is called TABLES everywhere in the UI, so people
              type and bookmark /tables. It had no route: React Router matched
              nothing and <main> rendered empty — a blank app, no error, no
              console output. A catch-all keeps every other near-miss out of
              that same silent dead end. */}
          <Route path="/tables" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!bare && <ProfileDrawer />}
      {!bare && <PanelBoundary label="assistant" silent><AssistantWidget /></PanelBoundary>}
      {!bare && <PanelBoundary label="brand-ingest" silent><BrandIngestOverlay /></PanelBoundary>}
      <SpotlightOverlay />
      <NoticeHost />
      <DialogHost />
    </div>
  );
}
