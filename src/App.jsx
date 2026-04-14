import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navigation from './components/layout/Navigation';
import TablePage from './components/table/TablePage';
import CatalogPage from './components/catalog/CatalogPage';
import ImagesPage from './components/images/ImagesPage';
import ProfilePage from './components/profile/ProfilePage';
import OnboardingWizard from './components/onboarding/OnboardingWizard';
import { loadStore } from './lib/cloudStorage';
import useTableStore from './store/useTableStore';
import useCatalogPageStore from './store/useCatalogPageStore';
import useProfileStore from './store/useProfileStore';
import useImageStore from './store/useImageStore';
import useUiPrefsStore from './store/useUiPrefsStore';
import useAppTheme from './hooks/useAppTheme';

export default function App() {
  useAppTheme(); // Apply active theme CSS variables
  const [synced, setSynced] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !localStorage.getItem('produlog-onboarding-done')
  );

  // Sync from cloud on first load — cloud wins if local is empty
  useEffect(() => {
    async function doSync() {
      try {
        const [tableData, catalogData, profileData, imageData, uiPrefsData] = await Promise.all([
          loadStore('produlog-data'),
          loadStore('produlog-catalog-pages'),
          loadStore('produlog-profile'),
          loadStore('produlog-images'),
          loadStore('produlog-ui-prefs'),
        ]);

        // Table: only apply cloud if local is empty
        const localTable = localStorage.getItem('produlog-data');
        const localTableEmpty = !localTable || (() => { try { const p = JSON.parse(localTable); return !p.rows || p.rows.length === 0; } catch { return true; } })();
        if (tableData?.headers && localTableEmpty) {
          useTableStore.setState({
            headers: tableData.headers,
            rows: tableData.rows || [],
            categoryImages: tableData.categoryImages || {},
            categoryDescriptions: tableData.categoryDescriptions || {},
          });
          localStorage.setItem('produlog-data', JSON.stringify(tableData));
        }

        // Catalog: only apply cloud if local is empty
        const localCatalog = localStorage.getItem('produlog-catalog-pages');
        if (catalogData?.specialPages && !localCatalog) {
          useCatalogPageStore.setState({
            specialPages: catalogData.specialPages,
            pageOrder: catalogData.pageOrder || useCatalogPageStore.getState().pageOrder,
            documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...catalogData.documentStyles },
            ...(catalogData._nextId ? { _nextId: catalogData._nextId } : {}),
          });
          localStorage.setItem('produlog-catalog-pages', JSON.stringify(catalogData));
        }

        // Profile: cloud fills in missing fields (non-destructive merge)
        if (profileData) {
          const state = useProfileStore.getState();
          for (const [k, v] of Object.entries(profileData)) {
            if (v && typeof state[k] !== 'function' && !state[k]) {
              state.setField(k, v);
            }
          }
        }

        // Images: only apply cloud if local is empty
        const localImages = localStorage.getItem('produlog-images');
        const localImagesEmpty = !localImages || (() => { try { const p = JSON.parse(localImages); return !p.folders || p.folders.length === 0; } catch { return true; } })();
        if (imageData?.folders && localImagesEmpty) {
          useImageStore.setState({ folders: imageData.folders });
          localStorage.setItem('produlog-images', JSON.stringify(imageData));
        }

        // UI Prefs: only apply cloud if local is empty
        const localUiPrefs = localStorage.getItem('produlog-ui-prefs');
        if (uiPrefsData && !localUiPrefs) {
          useUiPrefsStore.getState().setPrefs(uiPrefsData);
        }
      } catch (e) {
        console.log('Cloud sync skipped:', e.message);
      }
      setSynced(true);
    }
    doSync();
  }, []);

  if (showOnboarding) {
    return <OnboardingWizard onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <Navigation />
      <main className="flex-1 min-h-0 min-w-0 overflow-x-hidden pb-14 md:pb-0">
        <Routes>
          <Route path="/" element={<TablePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/images" element={<ImagesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </main>
    </div>
  );
}
