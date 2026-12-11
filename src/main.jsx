import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import App from './App';
import { installTooltipEdge } from './lib/tooltipEdge';
import AuthGuard from './components/auth/AuthGuard';
import OnboardingWizard from './components/onboarding/OnboardingWizard';
import DemoPage from './components/demo/DemoPage';
import ShareViewer from './components/share/ShareViewer';
import PrivacyPolicy from './components/legal/PrivacyPolicy';
import TermsOfService from './components/legal/TermsOfService';
import PricingPage from './components/auth/PricingPage';
import { FeaturesPage, ContactPage } from './components/auth/LandingSubpages';
import EmbedKaisa from './components/auth/EmbedKaisa';
import ErrorBoundary from './components/common/ErrorBoundary';
import ConsentBanner from './components/common/ConsentBanner';
import UpdateToast from './components/common/UpdateToast';
import { installGlobalErrorReporting } from './lib/errorReporting';
import './index.css';

// Kort plg-try-link: /try/<id> är adressen man skickar; dörren bor i demot.
function TryRedirect() {
  const { id } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/demo/try/${encodeURIComponent(id)}${search}`} replace />;
}
import { lazy, Suspense } from 'react';

// Dev-only: bare catalog render + store handles on window, so headless
// verification scripts (and the design-eval harness) can drive editor state
// without an account. With ?seed=<id>&template=<id> the loader hydrates that
// fixture via the guest seeding path; with no params it renders current store
// state (previous behaviour). The whole block is DEV-gated and stripped from
// prod builds.
const DevCatalogPreview = lazy(() => import('./dev/DevCatalogFixture'));
// Direction B "Instrument" design system — tokens + .pl-* primitives global,
// dark reset scoped to .pl-root so the still-Tailwind app is unchanged.
import './styles/produlog-system.css';

// Dev-handtag för fotoskript (aldrig i prod-bygget).
if (import.meta.env.DEV) import('./dev/devHandle.js');

installGlobalErrorReporting();

installTooltipEdge();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
    <BrowserRouter>
      <Routes>
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/tos" element={<TermsOfService />} />
        <Route path="/pricing" element={<PricingPage />} />
        {/* Det som flyttade från startsidan (kort landing-one-purpose-three-sections). */}
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/contact" element={<ContactPage />} />
        {/* Frame-friendly Kaisa hero for carlpalmquist.com (iframe). Zero backend. */}
        <Route path="/embed/kaisa" element={<EmbedKaisa />} />
        <Route path="/demo/*" element={<DemoPage />} />
        {/* Provlänken (kort plg-try-link): kort adress att skicka, dörren bor i demot. */}
        <Route path="/try/:id" element={<TryRedirect />} />
        <Route path="/share/:id" element={<ShareViewer />} />
        {/* Dev-only previews of auth-gated surfaces (visual verification
            without an account). import.meta.env.DEV is false in prod builds. */}
        {import.meta.env.DEV && (
          <Route path="/__preview/onboarding" element={<OnboardingWizard onComplete={() => {}} />} />
        )}
        {import.meta.env.DEV && (
          <Route
            path="/__preview/catalog"
            element={<Suspense fallback={null}><DevCatalogPreview /></Suspense>}
          />
        )}
        <Route path="/*" element={
          <AuthGuard>
            <App />
          </AuthGuard>
        } />
      </Routes>
    </BrowserRouter>
    <ConsentBanner />
    <UpdateToast />
    </ErrorBoundary>
  </React.StrictMode>
);
