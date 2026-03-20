import { Routes, Route } from 'react-router-dom';
import Navigation from './components/layout/Navigation';
import TablePage from './components/table/TablePage';
import CatalogPage from './components/catalog/CatalogPage';
import ImagesPage from './components/images/ImagesPage';
import ProfilePage from './components/profile/ProfilePage';

export default function App() {
  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <Navigation />
      <main className="flex-1 min-h-0">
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
