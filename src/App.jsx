import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navigation from './components/layout/Navigation';
import TablePage from './components/table/TablePage';
import CatalogPage from './components/catalog/CatalogPage';
import ImagesPage from './components/images/ImagesPage';
import ProfilePage from './components/profile/ProfilePage';
import { loadStore } from './lib/cloudStorage';
import useTableStore from './store/useTableStore';
import useCatalogPageStore from './store/useCatalogPageStore';
import useProfileStore from './store/useProfileStore';
import useImageStore from './store/useImageStore';

export default function App() {
  const [synced, setSynced] = useState(false);

  // Sync from cloud on first load
  useEffect(() => {
    async function syncFromCloud() {
      try {
        const [tableData, catalogData, profileData, imageData] = await Promise.all([
          loadStore('produlog-data'),
          loadStore('produlog-catalog-pages'),
          loadStore('produlog-profile'),
          loadStore('produlog-images'),
        ]);
        if (tableData?.headers) {
          useTableStore.getState().importData(tableData.headers, tableData.rows);
          if (tableData.categoryImages) useTableStore.setState({ categoryImages: tableData.categoryImages });
          if (tableData.categoryDescriptions) useTableStore.setState({ categoryDescriptions: tableData.categoryDescriptions });
        }
        if (catalogData?.specialPages) {
          useCatalogPageStore.setState({
            specialPages: catalogData.specialPages,
            pageOrder: catalogData.pageOrder,
            documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...catalogData.documentStyles },
            ...(catalogData._nextId ? { _nextId: catalogData._nextId } : {}),
          });
        }
        if (profileData) {
          Object.entries(profileData).forEach(([k, v]) => {
            if (v) useProfileStore.getState().setField(k, v);
          });
        }
        if (imageData?.folders) {
          useImageStore.getState().setFolders(imageData.folders);
        }
      } catch (e) {
        // Cloud sync failed — local data is still available
        console.log('Cloud sync skipped:', e.message);
      }
      setSynced(true);
    }
    syncFromCloud();
  }, []);

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <Navigation />
      <main className="flex-1 min-h-0 pb-14 md:pb-0">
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
