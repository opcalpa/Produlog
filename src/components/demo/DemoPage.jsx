import { useEffect, useRef } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navigation from '../layout/Navigation';
import TablePage from '../table/TablePage';
import CatalogPage from '../catalog/CatalogPage';
import ImagesPage from '../images/ImagesPage';
import ProfilePage from '../profile/ProfilePage';
import useTableStore from '../../store/useTableStore';
import useProfileStore from '../../store/useProfileStore';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { defaultHeaders, defaultRows } from '../../data/sampleData';
import { sampleImageFolders } from '../../data/sampleImages';
import { DemoProvider } from './DemoContext';
import DemoBanner from './DemoBanner';

// Snapshot keys we back up and restore
const STORAGE_KEYS = [
  'produlog-data',
  'produlog-catalog-pages',
  'produlog-profile',
  'produlog-images',
  'produlog-onboarding-done',
  'produlog-ui-prefs',
];

export default function DemoPage() {
  const backupRef = useRef(null);

  useEffect(() => {
    // 1. Back up current localStorage
    const backup = {};
    STORAGE_KEYS.forEach((key) => {
      backup[key] = localStorage.getItem(key);
    });
    backupRef.current = backup;

    // 2. Mark onboarding as done so it doesn't show
    localStorage.setItem('produlog-onboarding-done', '1');

    // 3. Load sample data into stores
    const sampleTableData = {
      headers: defaultHeaders,
      rows: defaultRows,
      categoryImages: {},
      categoryDescriptions: {},
    };
    useTableStore.setState(sampleTableData);
    localStorage.setItem('produlog-data', JSON.stringify(sampleTableData));

    const sampleProfile = {
      companyName: 'Nordic Botanics',
      brandName: 'Nordic Botanics',
      companyAddress: 'Storgatan 12',
      postalCode: '114 51',
      city: 'Stockholm',
      country: 'Sweden',
      websiteUrl: 'https://nordicbotanics.se',
      brandColors: [
        { name: 'Primary', hex: '#1a5c3a' },
        { name: 'Secondary', hex: '#f5e6d3' },
        { name: 'Accent', hex: '#d4a574' },
      ],
    };
    const profileState = useProfileStore.getState();
    Object.entries(sampleProfile).forEach(([key, value]) => {
      if (typeof profileState[key] !== 'function') {
        profileState.setField?.(key, value);
      }
    });

    // 4. Load sample images
    useImageStore.setState({ folders: sampleImageFolders });
    localStorage.setItem('produlog-images', JSON.stringify({ folders: sampleImageFolders }));

    // 5. Return cleanup: restore original localStorage and store states
    return () => {
      if (backupRef.current) {
        STORAGE_KEYS.forEach((key) => {
          const original = backupRef.current[key];
          if (original === null) {
            localStorage.removeItem(key);
          } else {
            localStorage.setItem(key, original);
          }
        });

        // Restore store states from backed-up localStorage
        try {
          const tableRaw = backupRef.current['produlog-data'];
          if (tableRaw) {
            const parsed = JSON.parse(tableRaw);
            if (parsed.headers && parsed.rows) {
              useTableStore.setState({
                headers: parsed.headers,
                rows: parsed.rows,
                categoryImages: parsed.categoryImages || {},
                categoryDescriptions: parsed.categoryDescriptions || {},
              });
            }
          }
        } catch {}

        try {
          const profileRaw = backupRef.current['produlog-profile'];
          if (profileRaw) {
            const parsed = JSON.parse(profileRaw);
            const state = useProfileStore.getState();
            Object.entries(parsed).forEach(([k, v]) => {
              if (typeof state[k] !== 'function' && state.setField) {
                state.setField(k, v);
              }
            });
          }
        } catch {}

        try {
          const uiPrefsRaw = backupRef.current['produlog-ui-prefs'];
          if (uiPrefsRaw) {
            const parsed = JSON.parse(uiPrefsRaw);
            useUiPrefsStore.getState().setPrefs(parsed);
          }
        } catch {}
      }
    };
  }, []);

  return (
    <DemoProvider>
      <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
        <DemoBanner />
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
    </DemoProvider>
  );
}
