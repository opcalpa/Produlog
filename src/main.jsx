import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import App from './App';
import AuthGuard from './components/auth/AuthGuard';
import OnboardingWizard from './components/onboarding/OnboardingWizard';
import DemoPage from './components/demo/DemoPage';
import ShareViewer from './components/share/ShareViewer';
import PrivacyPolicy from './components/legal/PrivacyPolicy';
import TermsOfService from './components/legal/TermsOfService';
import PricingPage from './components/auth/PricingPage';
import ErrorBoundary from './components/common/ErrorBoundary';
import ConsentBanner from './components/common/ConsentBanner';
import { installGlobalErrorReporting } from './lib/errorReporting';
import './index.css';
import { lazy, Suspense } from 'react';

// Dev-only: bare catalog render + store handles on window, so headless
// verification scripts can drive editor state without an account. The whole
// block is DEV-gated and stripped from prod builds.
const DevCatalogPreview = lazy(async () => {
  const [{ default: CatalogPage }, catalogStore] = await Promise.all([
    import('./components/catalog/CatalogPage'),
    import('./store/useCatalogPageStore'),
  ]);
  window.__produlogDev = { useCatalogPageStore: catalogStore.default };
  return { default: () => <Suspense fallback={null}><CatalogPage forceBare /></Suspense> };
});
// Direction B "Instrument" design system — tokens + .pl-* primitives global,
// dark reset scoped to .pl-root so the still-Tailwind app is unchanged.
import './styles/produlog-system.css';

installGlobalErrorReporting();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
    <BrowserRouter>
      <Routes>
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/tos" element={<TermsOfService />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/demo/*" element={<DemoPage />} />
        <Route path="/share/:id" element={<ShareViewer />} />
        {/* Dev-only previews of auth-gated surfaces (visual verification
            without an account). import.meta.env.DEV is false in prod builds. */}
        {import.meta.env.DEV && (
          <Route path="/__preview/onboarding" element={<OnboardingWizard onComplete={() => {}} />} />
        )}
        {import.meta.env.DEV && (
          <Route path="/__preview/catalog" element={<DevCatalogPreview />} />
        )}
        <Route path="/*" element={
          <AuthGuard>
            <App />
          </AuthGuard>
        } />
      </Routes>
    </BrowserRouter>
    <ConsentBanner />
    </ErrorBoundary>
  </React.StrictMode>
);
